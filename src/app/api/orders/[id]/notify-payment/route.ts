import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

// POST /api/orders/[id]/notify-payment - Customer notifies admin of payment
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

    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        userId: true,
        user: { select: { name: true } },
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // Only the order owner can send this notification
    if (order.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "본인의 주문만 알림을 보낼 수 있습니다." } },
        { status: 403 }
      );
    }

    if (order.status !== "PAYMENT_PENDING") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "결제 대기 상태의 주문만 알림을 보낼 수 있습니다." } },
        { status: 400 }
      );
    }

    // Find all admin users
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
    });

    if (admins.length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "NO_ADMIN", message: "관리자를 찾을 수 없습니다." } },
        { status: 500 }
      );
    }

    // Create notification for each admin
    await prisma.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        type: "PAYMENT_NOTIFICATION",
        title: "입금 완료 알림",
        message: `고객 ${order.user.name}님이 주문 ${order.orderNumber}의 입금을 완료했다고 알립니다.`,
        link: `/admin/orders?search=${order.orderNumber}`,
      })),
    });

    return NextResponse.json({
      success: true,
      message: "입금 완료 알림이 전송되었습니다.",
    });
  } catch (error) {
    logger.error("Notify payment error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
