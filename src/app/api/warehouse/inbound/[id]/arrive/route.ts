import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { UserRole } from "@/types";
import { logger } from "@/lib/logger";

// POST /api/warehouse/inbound/[id]/arrive - 입고 확인 처리
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role as UserRole;
    if (!hasPermission(userRole, PERMISSIONS.INBOUND_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "입고 처리 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { id } = await params;

    // 주문 조회
    const order = await prisma.order.findUnique({
      where: { id },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 상태 확인
    if (order.status !== "REGISTERED" && order.status !== "INBOUND_WAITING") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_STATUS",
            message: `입고 확인할 수 없는 상태입니다. (현재 상태: ${order.status})`
          }
        },
        { status: 400 }
      );
    }

    // 트랜잭션으로 상태 업데이트
    const updatedOrder = await prisma.$transaction(async (tx) => {
      // 주문 상태 업데이트
      const updated = await tx.order.update({
        where: { id },
        data: {
          status: "INBOUND_WAITING",
          inboundAt: new Date(),
        },
      });

      // 상태 히스토리 추가
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: order.status,
          toStatus: "INBOUND_WAITING",
          changedBy: session.user.id,
          note: "입고 확인",
        },
      });

      return updated;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updatedOrder.id,
        orderNumber: updatedOrder.orderNumber,
        status: updatedOrder.status,
        inboundAt: updatedOrder.inboundAt?.toISOString(),
      },
      message: "입고가 확인되었습니다.",
    });
  } catch (error) {
    logger.error("Warehouse Inbound Arrive error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
