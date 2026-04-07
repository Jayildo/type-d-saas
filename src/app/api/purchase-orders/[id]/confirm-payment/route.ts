import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const confirmPaymentSchema = z.object({
  depositorName: z.string().min(1, "입금자명을 입력해주세요."),
  depositedAt: z.string().optional(), // ISO date string
  note: z.string().optional(),
});

// POST /api/purchase-orders/[id]/confirm-payment - 입금 확인 (PAYMENT_WAITING → PAYMENT_COMPLETED)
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
    if (!hasPermission(userRole, PERMISSIONS.PURCHASE_CONFIRM_PAYMENT)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
    });

    if (!purchaseOrder) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "구매대행 주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    if (purchaseOrder.status !== "PAYMENT_WAITING") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "결제 대기 상태의 주문만 입금 확인할 수 있습니다." } },
        { status: 400 }
      );
    }

    if (!purchaseOrder.totalAmountKRW) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATE", message: "가격이 설정되지 않았습니다." } },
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
      await tx.purchasePayment.upsert({
        where: { purchaseOrderId: id },
        create: {
          purchaseOrderId: id,
          method: "BANK_TRANSFER",
          status: "COMPLETED",
          amount: purchaseOrder.totalAmountKRW!,
          depositorName: data.depositorName,
          depositedAt,
          confirmedBy: session.user.id,
        },
        update: {
          status: "COMPLETED",
          depositorName: data.depositorName,
          depositedAt,
          confirmedBy: session.user.id,
        },
      });

      // 주문 상태 업데이트
      const updatedPO = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "PAYMENT_COMPLETED",
          paidAt: new Date(),
        },
      });

      await createNotification({
        userId: purchaseOrder.userId,
        type: "PAYMENT_CONFIRMED",
        title: "입금 확인 완료",
        message: "입금이 확인되었습니다.",
        link: purchaseOrder.linkedOrderId ? `/orders/${purchaseOrder.linkedOrderId}` : `/progress`,
        tx,
      });

      return updatedPO;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        purchaseOrderNumber: updated.purchaseOrderNumber,
        status: updated.status,
        paidAt: updated.paidAt?.toISOString(),
      },
    });
  } catch (error) {
    logger.error("PurchaseOrder confirm-payment error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
