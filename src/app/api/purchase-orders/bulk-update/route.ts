import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PurchaseStatus } from "@prisma/client";
import { logger } from "@/lib/logger";

const BULK_ACTIONS: Record<string, { fromStatuses: string[]; toStatus: string; label: string }> = {
  accept: { fromStatuses: ["REQUESTED"], toStatus: "ACCEPTED", label: "접수 승인" },
  confirm_payment: { fromStatuses: ["PAYMENT_WAITING"], toStatus: "PAYMENT_COMPLETED", label: "결제 확인" },
  cancel: { fromStatuses: ["REQUESTED", "ACCEPTED", "PAYMENT_WAITING"], toStatus: "CANCELLED", label: "취소" },
};

// POST /api/purchase-orders/bulk-update - 구매대행 일괄 상태 변경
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

    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: {
        id: { in: ids },
        status: { in: actionConfig.fromStatuses as PurchaseStatus[] },
      },
    });

    if (purchaseOrders.length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "NO_ELIGIBLE", message: "처리 가능한 구매대행이 없습니다." } },
        { status: 400 }
      );
    }

    const errors: string[] = [];

    const results = await prisma.$transaction(async (tx) => {
      const updated: string[] = [];

      for (const po of purchaseOrders) {
        if (action === "confirm_payment" && !po.totalAmountKRW) {
          errors.push(`주문 ${po.purchaseOrderNumber}: 금액이 설정되지 않았습니다`);
          continue;
        }

        await tx.purchaseOrder.update({
          where: { id: po.id },
          data: {
            status: actionConfig.toStatus as PurchaseStatus,
            ...(actionConfig.toStatus === "ACCEPTED" ? { acceptedAt: new Date() } : {}),
            ...(actionConfig.toStatus === "PAYMENT_COMPLETED" ? { paidAt: new Date() } : {}),
          },
        });

        // 결제 확인 시 PurchasePayment 레코드 생성
        if (action === "confirm_payment" && po.totalAmountKRW) {
          await tx.purchasePayment.upsert({
            where: { purchaseOrderId: po.id },
            create: {
              purchaseOrderId: po.id,
              method: "BANK_TRANSFER",
              amount: po.totalAmountKRW,
              status: "COMPLETED",
              depositedAt: new Date(),
              confirmedBy: session.user.id,
            },
            update: {
              status: "COMPLETED",
              depositedAt: new Date(),
              confirmedBy: session.user.id,
            },
          });
        }

        await tx.notification.create({
          data: {
            userId: po.userId,
            type: "ORDER_STATUS",
            title: `구매대행 상태 변경`,
            message: `구매대행 ${po.purchaseOrderNumber}이(가) ${actionConfig.label} 처리되었습니다.`,
            link: `/purchase-orders/${po.id}`,
          },
        });

        updated.push(po.id);
      }

      return updated;
    }, { timeout: 15000 });

    return NextResponse.json({
      success: true,
      data: {
        updatedCount: results.length,
        totalRequested: ids.length,
        skipped: ids.length - results.length,
        errors: errors.length > 0 ? errors : undefined,
      },
    });
  } catch (error) {
    logger.error("Bulk update purchase orders error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

export { POST as PATCH };
