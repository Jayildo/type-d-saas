import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { UserRole } from "@/types";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

// POST /api/warehouse/packing/[id]/start - 포장 시작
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
    if (!hasPermission(userRole, PERMISSIONS.PACKING_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "포장 처리 권한이 없습니다." } },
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

    // 상태 확인 (결제 완료된 주문만 포장 시작 가능)
    if (order.status !== "PAYMENT_COMPLETED") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_STATUS",
            message: `포장을 시작할 수 없는 상태입니다. (현재 상태: ${order.status})`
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
          status: "PACKING",
        },
      });

      // 상태 히스토리 추가
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: order.status,
          toStatus: "PACKING",
          changedBy: session.user.id,
          note: "포장 시작",
        },
      });

      await createNotification({
        userId: order.userId,
        type: "PACKING_STARTED",
        title: "포장 시작",
        message: "포장이 시작되었습니다.",
        link: `/orders/${order.id}`,
        tx,
      });

      return updated;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updatedOrder.id,
        orderNumber: updatedOrder.orderNumber,
        status: updatedOrder.status,
      },
      message: "포장이 시작되었습니다.",
    });
  } catch (error) {
    logger.error("Warehouse Packing Start error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
