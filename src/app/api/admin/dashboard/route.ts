import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";

export async function GET() {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "관리자 권한이 필요합니다." } },
        { status: 403 }
      );
    }

    const cacheKey = "admin:dashboard";
    const cached = await cache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          "X-Cache": "HIT",
          "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
        },
      });
    }

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // 11개 쿼리로 최적화 (기존 13개): orderCount, purchaseOrderCount, outboundCount를
    // groupBy 결과에서 파생 계산하여 3개 → 0개로 제거
    const [
      ordersByStatus,
      outboundsByStatus,
      stockStats,
      userStats,
      recentOrders,
      recentOutbounds,
      orderMonthlyRevenue,
      outboundMonthlyRevenue,
      purchaseOrdersByStatus,
      recentPurchaseOrders,
    ] = await Promise.all([
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.outboundRequest.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.stock.aggregate({
        _sum: { totalQty: true, availableQty: true },
        _count: true,
      }),
      prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
      prisma.order.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          createdAt: true,
          user: { select: { name: true } },
          totalAmount: true,
        },
      }),
      prisma.outboundRequest.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          outboundNumber: true,
          status: true,
          createdAt: true,
          user: { select: { name: true } },
          totalAmount: true,
        },
      }),
      prisma.order.aggregate({
        where: {
          paidAt: { gte: monthStart },
          totalAmount: { not: null },
        },
        _sum: { totalAmount: true },
      }),
      prisma.outboundRequest.aggregate({
        where: {
          createdAt: { gte: monthStart },
          totalAmount: { not: null },
          status: { in: ["SHIPPED", "DELIVERED"] },
        },
        _sum: { totalAmount: true },
      }),
      prisma.purchaseOrder.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.purchaseOrder.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          purchaseOrderNumber: true,
          status: true,
          createdAt: true,
          user: { select: { name: true } },
          totalAmountKRW: true,
        },
      }),
    ]);

    // groupBy 결과에서 total 파생 계산
    const orderCount = ordersByStatus.reduce((sum, g) => sum + g._count._all, 0);
    const outboundCount = outboundsByStatus.reduce((sum, g) => sum + g._count._all, 0);
    const purchaseOrderCount = purchaseOrdersByStatus.reduce((sum, g) => sum + g._count._all, 0);

    const responseData = {
      success: true,
      data: {
        orders: { total: orderCount, byStatus: ordersByStatus },
        outbounds: { total: outboundCount, byStatus: outboundsByStatus },
        stocks: {
          totalItems: stockStats._count,
          totalQty: stockStats._sum.totalQty || 0,
          availableQty: stockStats._sum.availableQty || 0,
        },
        users: {
          byRole: userStats,
          total: userStats.reduce((sum, r) => sum + r._count._all, 0),
        },
        recentOrders: recentOrders.map((o) => ({
          ...o,
          totalAmount: o.totalAmount ? Number(o.totalAmount) : null,
          createdAt: o.createdAt.toISOString(),
        })),
        recentOutbounds: recentOutbounds.map((o) => ({
          ...o,
          totalAmount: o.totalAmount ? Number(o.totalAmount) : null,
          createdAt: o.createdAt.toISOString(),
        })),
        purchaseOrders: { total: purchaseOrderCount, byStatus: purchaseOrdersByStatus },
        recentPurchaseOrders: recentPurchaseOrders.map((o) => ({
          id: o.id,
          orderNumber: o.purchaseOrderNumber,
          status: o.status,
          createdAt: o.createdAt.toISOString(),
          user: { name: o.user.name },
          totalAmount: o.totalAmountKRW ? Number(o.totalAmountKRW) : null,
        })),
        monthlyRevenue:
          Number(orderMonthlyRevenue._sum.totalAmount || 0) +
          Number(outboundMonthlyRevenue._sum.totalAmount || 0),
      },
    };

    await cache.set(cacheKey, responseData, 30);

    return NextResponse.json(responseData, {
      headers: {
        "X-Cache": "MISS",
        "Cache-Control": "private, max-age=30, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    console.error("Admin Dashboard GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
