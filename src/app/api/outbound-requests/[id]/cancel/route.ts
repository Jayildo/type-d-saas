import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

const CANCELLABLE_STATUSES = ["REGISTERED", "APPROVED", "PICKING", "PACKING"];

// POST /api/outbound-requests/[id]/cancel - 출고 요청 취소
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

    let reason: string | undefined;
    try {
      const body = await request.json();
      reason = typeof body?.reason === "string" ? body.reason : undefined;
    } catch {
      // body가 없거나 JSON이 아닌 경우 무시
    }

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

    // 취소 가능한 상태 확인 (SHIPPED/DELIVERED/CANCELLED 불가)
    if (!CANCELLABLE_STATUSES.includes(outboundRequest.status)) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_STATUS",
            message: "등록·승인·피킹·포장 상태에서만 취소할 수 있습니다.",
          },
        },
        { status: 400 }
      );
    }

    // 트랜잭션으로 취소 처리
    const updated = await prisma.$transaction(async (tx) => {
      const transactionRecords: Array<Record<string, unknown>> = [];

      for (const item of outboundRequest.items) {
        // 최신 재고 상태 재조회 (race condition 방지)
        const stock = await tx.stock.findUnique({ where: { id: item.stockId } });
        if (!stock) continue;

        // reservedQty가 음수가 되지 않도록 검증
        if (stock.reservedQty - item.requestedQty < 0) {
          throw Object.assign(
            new Error(
              `예약 수량이 부족합니다. 재고 ID: ${item.stockId} (예약: ${stock.reservedQty}, 복구: ${item.requestedQty})`
            ),
            { code: "INSUFFICIENT_RESERVED" }
          );
        }

        const newAvailableQty = stock.availableQty + item.requestedQty;
        const newReservedQty = stock.reservedQty - item.requestedQty;

        // 재고 복구: availableQty 증가, reservedQty 감소
        await tx.stock.update({
          where: { id: item.stockId },
          data: {
            availableQty: { increment: item.requestedQty },
            reservedQty: { decrement: item.requestedQty },
            storageStatus: "STORED",
          },
        });

        // 재고 트랜잭션 기록 수집
        transactionRecords.push({
          stockId: item.stockId,
          type: "CANCEL",
          quantity: item.requestedQty,
          beforeAvailable: stock.availableQty,
          afterAvailable: newAvailableQty,
          beforeReserved: stock.reservedQty,
          afterReserved: newReservedQty,
          referenceType: "OutboundRequest",
          referenceId: outboundRequest.id,
          note: `출고 취소 (${outboundRequest.outboundNumber})${reason ? ` - ${reason}` : ""}`,
          createdBy: session.user.id,
        });
      }

      // 수집된 재고 트랜잭션 일괄 저장
      if (transactionRecords.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await tx.stockTransaction.createMany({ data: transactionRecords as any });
      }

      // 출고 요청 상태 CANCELLED로 업데이트 + 이력 기록
      const cancelled = await tx.outboundRequest.update({
        where: { id },
        data: {
          status: "CANCELLED",
          statusHistory: {
            create: {
              fromStatus: outboundRequest.status,
              toStatus: "CANCELLED",
              changedBy: session.user.id,
              note: reason ? `출고 취소: ${reason}` : "출고 취소",
            },
          },
        },
      });

      await createNotification({
        userId: outboundRequest.userId,
        type: "OUTBOUND_CANCELLED",
        title: "출고 요청 취소",
        message: reason ? `취소 사유: ${reason}` : "출고 요청이 취소되었습니다.",
        link: `/outbound-requests/${outboundRequest.id}`,
        tx,
      });

      return cancelled;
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
    if (error instanceof Error && "code" in error) {
      const code = (error as Error & { code: string }).code;
      if (code === "INSUFFICIENT_RESERVED") {
        return NextResponse.json(
          { success: false, error: { code, message: error.message } },
          { status: 400 }
        );
      }
    }
    logger.error("Outbound cancel error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
