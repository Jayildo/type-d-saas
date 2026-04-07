import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

// POST /api/outbound-requests/[id]/complete - 배송 완료 처리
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

    const outboundRequest = await prisma.outboundRequest.findUnique({
      where: { id },
    });

    if (!outboundRequest) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "출고 요청을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 배송 완료 가능한 상태 확인 (SHIPPED)
    if (outboundRequest.status !== "SHIPPED") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "발송된 건만 배송 완료 처리가 가능합니다." } },
        { status: 400 }
      );
    }

    // 배송 완료 처리
    const updated = await prisma.$transaction(async (tx) => {
      // 배송 정보 업데이트
      await tx.outboundShipment.update({
        where: { outboundRequestId: id },
        data: {
          deliveredAt: new Date(),
        },
      });

      // 출고 요청 상태 업데이트
      const request = await tx.outboundRequest.update({
        where: { id },
        data: {
          status: "DELIVERED",
          deliveredAt: new Date(),
          internalNote: body.note
            ? outboundRequest.internalNote
              ? `${outboundRequest.internalNote}\n[배송완료] ${body.note}`
              : `[배송완료] ${body.note}`
            : outboundRequest.internalNote,
          statusHistory: {
            create: {
              fromStatus: outboundRequest.status,
              toStatus: "DELIVERED",
              changedBy: session.user.id,
              note: body.note || "배송 완료",
            },
          },
        },
      });

      await createNotification({
        userId: outboundRequest.userId,
        type: "DELIVERY_COMPLETED",
        title: "배송 완료",
        message: "배송이 완료되었습니다.",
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
        deliveredAt: updated.deliveredAt?.toISOString() || null,
      },
    });
  } catch (error) {
    logger.error("Outbound complete error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
