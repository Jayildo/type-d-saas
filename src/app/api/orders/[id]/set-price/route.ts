import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { orderPricingSchema } from "@/lib/validations";
import { logger } from "@/lib/logger";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/orders/[id]/set-price - 배송대행 금액 설정 (INSPECTED → PAYMENT_PENDING)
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
        { success: false, error: { code: "FORBIDDEN", message: "관리자만 가격 설정이 가능합니다." } },
        { status: 403 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    if (order.status !== "INSPECTED") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "검수 완료 상태의 주문만 금액을 설정할 수 있습니다." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validatedData = orderPricingSchema.safeParse(body);

    if (!validatedData.success) {
      const firstError = validatedData.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: firstError?.message || "유효성 검사 오류" },
        },
        { status: 400 }
      );
    }

    const data = validatedData.data;
    const totalAmount = data.shippingFee + (data.extraServiceFee || 0);

    const updated = await prisma.$transaction(async (tx) => {
      // 주문 금액 설정 + 상태 변경
      const updatedOrder = await tx.order.update({
        where: { id },
        data: {
          shippingFee: data.shippingFee,
          extraServiceFee: data.extraServiceFee || 0,
          totalAmount,
          status: "PAYMENT_PENDING",
          internalNote: data.internalNote || order.internalNote,
        },
      });

      // 상태 이력 생성
      await tx.orderStatusHistory.create({
        data: {
          order: { connect: { id } },
          fromStatus: order.status,
          toStatus: "PAYMENT_PENDING",
          changedBy: session.user.id,
          note: `배송비 ${data.shippingFee.toLocaleString()}원, 부가서비스 ${(data.extraServiceFee || 0).toLocaleString()}원, 총액 ${totalAmount.toLocaleString()}원`,
        },
      });

      // 고객에게 알림 생성
      await tx.notification.create({
        data: {
          userId: order.userId,
          type: "PAYMENT_NOTIFICATION",
          title: "결제 금액 확정",
          message: `주문 ${order.orderNumber}의 결제 금액이 ₩${totalAmount.toLocaleString()}으로 확정되었습니다. 입금을 진행해주세요.`,
          link: `/progress`,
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
        shippingFee: Number(updated.shippingFee),
        extraServiceFee: Number(updated.extraServiceFee),
        totalAmount: Number(updated.totalAmount),
      },
    });
  } catch (error) {
    logger.error("Order set-price error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
