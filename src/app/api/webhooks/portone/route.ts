import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyPortonePayment, validatePaymentAmount, verifyWebhookSignature } from "@/lib/portone";
import { writeLimiter, checkRateLimitStrict } from "@/lib/rateLimit";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

// POST /api/webhooks/portone — 포트원 V2 웹훅 수신
export async function POST(request: NextRequest) {
  const rateLimitResponse = await checkRateLimitStrict(request, writeLimiter);
  if (rateLimitResponse) return rateLimitResponse;

  if (!process.env.PORTONE_WEBHOOK_SECRET) {
    logger.error("PORTONE_WEBHOOK_SECRET is not configured");
    return NextResponse.json(
      { success: false, error: { code: "WEBHOOK_NOT_CONFIGURED", message: "Webhook not configured" } },
      { status: 503 }
    );
  }

  try {
    const body = await request.text();
    const webhookId = request.headers.get("webhook-id");
    const webhookTimestamp = request.headers.get("webhook-timestamp");
    const webhookSignature = request.headers.get("webhook-signature");

    // 서명 검증 (항상 필수)
    const isValid = await verifyWebhookSignature(body, webhookSignature, webhookId, webhookTimestamp);
    if (!isValid) {
      logger.error("Webhook signature verification failed");
      return NextResponse.json(
        { success: false, error: { code: "INVALID_SIGNATURE", message: "Invalid webhook signature" } },
        { status: 400 }
      );
    }

    const event = JSON.parse(body);
    const { type, data } = event;

    // Transaction.Paid 이벤트만 처리
    if (type === "Transaction.Paid") {
      await handlePaymentPaid(data.paymentId);
    }

    // 알 수 없는 이벤트는 무시하고 200 반환
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Webhook processing error", { error: error instanceof Error ? error.message : String(error) });
    // 웹훅은 실패해도 200 반환 권장 (재시도 방지)
    return NextResponse.json({ success: false }, { status: 500 });
  }
}

async function handlePaymentPaid(paymentId: string) {
  // 포트원에서 결제 정보 조회
  const portonePayment = await verifyPortonePayment(paymentId);
  if (!portonePayment) {
    logger.error("Webhook: Payment not found", { paymentId });
    return;
  }

  // customData에서 orderId 추출 (포트원 API 응답에 포함)
  let orderId: string | null = null;
  if (portonePayment.customData) {
    try {
      // customData는 string(JSON) 또는 이미 파싱된 객체일 수 있음
      const custom = typeof portonePayment.customData === "string"
        ? JSON.parse(portonePayment.customData)
        : portonePayment.customData;
      orderId = custom.orderId ?? null;
    } catch {
      // customData 파싱 실패 시 paymentId에서 추출 (fallback)
    }
  }
  // fallback: paymentId 형식 "payment-{orderId}-{timestamp}"에서 추출
  if (!orderId) {
    orderId = paymentId.replace(/^payment-/, "").replace(/-\d+$/, "");
  }

  // 주문 확인
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });

  if (!order) {
    logger.error("Webhook: Order not found", { orderId });
    return;
  }

  // 이미 결제 완료된 주문은 무시 (멱등성)
  if (order.status !== "PAYMENT_PENDING") {
    return;
  }

  if (!order.totalAmount) {
    logger.error("Webhook: No totalAmount for order", { orderId });
    return;
  }

  const expectedAmount = Number(order.totalAmount);
  if (!validatePaymentAmount(portonePayment, expectedAmount)) {
    logger.error("Webhook: Amount mismatch", { orderId, expectedAmount, actual: portonePayment.amount.total });
    return;
  }

  // 결제 처리 트랜잭션
  const paymentMethod = portonePayment.method?.type === "CARD" ? "CARD"
    : portonePayment.method?.type === "TRANSFER" ? "BANK_TRANSFER"
    : portonePayment.method?.type === "VIRTUAL_ACCOUNT" ? "BANK_TRANSFER"
    : "CARD";

  await prisma.$transaction(async (tx) => {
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

    await tx.order.update({
      where: { id: orderId },
      data: {
        status: "PAYMENT_COMPLETED",
        paidAt: new Date(),
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        order: { connect: { id: orderId } },
        fromStatus: "PAYMENT_PENDING",
        toStatus: "PAYMENT_COMPLETED",
        changedBy: "SYSTEM",
        note: `포트원 웹훅 결제 확인 (${paymentId})`,
      },
    });

    await createNotification({
      userId: order.userId,
      type: "PAYMENT_CONFIRMED",
      title: "결제 완료",
      message: `주문 ${order.orderNumber}의 결제가 완료되었습니다. (${expectedAmount.toLocaleString()}원)`,
      link: `/orders/${orderId}`,
      tx,
    });
  });

  logger.info("Webhook: Payment processed", { orderId });
}
