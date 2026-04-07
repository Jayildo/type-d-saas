import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OrderStatus } from "@prisma/client";
import { logger } from "@/lib/logger";

const BULK_ACTIONS: Record<string, { fromStatuses: string[]; toStatus: string; label: string }> = {
  approve: { fromStatuses: ["REGISTERED"], toStatus: "INBOUND_WAITING", label: "입고대기 승인" },
  confirm_payment: { fromStatuses: ["PAYMENT_PENDING"], toStatus: "PAYMENT_COMPLETED", label: "결제 확인" },
  cancel: { fromStatuses: ["REGISTERED", "INBOUND_WAITING", "INSPECTING", "INSPECTED", "PAYMENT_PENDING", "PARTIAL_ISSUE", "ISSUE_HOLD"], toStatus: "CANCELLED", label: "취소" },
  resolve_partial_issue: { fromStatuses: ["PARTIAL_ISSUE"], toStatus: "INSPECTED", label: "부분이슈 해결(검수완료 복귀)" },
  resolve_issue_hold: { fromStatuses: ["ISSUE_HOLD"], toStatus: "INSPECTED", label: "이슈보류 해결(검수완료 복귀)" },
};

// POST /api/orders/bulk-update - 주문 일괄 상태 변경
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "관리자만 일괄 처리가 가능합니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { ids, action } = body;

    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 50 || !ids.every((id: unknown) => typeof id === 'string' && id.length > 0)) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "유효하지 않은 ID 목록입니다." } },
        { status: 400 }
      );
    }

    const actionConfig = BULK_ACTIONS[action];
    if (!actionConfig) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "유효하지 않은 액션입니다." } },
        { status: 400 }
      );
    }

    // 대상 주문 조회
    const orders = await prisma.order.findMany({
      where: {
        id: { in: ids },
        status: { in: actionConfig.fromStatuses as OrderStatus[] },
      },
    });

    if (orders.length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "NO_ELIGIBLE", message: "처리 가능한 주문이 없습니다." } },
        { status: 400 }
      );
    }

    // 트랜잭션으로 일괄 업데이트 (타임아웃 15초)
    const results = await prisma.$transaction(async (tx) => {
      const updated: string[] = [];

      for (const order of orders) {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: actionConfig.toStatus as OrderStatus,
            ...(action === "confirm_payment" ? { paidAt: new Date() } : {}),
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            order: { connect: { id: order.id } },
            fromStatus: order.status,
            toStatus: actionConfig.toStatus as OrderStatus,
            changedBy: session.user.id,
            note: `일괄 처리: ${actionConfig.label}`,
          },
        });

        // 고객 알림
        await tx.notification.create({
          data: {
            userId: order.userId,
            type: "ORDER_STATUS",
            title: `주문 상태 변경`,
            message: `주문 ${order.orderNumber}이(가) ${actionConfig.label} 처리되었습니다.`,
            link: `/orders/${order.id}`,
          },
        });

        updated.push(order.id);
      }

      return updated;
    }, { timeout: 15000 });

    return NextResponse.json({
      success: true,
      data: {
        updatedCount: results.length,
        totalRequested: ids.length,
        skipped: ids.length - results.length,
      },
    });
  } catch (error) {
    logger.error("Bulk update orders error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

export { POST as PATCH };
