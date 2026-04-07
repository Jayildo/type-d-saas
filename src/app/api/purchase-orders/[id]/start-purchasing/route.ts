import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/purchase-orders/[id]/start-purchasing - 구매 시작 (PAYMENT_COMPLETED → PURCHASING)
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
    if (!hasPermission(userRole, PERMISSIONS.PURCHASE_EDIT)) {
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

    if (purchaseOrder.status !== "PAYMENT_COMPLETED") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "결제 완료 상태의 주문만 구매를 시작할 수 있습니다." } },
        { status: 400 }
      );
    }

    await request.json().catch(() => ({}));

    const updated = await prisma.$transaction(async (tx) => {
      const updatedPO = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "PURCHASING",
          purchasedAt: new Date(),
        },
      });

      await createNotification({
        userId: purchaseOrder.userId,
        type: "PURCHASING_STARTED",
        title: "구매 진행 시작",
        message: "상품 구매가 시작되었습니다.",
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
        purchasedAt: updated.purchasedAt?.toISOString(),
      },
    });
  } catch (error) {
    logger.error("PurchaseOrder start-purchasing error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
