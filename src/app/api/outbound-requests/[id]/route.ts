import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";

// GET /api/outbound-requests/[id] - 출고 요청 상세 조회
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { id } = await params;

    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.OUTBOUND_VIEW_ALL);

    const outboundRequest = await prisma.outboundRequest.findUnique({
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
                barcode: true,
                name: true,
                nameEn: true,
                category: true,
                images: true,
                weight: true,
              },
            },
            stock: {
              include: {
                location: {
                  select: {
                    id: true,
                    code: true,
                  },
                },
              },
            },
          },
        },
        fromWarehouse: {
          select: {
            id: true,
            name: true,
            code: true,
            location: true,
          },
        },
        toWarehouse: {
          select: {
            id: true,
            name: true,
            code: true,
            location: true,
          },
        },
        address: true,
        payment: true,
        shipment: true,
        statusHistory: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!outboundRequest) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "출고 요청을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 권한 확인 (본인 요청 또는 관리자/창고직원)
    if (!canViewAll && outboundRequest.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: outboundRequest.id,
        outboundNumber: outboundRequest.outboundNumber,
        status: outboundRequest.status,
        serviceType: outboundRequest.serviceType,
        user: canViewAll ? outboundRequest.user : undefined,
        items: outboundRequest.items.map((item) => ({
          id: item.id,
          product: item.product,
          stock: {
            id: item.stock.id,
            locationCode: item.stock.location?.code || "-",
          },
          requestedQty: item.requestedQty,
          packedQty: item.packedQty,
        })),
        fromWarehouse: outboundRequest.fromWarehouse,
        toWarehouse: outboundRequest.toWarehouse,
        intlShippingMethod: outboundRequest.intlShippingMethod,
        address: outboundRequest.address,
        totalWeight: outboundRequest.totalWeight ? Number(outboundRequest.totalWeight) : null,
        totalCBM: outboundRequest.totalCBM ? Number(outboundRequest.totalCBM) : null,
        intlShippingFee: outboundRequest.intlShippingFee ? Number(outboundRequest.intlShippingFee) : null,
        domesticShippingFee: outboundRequest.domesticShippingFee ? Number(outboundRequest.domesticShippingFee) : null,
        packingFee: outboundRequest.packingFee ? Number(outboundRequest.packingFee) : null,
        extraServiceFee: outboundRequest.extraServiceFee ? Number(outboundRequest.extraServiceFee) : null,
        totalAmount: outboundRequest.totalAmount ? Number(outboundRequest.totalAmount) : null,
        customerNote: outboundRequest.customerNote,
        internalNote: canViewAll ? outboundRequest.internalNote : undefined,
        payment: outboundRequest.payment
          ? {
              method: outboundRequest.payment.method,
              status: outboundRequest.payment.status,
              amount: Number(outboundRequest.payment.amount),
            }
          : null,
        shipment: outboundRequest.shipment
          ? {
              intlCarrier: outboundRequest.shipment.intlCarrier,
              intlTrackingNumber: outboundRequest.shipment.intlTrackingNumber,
              domesticCarrier: outboundRequest.shipment.domesticCarrier,
              domesticTrackingNo: outboundRequest.shipment.domesticTrackingNo,
              packingPhotos: outboundRequest.shipment.packingPhotos,
              shippedAt: outboundRequest.shipment.shippedAt?.toISOString() || null,
            }
          : null,
        statusHistory: outboundRequest.statusHistory.map((h) => ({
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          note: h.note,
          createdAt: h.createdAt.toISOString(),
        })),
        createdAt: outboundRequest.createdAt.toISOString(),
        packedAt: outboundRequest.packedAt?.toISOString() || null,
        shippedAt: outboundRequest.shippedAt?.toISOString() || null,
        deliveredAt: outboundRequest.deliveredAt?.toISOString() || null,
      },
    });
  } catch (error) {
    logger.error("OutboundRequest GET error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PATCH /api/outbound-requests/[id] - 출고 요청 수정 (메모 등)
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    const userRole = session.user.role;
    const canProcess = hasPermission(userRole, PERMISSIONS.OUTBOUND_PROCESS);

    const outboundRequest = await prisma.outboundRequest.findUnique({
      where: { id },
    });

    if (!outboundRequest) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "출고 요청을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 고객은 본인 요청만 수정 가능
    if (!canProcess && outboundRequest.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    // 고객은 REGISTERED 상태에서만 수정 가능
    if (!canProcess && outboundRequest.status !== "REGISTERED") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "이미 처리 중인 요청은 수정할 수 없습니다." } },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {};

    // 고객 메모
    if (typeof body.customerNote === "string") {
      updateData.customerNote = body.customerNote;
    }

    // 내부 메모 (관리자/창고직원만)
    if (canProcess && typeof body.internalNote === "string") {
      updateData.internalNote = body.internalNote;
    }

    const updated = await prisma.outboundRequest.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        outboundNumber: updated.outboundNumber,
        status: updated.status,
      },
    });
  } catch (error) {
    logger.error("OutboundRequest PATCH error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// DELETE /api/outbound-requests/[id] - 출고 요청 취소
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { id } = await params;

    const userRole = session.user.role;
    const canCancel = hasPermission(userRole, PERMISSIONS.OUTBOUND_CANCEL);

    const outboundRequest = await prisma.outboundRequest.findUnique({
      where: { id },
      include: {
        items: true,
      },
    });

    if (!outboundRequest) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "출고 요청을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 본인 요청이 아니면 관리자 권한 필요
    if (outboundRequest.userId !== session.user.id && !canCancel) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    // 취소 가능한 상태 확인
    const cancellableStatuses: string[] = ["REGISTERED", "PAYMENT_PENDING"];
    if (!cancellableStatuses.includes(outboundRequest.status)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "이 상태에서는 취소할 수 없습니다." } },
        { status: 400 }
      );
    }

    // 트랜잭션으로 취소 처리 및 재고 복구
    await prisma.$transaction(async (tx) => {
      // 출고 요청 취소
      await tx.outboundRequest.update({
        where: { id },
        data: {
          status: "CANCELLED",
          statusHistory: {
            create: {
              fromStatus: outboundRequest.status,
              toStatus: "CANCELLED",
              changedBy: session.user.id,
              note: "출고 요청 취소",
            },
          },
        },
      });

      // 재고 예약 해제
      for (const item of outboundRequest.items) {
        const stock = await tx.stock.findUnique({ where: { id: item.stockId } });
        if (!stock) continue;

        // 예약 해제
        await tx.stock.update({
          where: { id: item.stockId },
          data: {
            availableQty: { increment: item.requestedQty },
            reservedQty: { decrement: item.requestedQty },
            storageStatus: "STORED",
          },
        });

        // 재고 트랜잭션 기록
        await tx.stockTransaction.create({
          data: {
            stockId: item.stockId,
            type: "ADJUSTMENT_PLUS",
            quantity: item.requestedQty,
            beforeAvailable: stock.availableQty,
            afterAvailable: stock.availableQty + item.requestedQty,
            beforeReserved: stock.reservedQty,
            afterReserved: stock.reservedQty - item.requestedQty,
            referenceType: "OutboundRequest",
            referenceId: outboundRequest.id,
            note: `출고 취소로 인한 예약 해제 (${outboundRequest.outboundNumber})`,
            createdBy: session.user.id,
          },
        });
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        id: outboundRequest.id,
        outboundNumber: outboundRequest.outboundNumber,
        status: "CANCELLED",
      },
    });
  } catch (error) {
    logger.error("OutboundRequest DELETE error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
