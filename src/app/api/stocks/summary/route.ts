import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

// GET /api/stocks/summary - 재고 요약 (창고별)
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.STOCK_VIEW_ALL);

    const { searchParams } = new URL(request.url);
    const userId = canViewAll ? searchParams.get("userId") : session.user.id;

    // 창고 목록 조회
    const warehouses = await prisma.warehouse.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
        location: true,
      },
      orderBy: { name: "asc" },
    });

    // 각 창고별 재고 요약 (N+1 방지: 2개 쿼리로 모든 창고 데이터 조회)
    const stockFilter: Record<string, unknown> = {
      totalQty: { gt: 0 },
    };
    if (userId) {
      stockFilter.userId = userId;
    }

    const [warehouseStats, productGroups] = await Promise.all([
      // 창고별 재고 통계 (1 query)
      prisma.stock.groupBy({
        by: ["warehouseId"],
        where: stockFilter,
        _sum: {
          availableQty: true,
          reservedQty: true,
          totalQty: true,
        },
        _count: {
          _all: true,
        },
      }),
      // 창고별 상품 종류 수 (1 query)
      prisma.stock.groupBy({
        by: ["warehouseId", "productId"],
        where: stockFilter,
      }),
    ]);

    // 창고별 통계 맵
    const statsMap = new Map(
      warehouseStats.map((s) => [s.warehouseId, s])
    );

    // 창고별 고유 상품 수 계산
    const productCountMap = new Map<string, number>();
    for (const pg of productGroups) {
      productCountMap.set(
        pg.warehouseId,
        (productCountMap.get(pg.warehouseId) || 0) + 1
      );
    }

    const summaries = warehouses.map((warehouse) => {
      const stats = statsMap.get(warehouse.id);
      return {
        warehouse,
        summary: {
          productTypes: productCountMap.get(warehouse.id) || 0,
          stockRecords: stats?._count._all || 0,
          totalQty: stats?._sum.totalQty || 0,
          availableQty: stats?._sum.availableQty || 0,
          reservedQty: stats?._sum.reservedQty || 0,
        },
      };
    });

    // 전체 합계 (이미 가져온 groupBy 데이터에서 계산)
    const uniqueProducts = new Set(productGroups.map((pg) => pg.productId));
    const totalSummary = {
      productTypes: uniqueProducts.size,
      stockRecords: warehouseStats.reduce((sum, s) => sum + s._count._all, 0),
      totalQty: warehouseStats.reduce((sum, s) => sum + (s._sum.totalQty || 0), 0),
      availableQty: warehouseStats.reduce((sum, s) => sum + (s._sum.availableQty || 0), 0),
      reservedQty: warehouseStats.reduce((sum, s) => sum + (s._sum.reservedQty || 0), 0),
    };

    return NextResponse.json({
      success: true,
      data: {
        byWarehouse: summaries,
        total: totalSummary,
      },
    }, {
      headers: { 'Cache-Control': 'private, max-age=30, stale-while-revalidate=60' },
    });
  } catch (error) {
    console.error("Stock summary error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
