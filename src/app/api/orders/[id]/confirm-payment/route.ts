import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { z } from "zod";
import { logger } from "@/lib/logger";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const confirmPaymentSchema = z.object({
  depositorName: z.string().min(1, "입금자명을 입력해주세요."),
  depositedAt: z.string().optional(),
});

// POST /api/orders/[id]/confirm-payment - 배송대행 입금 확인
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

    const userRole = session.user.role;
    if (!hasPermission(userRole, PERMISSIONS.PAYMENT_CONFIRM)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "입금 확인은 관리자만 처리할 수 있습니다." } },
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

    if (order.status !== "PAYMENT_PENDING") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "결제 대기 상태의 주문만 입금 확인할 수 있습니다." } },
        { status: 400 }
      );
    }

    if (!order.totalAmount) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATE", message: "결제 금액이 설정되지 않았습니다." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validatedData = confirmPaymentSchema.safeParse(body);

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
    const depositedAt = data.depositedAt ? new Date(data.depositedAt) : new Date();

    const updated = await prisma.$transaction(async (tx) => {
      // 결제 정보 생성/업데이트
      await tx.payment.upsert({
        where: { orderId: id },
        create: {
          order: { connect: { id } },
          method: "BANK_TRANSFER",
          status: "COMPLETED",
          amount: order.totalAmount!,
          paidAt: depositedAt,
        },
        update: {
          method: "BANK_TRANSFER",
          status: "COMPLETED",
          paidAt: depositedAt,
        },
      });

      // 주문 상태 업데이트
      const updatedOrder = await tx.order.update({
        where: { id },
        data: {
          status: "PAYMENT_COMPLETED",
          paidAt: new Date(),
        },
      });

      // 상태 이력 생성
      await tx.orderStatusHistory.create({
        data: {
          order: { connect: { id } },
          fromStatus: order.status,
          toStatus: "PAYMENT_COMPLETED",
          changedBy: session.user.id,
          note: `입금 확인 (입금자: ${data.depositorName})`,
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
        paidAt: updated.paidAt?.toISOString(),
      },
    });
  } catch (error) {
    logger.error("Order confirm-payment error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
