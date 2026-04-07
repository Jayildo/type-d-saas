import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";

// GET /api/warehouse/dashboard - 창고 대시보드 통계
export async function GET() {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    if (!hasPermission(userRole, PERMISSIONS.INSPECTION_VIEW)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    // 오늘 0시 기준
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      statusCounts,
      recentOrders,
      todayProcessed,
      purchaseStatusCounts,
      recentPurchaseOrders,
    ] = await Promise.all([
      // 배송 주문 상태별 건수
      prisma.order.groupBy({
        by: ["status"],
        _count: true,
      }),
      // 최근 배송 주문 5건
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { id: true, name: true, email: true } },
          warehouse: { select: { code: true, name: true } },
        },
      }),
      // 오늘 처리 완료 건수
      prisma.orderStatusHistory.count({
        where: {
          createdAt: { gte: todayStart },
        },
      }),
      // 구매대행 상태별 건수
      prisma.purchaseOrder.groupBy({
        by: ["status"],
        _count: true,
      }),
      // 최근 구매대행 5건
      prisma.purchaseOrder.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { id: true, name: true, email: true } },
          items: { select: { productName: true } },
        },
      }),
    ]);

    // 배송 상태별 카운트 매핑
    const countMap: Record<string, number> = {};
    statusCounts.forEach((item) => {
      countMap[item.status] = item._count;
    });

    const stats = {
      inboundWaiting: (countMap["REGISTERED"] || 0) + (countMap["INBOUND_WAITING"] || 0),
      inspecting: countMap["INSPECTING"] || 0,
      packingWaiting: (countMap["PAYMENT_COMPLETED"] || 0) + (countMap["PACKING"] || 0),
      todayProcessed,
    };

    // 구매대행 상태별 카운트 매핑
    const purchaseCountMap: Record<string, number> = {};
    purchaseStatusCounts.forEach((item) => {
      purchaseCountMap[item.status] = item._count;
    });

    const purchaseStats = {
      requested: purchaseCountMap["REQUESTED"] || 0,
      accepted: purchaseCountMap["ACCEPTED"] || 0,
      purchasing: (purchaseCountMap["PURCHASING"] || 0) + (purchaseCountMap["CN_SHIPPING"] || 0),
      arrived: (purchaseCountMap["ARRIVED_WAREHOUSE"] || 0) + (purchaseCountMap["COMPLETED"] || 0),
    };

    const formattedOrders = recentOrders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      trackingNumber: order.trackingNumber,
      status: order.status,
      shippingMethod: order.shippingMethod,
      customer: {
        id: order.user.id,
        name: order.user.name,
        email: order.user.email,
      },
      warehouse: order.warehouse
        ? { code: order.warehouse.code, name: order.warehouse.name }
        : null,
      createdAt: order.createdAt.toISOString(),
    }));

    const formattedPurchaseOrders = recentPurchaseOrders.map((po) => ({
      id: po.id,
      purchaseOrderNumber: po.purchaseOrderNumber,
      status: po.status,
      customer: {
        id: po.user.id,
        name: po.user.name,
        email: po.user.email,
      },
      productName: po.items[0]?.productName || "-",
      itemCount: po.items.length,
      createdAt: po.createdAt.toISOString(),
    }));

    return NextResponse.json(
      {
        success: true,
        data: {
          stats,
          recentOrders: formattedOrders,
          purchaseStats,
          recentPurchaseOrders: formattedPurchaseOrders,
        },
      },
      {
        headers: {
          "Cache-Control": "private, max-age=30",
        },
      }
    );
  } catch (error) {
    logger.error("Warehouse Dashboard GET error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
