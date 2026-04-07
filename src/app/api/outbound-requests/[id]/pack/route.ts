import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { outboundPackingSchema } from "@/lib/validations";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

// POST /api/outbound-requests/[id]/pack - 출고 포장 완료 처리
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

    const validatedData = outboundPackingSchema.safeParse(body);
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
      },
    });

    if (!outboundRequest) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "출고 요청을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 포장 가능한 상태 확인 (REGISTERED, PAYMENT_COMPLETED, PACKING)
    const packableStatuses = ["REGISTERED", "PAYMENT_COMPLETED", "PACKING"];
    if (!packableStatuses.includes(outboundRequest.status)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "이 상태에서는 포장 처리를 할 수 없습니다." } },
        { status: 400 }
      );
    }

    // 포장 수량 검증
    for (const packItem of data.items) {
      if (packItem.packedQty <= 0) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "포장 수량은 1개 이상이어야 합니다" } },
          { status: 400 }
        );
      }

      const requestItem = outboundRequest.items.find((item) => item.id === packItem.itemId);
      if (!requestItem) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: `아이템을 찾을 수 없습니다. (ID: ${packItem.itemId})` } },
          { status: 400 }
        );
      }
      if (packItem.packedQty > requestItem.requestedQty) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "포장 수량이 요청 수량을 초과할 수 없습니다." } },
          { status: 400 }
        );
      }
    }

    // 트랜잭션으로 포장 완료 처리
    const updated = await prisma.$transaction(async (tx) => {
      // 아이템별 포장 수량 업데이트
      for (const packItem of data.items) {
        await tx.outboundItem.update({
          where: { id: packItem.itemId },
          data: { packedQty: packItem.packedQty },
        });
      }

      // 출고 요청 업데이트
      const request = await tx.outboundRequest.update({
        where: { id },
        data: {
          status: "PACKING",
          totalWeight: data.totalWeight,
          totalCBM: data.totalCBM,
          packedAt: new Date(),
          internalNote: data.note
            ? outboundRequest.internalNote
              ? `${outboundRequest.internalNote}\n[포장] ${data.note}`
              : `[포장] ${data.note}`
            : outboundRequest.internalNote,
          statusHistory: {
            create: {
              fromStatus: outboundRequest.status,
              toStatus: "PACKING",
              changedBy: session.user.id,
              note: data.note || "포장 완료",
            },
          },
        },
      });

      // 배송 정보 생성 또는 업데이트 (사진 저장)
      await tx.outboundShipment.upsert({
        where: { outboundRequestId: id },
        create: {
          outboundRequestId: id,
          packingPhotos: data.photos,
        },
        update: {
          packingPhotos: data.photos,
        },
      });

      await createNotification({
        userId: outboundRequest.userId,
        type: "PACKING_COMPLETED",
        title: "출고 포장 완료",
        message: "포장이 완료되었습니다.",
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
        totalWeight: updated.totalWeight ? Number(updated.totalWeight) : null,
        totalCBM: updated.totalCBM ? Number(updated.totalCBM) : null,
        packedAt: updated.packedAt?.toISOString() || null,
      },
    });
  } catch (error) {
    logger.error("Outbound pack error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
