import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/purchase-orders/[id] - 구매대행 상세 조회
export async function GET(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        items: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
              },
            },
          },
        },
        destinationWarehouse: {
          select: {
            id: true,
            name: true,
            code: true,
            location: true,
          },
        },
        shippingAddress: {
          select: {
            id: true,
            recipientName: true,
            phone: true,
            postalCode: true,
            address1: true,
            address2: true,
          },
        },
        payment: true,
      },
    });

    if (!purchaseOrder) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "구매대행 주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 권한 확인: 본인 주문이거나 전체 조회 권한이 있어야 함
    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.PURCHASE_VIEW_ALL);

    if (!canViewAll && purchaseOrder.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    // Build virtual status history from timestamps
    const statusHistory: {
      id: string;
      fromStatus: string | null;
      toStatus: string;
      note: string | null;
      createdAt: string;
    }[] = [];
    const timestampMap = [
      { field: 'createdAt', status: 'REQUESTED' },
      { field: 'acceptedAt', status: 'ACCEPTED' },
      { field: 'pricedAt', status: 'PAYMENT_WAITING' },
      { field: 'paidAt', status: 'PAYMENT_COMPLETED' },
      { field: 'purchasedAt', status: 'PURCHASING' },
      { field: 'cnShippedAt', status: 'CN_SHIPPING' },
      { field: 'arrivedAt', status: 'ARRIVED' },
      { field: 'completedAt', status: 'COMPLETED' },
    ];

    let prevStatus: string | null = null;
    for (const { field, status } of timestampMap) {
      const timestamp = purchaseOrder[field as keyof typeof purchaseOrder];
      if (timestamp) {
        statusHistory.push({
          id: `virtual-${field}`,
          fromStatus: prevStatus,
          toStatus: status,
          note: null,
          createdAt: (timestamp as Date).toISOString(),
        });
        prevStatus = status;
      }
    }

    // Sort by createdAt DESC (most recent first)
    statusHistory.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const formattedOrder = {
      id: purchaseOrder.id,
      purchaseOrderNumber: purchaseOrder.purchaseOrderNumber,
      status: purchaseOrder.status,
      user: purchaseOrder.user,
      items: purchaseOrder.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        product: item.product,
        productUrl: item.productUrl,
        productName: item.productName,
        productOptions: item.productOptions,
        category: item.category,
        quantity: item.quantity,
        unitPriceCNY: item.unitPriceCNY ? Number(item.unitPriceCNY) : null,
        receivedQuantity: item.receivedQuantity,
        note: item.note,
      })),
      // 가격 정보
      totalProductCostCNY: purchaseOrder.totalProductCostCNY
        ? Number(purchaseOrder.totalProductCostCNY)
        : null,
      domesticShippingCNY: purchaseOrder.domesticShippingCNY
        ? Number(purchaseOrder.domesticShippingCNY)
        : null,
      purchaseFeeKRW: purchaseOrder.purchaseFeeKRW
        ? Number(purchaseOrder.purchaseFeeKRW)
        : null,
      exchangeRate: purchaseOrder.exchangeRate
        ? Number(purchaseOrder.exchangeRate)
        : null,
      totalAmountKRW: purchaseOrder.totalAmountKRW
        ? Number(purchaseOrder.totalAmountKRW)
        : null,
      // 배송 옵션
      includeShipping: purchaseOrder.includeShipping,
      shippingMethod: purchaseOrder.shippingMethod,
      shippingAddress: purchaseOrder.shippingAddress,
      linkedOrderId: purchaseOrder.linkedOrderId,
      // 배송 정보
      cnTrackingNumber: purchaseOrder.cnTrackingNumber,
      cnCarrier: purchaseOrder.cnCarrier,
      destinationWarehouse: purchaseOrder.destinationWarehouse,
      // 메모
      customerNote: purchaseOrder.customerNote,
      internalNote: canViewAll ? purchaseOrder.internalNote : undefined,
      // 결제 정보
      payment: purchaseOrder.payment
        ? {
            id: purchaseOrder.payment.id,
            method: purchaseOrder.payment.method,
            status: purchaseOrder.payment.status,
            amount: Number(purchaseOrder.payment.amount),
            depositorName: purchaseOrder.payment.depositorName,
            depositedAt: purchaseOrder.payment.depositedAt?.toISOString(),
          }
        : null,
      // 상태 이력
      statusHistory,
      // 타임스탬프
      createdAt: purchaseOrder.createdAt.toISOString(),
      acceptedAt: purchaseOrder.acceptedAt?.toISOString(),
      pricedAt: purchaseOrder.pricedAt?.toISOString(),
      paidAt: purchaseOrder.paidAt?.toISOString(),
      purchasedAt: purchaseOrder.purchasedAt?.toISOString(),
      cnShippedAt: purchaseOrder.cnShippedAt?.toISOString(),
      arrivedAt: purchaseOrder.arrivedAt?.toISOString(),
    };

    return NextResponse.json({
      success: true,
      data: formattedOrder,
    });
  } catch (error) {
    logger.error("PurchaseOrder GET error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PATCH /api/purchase-orders/[id] - 구매대행 수정 (고객: 메모 수정, 관리자: 내부 메모 수정)
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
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

    const userRole = session.user.role;
    const canManage = hasPermission(userRole, PERMISSIONS.PURCHASE_EDIT);
    const isOwner = purchaseOrder.userId === session.user.id;

    if (!canManage && !isOwner) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    // 고객은 REQUESTED 상태에서만 customerNote 수정 가능
    if (isOwner && !canManage) {
      if (purchaseOrder.status !== "REQUESTED") {
        return NextResponse.json(
          { success: false, error: { code: "INVALID_STATUS", message: "신청 상태에서만 수정 가능합니다." } },
          { status: 400 }
        );
      }
      if (body.customerNote !== undefined) {
        updateData.customerNote = body.customerNote;
      }
    }

    // 관리자는 internalNote 수정 가능
    if (canManage && body.internalNote !== undefined) {
      updateData.internalNote = body.internalNote;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "NO_CHANGES", message: "수정할 내용이 없습니다." } },
        { status: 400 }
      );
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        purchaseOrderNumber: updated.purchaseOrderNumber,
        status: updated.status,
      },
    });
  } catch (error) {
    logger.error("PurchaseOrder PATCH error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// DELETE /api/purchase-orders/[id] - 구매대행 취소 (REQUESTED 상태에서만)
export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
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

    const userRole = session.user.role;
    const canManage = hasPermission(userRole, PERMISSIONS.PURCHASE_EDIT);
    const isOwner = purchaseOrder.userId === session.user.id;

    if (!canManage && !isOwner) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    // 고객은 REQUESTED 상태에서만 취소 가능
    // 관리자는 PAYMENT_COMPLETED 이전 상태에서 취소 가능
    const cancellableStatuses = canManage
      ? ["REQUESTED", "ACCEPTED", "PAYMENT_WAITING"]
      : ["REQUESTED"];

    if (!cancellableStatuses.includes(purchaseOrder.status)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_STATUS",
            message: canManage
              ? "결제 완료 이후에는 취소할 수 없습니다."
              : "신청 상태에서만 취소 가능합니다.",
          },
        },
        { status: 400 }
      );
    }

    // 취소 처리: $transaction으로 상태 변경 + 알림 생성
    const updated = await prisma.$transaction(async (tx) => {
      const cancelled = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "CANCELLED",
        },
      });

      await createNotification({
        userId: purchaseOrder.userId,
        type: "ORDER_STATUS",
        title: "구매대행 주문 취소",
        message: `구매대행 주문이 취소되었습니다`,
        link: `/purchase-orders/${id}`,
        tx,
      });

      return cancelled;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        purchaseOrderNumber: updated.purchaseOrderNumber,
        status: updated.status,
      },
    });
  } catch (error) {
    logger.error("PurchaseOrder DELETE error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
