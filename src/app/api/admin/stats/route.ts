import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

function getDateRange(period: string): { gte: Date } {
  const now = new Date();
  switch (period) {
    case "today": {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return { gte: start };
    }
    case "week": {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      start.setHours(0, 0, 0, 0);
      return { gte: start };
    }
    case "month": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { gte: start };
    }
    case "quarter": {
      const quarterMonth = Math.floor(now.getMonth() / 3) * 3;
      const start = new Date(now.getFullYear(), quarterMonth, 1);
      return { gte: start };
    }
    case "year": {
      const start = new Date(now.getFullYear(), 0, 1);
      return { gte: start };
    }
    default: {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { gte: start };
    }
  }
}

// GET /api/admin/stats
export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (!hasPermission(session.user.role, PERMISSIONS.STATS_VIEW_FULL)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "통계 조회 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "month";
    const dateFilter = getDateRange(period);

    const [
      orderStats,
      revenueResult,
      totalUsers,
      newUsersCount,
      purchaseStats,
    ] = await Promise.all([
      // Order counts by status
      prisma.order.groupBy({
        by: ["status"],
        _count: true,
        where: { createdAt: dateFilter },
      }),
      // Revenue from completed orders
      prisma.order.aggregate({
        _sum: { totalAmount: true },
        where: {
          status: { in: ["PAYMENT_COMPLETED", "PACKING", "SHIPPED", "DELIVERED"] },
          paidAt: dateFilter,
        },
      }),
      // Total users
      prisma.user.count(),
      // New users in period
      prisma.user.count({ where: { createdAt: dateFilter } }),
      // Purchase order stats
      prisma.purchaseOrder.groupBy({
        by: ["status"],
        _count: true,
        where: { createdAt: dateFilter },
      }),
    ]);

    const orderStatsMap: Record<string, number> = {};
    let totalOrders = 0;
    for (const entry of orderStats) {
      orderStatsMap[entry.status] = entry._count;
      totalOrders += entry._count;
    }

    const purchaseStatsMap: Record<string, number> = {};
    let totalPurchaseOrders = 0;
    for (const entry of purchaseStats) {
      purchaseStatsMap[entry.status] = entry._count;
      totalPurchaseOrders += entry._count;
    }

    const revenue = revenueResult._sum.totalAmount
      ? Number(revenueResult._sum.totalAmount)
      : 0;

    return NextResponse.json(
      {
        success: true,
        data: {
          orderStats: orderStatsMap,
          totalOrders,
          revenue,
          userStats: {
            total: totalUsers,
            newInPeriod: newUsersCount,
          },
          purchaseStats: purchaseStatsMap,
          totalPurchaseOrders,
        },
      },
      {
        headers: {
          "Cache-Control": "private, max-age=60",
        },
      }
    );
  } catch (error) {
    console.error("Admin Stats GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
