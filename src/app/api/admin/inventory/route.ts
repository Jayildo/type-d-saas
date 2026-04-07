import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { safeParseInt } from "@/lib/utils";

// GET /api/admin/inventory
export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (!hasPermission(session.user.role, PERMISSIONS.STOCK_VIEW_ALL)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "재고 조회 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = safeParseInt(searchParams.get("page"), 1);
    const limit = safeParseInt(searchParams.get("limit"), 20, 100);
    const warehouseId = searchParams.get("warehouseId");
    const userId = searchParams.get("userId");
    const lowStock = searchParams.get("lowStock");

    const where: Record<string, unknown> = {};

    if (warehouseId) {
      where.warehouseId = warehouseId;
    }

    if (userId) {
      where.userId = userId;
    }

    if (lowStock === "true") {
      where.availableQty = { lt: 10 };
    }

    const [stocks, total] = await Promise.all([
      prisma.stock.findMany({
        where,
        include: {
          product: { select: { id: true, name: true, sku: true, category: true } },
          warehouse: { select: { id: true, name: true, city: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.stock.count({ where }),
    ]);

    const formatted = stocks.map((stock) => ({
      id: stock.id,
      productName: stock.product.name,
      sku: stock.product.sku,
      category: stock.product.category,
      totalQty: stock.totalQty,
      availableQty: stock.availableQty,
      reservedQty: stock.reservedQty,
      warehouseId: stock.warehouse.id,
      warehouseName: stock.warehouse.name,
      warehouseCity: stock.warehouse.city,
      userId: stock.user?.id || null,
      userName: stock.user?.name || "-",
      userEmail: stock.user?.email || "-",
      storageStatus: stock.storageStatus,
      updatedAt: stock.updatedAt.toISOString(),
    }));

    return NextResponse.json(
      {
        success: true,
        data: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      {
        headers: {
          "Cache-Control": "private, max-age=30",
        },
      }
    );
  } catch (error) {
    console.error("Admin Inventory GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
