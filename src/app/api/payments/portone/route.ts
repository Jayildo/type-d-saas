import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyPortonePayment, validatePaymentAmount } from "@/lib/portone";
import { writeLimiter, checkRateLimitStrict } from "@/lib/rateLimit";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

// POST /api/payments/portone - 포트원 결제 완료 검증 및 처리
export async function POST(request: NextRequest) {
  try {
    const rateLimitResponse = await checkRateLimitStrict(request, writeLimiter);
    if (rateLimitResponse) return rateLimitResponse;

    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { orderId, paymentId } = body;

    if (!orderId || !paymentId) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "orderId와 paymentId가 필요합니다." } },
        { status: 400 }
      );
    }

    // 주문 확인
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payment: true },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 소유자 확인
    if (order.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "본인의 주문만 결제할 수 있습니다." } },
        { status: 403 }
      );
    }

    // 상태 확인
    if (order.status !== "PAYMENT_PENDING") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "결제 대기 상태의 주문만 결제할 수 있습니다." } },
        { status: 400 }
      );
    }

    if (!order.totalAmount) {
      return NextResponse.json(
        { success: false, error: { code: "NO_AMOUNT", message: "결제 금액이 설정되지 않았습니다." } },
        { status: 400 }
      );
    }

    // 포트원 결제 검증
    const portonePayment = await verifyPortonePayment(paymentId);
    if (!portonePayment) {
      return NextResponse.json(
        { success: false, error: { code: "VERIFY_FAILED", message: "결제 검증에 실패했습니다." } },
        { status: 400 }
      );
    }

    const expectedAmount = Number(order.totalAmount);
    if (!validatePaymentAmount(portonePayment, expectedAmount)) {
      return NextResponse.json(
        { success: false, error: { code: "AMOUNT_MISMATCH", message: "결제 금액이 일치하지 않습니다." } },
        { status: 400 }
      );
    }

    // 트랜잭션으로 결제 처리
    const result = await prisma.$transaction(async (tx) => {
      // Payment 생성 또는 업데이트
      const paymentMethod = portonePayment.method?.type === "CARD" ? "CARD"
        : portonePayment.method?.type === "TRANSFER" ? "BANK_TRANSFER"
        : portonePayment.method?.type === "VIRTUAL_ACCOUNT" ? "BANK_TRANSFER"
        : "CARD";

      if (order.payment) {
        await tx.payment.update({
          where: { id: order.payment.id },
          data: {
            method: paymentMethod,
            status: "COMPLETED",
            amount: expectedAmount,
            pgProvider: "PORTONE",
            pgTxId: paymentId,
            pgResponse: portonePayment as unknown as Prisma.InputJsonValue,
            paidAt: new Date(),
          },
        });
      } else {
        await tx.payment.create({
          data: {
            order: { connect: { id: orderId } },
            method: paymentMethod,
            status: "COMPLETED",
            amount: expectedAmount,
            pgProvider: "PORTONE",
            pgTxId: paymentId,
            pgResponse: portonePayment as unknown as Prisma.InputJsonValue,
            paidAt: new Date(),
          },
        });
      }

      // 주문 상태 → PAYMENT_COMPLETED
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: "PAYMENT_COMPLETED",
          paidAt: new Date(),
        },
      });

      // 상태 이력
      await tx.orderStatusHistory.create({
        data: {
          order: { connect: { id: orderId } },
          fromStatus: "PAYMENT_PENDING",
          toStatus: "PAYMENT_COMPLETED",
          changedBy: session.user.id,
          note: `카드 결제 완료 (포트원 ${paymentId})`,
        },
      });

      // 고객 알림
      await createNotification({
        userId: order.userId,
        type: "PAYMENT_CONFIRMED",
        title: "결제 완료",
        message: `주문 ${order.orderNumber}의 결제가 완료되었습니다. (${expectedAmount.toLocaleString()}원)`,
        link: `/orders/${orderId}`,
        tx,
      });

      return updatedOrder;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: result.id,
        orderNumber: result.orderNumber,
        status: result.status,
      },
    });
  } catch (error) {
    logger.error("Portone payment error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
