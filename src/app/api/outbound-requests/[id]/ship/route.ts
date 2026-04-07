import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { outboundShippingSchema } from "@/lib/validations";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

// POST /api/outbound-requests/[id]/ship - 출고 발송 처리
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    if (!hasPermission(userRole, PERMISSIONS.OUTBOUND_PROCESS)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    const validatedData = outboundShippingSchema.safeParse(body);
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

    const outboundRequest = await prisma.outboundRequest.findUnique({
      where: { id },
      include: {
        items: true,
        shipment: true,
      },
    });

    if (!outboundRequest) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "출고 요청을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 발송 가능한 상태 확인 (PACKING)
    if (outboundRequest.status !== "PACKING") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "포장 완료 후에만 발송 처리가 가능합니다." } },
        { status: 400 }
      );
    }

    // 트랜잭션으로 발송 처리
    const updated = await prisma.$transaction(async (tx) => {
      // 배송 정보 업데이트
      const shipmentData: Record<string, unknown> = {
        shippedAt: new Date(),
      };

      if (data.shippingType === "INTERNATIONAL") {
        shipmentData.intlCarrier = data.carrier;
        shipmentData.intlTrackingNumber = data.trackingNumber;
      } else {
        shipmentData.domesticCarrier = data.carrier;
        shipmentData.domesticTrackingNo = data.trackingNumber;
      }

      await tx.outboundShipment.upsert({
        where: { outboundRequestId: id },
        create: {
          outboundRequestId: id,
          ...shipmentData,
        },
        update: shipmentData,
      });

      // 출고 요청 상태 업데이트
      const request = await tx.outboundRequest.update({
        where: { id },
        data: {
          status: "SHIPPED",
          shippedAt: new Date(),
          internalNote: data.note
            ? outboundRequest.internalNote
              ? `${outboundRequest.internalNote}\n[발송] ${data.note}`
              : `[발송] ${data.note}`
            : outboundRequest.internalNote,
          statusHistory: {
            create: {
              fromStatus: outboundRequest.status,
              toStatus: "SHIPPED",
              changedBy: session.user.id,
              note: `발송 완료 (${data.carrier}: ${data.trackingNumber})`,
            },
          },
        },
      });

      // 재고 확정 처리 (예약 → 출고 완료)
      const transactionRecords: Array<Record<string, unknown>> = [];

      for (const item of outboundRequest.items) {
        // 트랜잭션 내에서 최신 재고 상태 재조회 (race condition 방지)
        const stock = await tx.stock.findUnique({ where: { id: item.stockId } });
        if (!stock) continue;

        const packedQty = item.packedQty || item.requestedQty;
        const remainingReserved = item.requestedQty - packedQty;

        // decrement 후 음수가 되지 않도록 검증
        if (stock.totalQty - packedQty < 0) {
          throw Object.assign(
            new Error(`재고 수량이 부족합니다. 재고 ID: ${item.stockId} (현재: ${stock.totalQty}, 출고: ${packedQty})`),
            { code: "INSUFFICIENT_STOCK" }
          );
        }
        if (stock.reservedQty - item.requestedQty < 0) {
          throw Object.assign(
            new Error(`예약 수량이 부족합니다. 재고 ID: ${item.stockId} (예약: ${stock.reservedQty}, 요청: ${item.requestedQty})`),
            { code: "INSUFFICIENT_RESERVED" }
          );
        }

        const newTotalQty = stock.totalQty - packedQty;
        const newReservedQty = stock.reservedQty - item.requestedQty;
        const newAvailableQty = stock.availableQty + (remainingReserved > 0 ? remainingReserved : 0);

        // 재고 차감 및 예약 해제 (재조회된 최신 값 기반)
        await tx.stock.update({
          where: { id: item.stockId },
          data: {
            reservedQty: { decrement: item.requestedQty },
            totalQty: { decrement: packedQty },
            // 남은 예약 수량이 있으면 가용으로 복구
            availableQty: remainingReserved > 0 ? { increment: remainingReserved } : undefined,
            storageStatus: newTotalQty <= 0 ? "OUTBOUND_COMPLETED" : "STORED",
          },
        });

        // 재고 트랜잭션 기록 수집 (재조회된 최신 값으로 before/after 기록)
        transactionRecords.push({
          stockId: item.stockId,
          type: "OUTBOUND",
          quantity: -packedQty,
          beforeAvailable: stock.availableQty,
          afterAvailable: newAvailableQty,
          beforeReserved: stock.reservedQty,
          afterReserved: newReservedQty,
          referenceType: "OutboundRequest",
          referenceId: outboundRequest.id,
          note: `출고 발송 완료 (${outboundRequest.outboundNumber})`,
          createdBy: session.user.id,
        });
      }

      // 수집된 모든 재고 트랜잭션을 단일 쿼리로 저장
      if (transactionRecords.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await tx.stockTransaction.createMany({ data: transactionRecords as any });
      }

      await createNotification({
        userId: outboundRequest.userId,
        type: "SHIPPING_STARTED",
        title: "출고 발송 완료",
        message: `운송장번호: ${data.trackingNumber}`,
        link: `/outbound-requests/${outboundRequest.id}`,
        tx,
      });

      return request;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        outboundNumber: updated.outboundNumber,
        status: updated.status,
        shippedAt: updated.shippedAt?.toISOString() || null,
        tracking: {
          carrier: data.carrier,
          trackingNumber: data.trackingNumber,
          type: data.shippingType,
        },
      },
    });
  } catch (error) {
    if (error instanceof Error && "code" in error) {
      const code = (error as Error & { code: string }).code;
      if (code === "INSUFFICIENT_STOCK" || code === "INSUFFICIENT_RESERVED") {
        return NextResponse.json(
          { success: false, error: { code, message: error.message } },
          { status: 400 }
        );
      }
    }
    logger.error("Outbound ship error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
