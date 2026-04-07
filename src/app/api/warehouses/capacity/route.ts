import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

// GET /api/warehouses/capacity - 전체 창고 용량 조회 (창고직원/관리자)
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
    const canView =
      hasPermission(userRole, PERMISSIONS.LOCATION_VIEW) ||
      hasPermission(userRole, PERMISSIONS.STOCK_VIEW_ALL);

    if (!canView) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const warehouses = await prisma.warehouse.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: { name: "asc" },
    });

    const warehouseIds = warehouses.map((w) => w.id);

    const [locationAggs, stockCounts] = await Promise.all([
      prisma.storageLocation.groupBy({
        by: ["warehouseId"],
        where: { warehouseId: { in: warehouseIds }, isActive: true },
        _sum: { maxCBM: true, currentCBM: true },
        _count: { _all: true },
      }),
      prisma.stock.groupBy({
        by: ["warehouseId"],
        where: { warehouseId: { in: warehouseIds } },
        _count: { _all: true },
      }),
    ]);

    const locMap = new Map(locationAggs.map((l) => [l.warehouseId, l]));
    const stkMap = new Map(stockCounts.map((s) => [s.warehouseId, s._count._all]));

    const warehouseCapacities = warehouses.map((warehouse) => {
      const loc = locMap.get(warehouse.id);
      const totalCapacityCBM = loc?._sum.maxCBM ? Number(loc._sum.maxCBM) : 0;
      const usedCapacityCBM = loc?._sum.currentCBM ? Number(loc._sum.currentCBM) : 0;
      const utilizationRate =
        totalCapacityCBM > 0
          ? Math.round((usedCapacityCBM / totalCapacityCBM) * 10000) / 100
          : 0;

      return {
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        warehouseCode: warehouse.code,
        totalCapacityCBM,
        usedCapacityCBM,
        utilizationRate,
        totalStockItems: stkMap.get(warehouse.id) ?? 0,
        locationCount: loc?._count._all ?? 0,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        warehouses: warehouseCapacities,
      },
    });
  } catch (error) {
    console.error("Warehouses capacity GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
