import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/purchase-orders/[id]/complete - 구매대행 완료 처리 (ARRIVED_WAREHOUSE → COMPLETED)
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

    if (purchaseOrder.status !== "ARRIVED_WAREHOUSE") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "창고 도착 상태에서만 완료 처리할 수 있습니다." } },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedPO = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
        },
        include: {
          items: true,
          destinationWarehouse: {
            select: { id: true, name: true, code: true },
          },
        },
      });

      // PurchaseOrder uses timestamp-based virtual status history (completedAt)
      // No separate status history model needed

      await createNotification({
        userId: purchaseOrder.userId,
        type: "ORDER_STATUS",
        title: "구매대행 완료",
        message: `구매대행(${purchaseOrder.purchaseOrderNumber})이 완료되었습니다.`,
        link: `/progress`,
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
        completedAt: updated.completedAt?.toISOString(),
      },
    });
  } catch (error) {
    logger.error("PurchaseOrder complete error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
