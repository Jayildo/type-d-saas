import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/orders/[id]/refund - 환불 처리
export async function POST(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "관리자만 환불 처리가 가능합니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const reason = body.reason;

    if (!reason || typeof reason !== "string" || reason.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "환불 사유를 입력해주세요." } },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: { payment: true },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 환불 허용 상태: PAYMENT_COMPLETED, PACKING, SHIPPED, DELIVERED
    const refundableStatuses = ["PAYMENT_COMPLETED", "PACKING", "SHIPPED", "DELIVERED"];
    if (!refundableStatuses.includes(order.status)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "환불할 수 없는 상태입니다. (결제완료/포장중/배송중/배송완료 상태만 환불 가능)" } },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // 주문 상태 → REFUNDED
      const updatedOrder = await tx.order.update({
        where: { id },
        data: { status: "REFUNDED" },
      });

      // Payment 상태 → REFUNDED
      if (order.payment) {
        await tx.payment.update({
          where: { id: order.payment.id },
          data: { status: "REFUNDED" },
        });
      }

      // 상태 이력 생성
      await tx.orderStatusHistory.create({
        data: {
          order: { connect: { id } },
          fromStatus: order.status,
          toStatus: "REFUNDED",
          changedBy: session.user.id,
          note: `환불 처리: ${reason.trim()}`,
        },
      });

      // 고객에게 알림 생성
      await tx.notification.create({
        data: {
          userId: order.userId,
          type: "ORDER_STATUS",
          title: "주문 환불 처리",
          message: `주문 ${order.orderNumber}이(가) 환불 처리되었습니다. 사유: ${reason.trim()}`,
          link: `/orders/${id}`,
        },
      });

      return updatedOrder;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        orderNumber: updated.orderNumber,
        status: updated.status,
      },
    });
  } catch (error) {
    logger.error("Order refund error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
