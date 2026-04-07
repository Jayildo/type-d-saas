import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";

export async function GET(_request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "관리자 권한이 필요합니다." } },
      { status: 403 }
    );
  }

  try {
    const cached = await cache.get("admin:alerts").catch(() => null);
    if (cached) {
      return NextResponse.json(cached, {
        headers: { "Cache-Control": "private, max-age=30" },
      });
    }

    const fortyEightHoursAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);

    const [lowStockCount, staleOrderCount, openIssueCount] = await Promise.all([
      prisma.stock.count({ where: { availableQty: { lte: 5, gt: 0 } } }),
      prisma.order.count({
        where: {
          status: { notIn: ["DELIVERED", "CANCELLED", "REFUNDED"] },
          createdAt: { lt: fortyEightHoursAgo },
        },
      }),
      prisma.issue.count({ where: { status: "OPEN" } }),
    ]);

    // Get details for each alert type
    const [lowStockItems, staleOrderItems, openIssueItems] = await Promise.all([
      prisma.stock.findMany({
        where: { availableQty: { lte: 5, gt: 0 } },
        include: {
          product: { select: { name: true } },
          warehouse: { select: { name: true } },
        },
        take: 10,
        orderBy: { availableQty: "asc" },
      }),
      prisma.order.findMany({
        where: {
          status: { notIn: ["DELIVERED", "CANCELLED", "REFUNDED"] },
          createdAt: { lt: fortyEightHoursAgo },
        },
        select: { id: true, orderNumber: true, status: true, createdAt: true },
        take: 10,
        orderBy: { createdAt: "asc" },
      }),
      prisma.issue.findMany({
        where: { status: "OPEN" },
        select: { id: true, type: true, description: true, createdAt: true },
        take: 10,
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const responseData = {
      success: true,
      data: {
        alerts: [
          {
            type: "low_stock",
            label: "재고 부족",
            count: lowStockCount,
            severity: lowStockCount > 0 ? "warning" : "ok",
            items: lowStockItems.map((s) => ({
              id: s.id,
              label: s.product?.name || "상품없음",
              detail: `${s.availableQty}개 남음 (${s.warehouse?.name || ""})`,
            })),
          },
          {
            type: "stale_orders",
            label: "48시간+ 미처리 주문",
            count: staleOrderCount,
            severity: staleOrderCount > 0 ? "error" : "ok",
            items: staleOrderItems.map((o) => ({
              id: o.id,
              label: o.orderNumber,
              detail: `${o.status} (${new Date(o.createdAt).toLocaleDateString("ko-KR")})`,
            })),
          },
          {
            type: "open_issues",
            label: "미해결 이슈",
            count: openIssueCount,
            severity: openIssueCount > 0 ? "warning" : "ok",
            items: openIssueItems.map((i) => ({
              id: i.id,
              label: i.type,
              detail: i.description?.slice(0, 50) || "",
            })),
          },
        ],
      },
    };

    await cache.set("admin:alerts", responseData, 30).catch(() => {});

    return NextResponse.json(responseData, {
      headers: { "Cache-Control": "private, max-age=30" },
    });
  } catch (error) {
    console.error("Admin alerts error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
