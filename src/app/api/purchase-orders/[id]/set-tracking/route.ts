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

const setTrackingSchema = z.object({
  cnTrackingNumber: z.string().min(1, "트래킹번호를 입력해주세요."),
  cnCarrier: z.string().optional(),
  note: z.string().optional(),
});

// POST /api/purchase-orders/[id]/set-tracking - 중국 내 배송 트래킹 설정 (PURCHASING → CN_SHIPPING)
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

    if (purchaseOrder.status !== "PURCHASING") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "구매 진행 중 상태에서만 트래킹을 설정할 수 있습니다." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validatedData = setTrackingSchema.safeParse(body);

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

    const updated = await prisma.$transaction(async (tx) => {
      const updatedPO = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "CN_SHIPPING",
          cnTrackingNumber: data.cnTrackingNumber,
          cnCarrier: data.cnCarrier,
          cnShippedAt: new Date(),
        },
      });

      await createNotification({
        userId: purchaseOrder.userId,
        type: "TRACKING_SET",
        title: "배송 시작 (중국 내)",
        message: `트래킹번호: ${data.cnTrackingNumber}`,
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
        cnTrackingNumber: updated.cnTrackingNumber,
        cnCarrier: updated.cnCarrier,
        cnShippedAt: updated.cnShippedAt?.toISOString(),
      },
    });
  } catch (error) {
    logger.error("PurchaseOrder set-tracking error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
