import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/warehouses/[id]/capacity - 단일 창고 용량 조회
export async function GET(
  request: NextRequest,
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

    const warehouse = await prisma.warehouse.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        code: true,
        isActive: true,
      },
    });

    if (!warehouse) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "창고를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // StorageLocation 집계: maxCBM 합계, currentCBM 합계, 위치 수
    const locationAgg = await prisma.storageLocation.aggregate({
      where: { warehouseId: id, isActive: true },
      _sum: {
        maxCBM: true,
        currentCBM: true,
      },
      _count: true,
    });

    // 해당 창고의 재고 아이템 수
    const stockCount = await prisma.stock.count({
      where: { warehouseId: id },
    });

    const totalCapacityCBM = locationAgg._sum.maxCBM
      ? Number(locationAgg._sum.maxCBM)
      : 0;
    const usedCapacityCBM = locationAgg._sum.currentCBM
      ? Number(locationAgg._sum.currentCBM)
      : 0;
    const utilizationRate =
      totalCapacityCBM > 0
        ? Math.round((usedCapacityCBM / totalCapacityCBM) * 10000) / 100
        : 0;

    return NextResponse.json({
      success: true,
      data: {
        warehouseId: warehouse.id,
        warehouseName: warehouse.name,
        warehouseCode: warehouse.code,
        totalCapacityCBM,
        usedCapacityCBM,
        utilizationRate,
        totalStockItems: stockCount,
        locationCount: locationAgg._count,
      },
    });
  } catch (error) {
    console.error("Warehouse capacity GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
