import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { logger } from "@/lib/logger";

// GET /api/stocks - 재고 목록 조회
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1") || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20") || 20));
    const warehouseId = searchParams.get("warehouseId") || "";
    const productId = searchParams.get("productId") || "";
    const search = searchParams.get("search") || "";
    const storageStatus = searchParams.get("storageStatus") || "";
    const hasStock = searchParams.get("hasStock"); // "true" = 재고 있음만

    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.STOCK_VIEW_ALL);

    // 필터 조건 구성
    const where: Record<string, unknown> = {};

    // 관리자/창고직원이 아니면 자신의 재고만 조회
    if (!canViewAll) {
      where.userId = session.user.id;
    } else {
      // 관리자가 특정 유저 재고만 보고 싶을 때
      const userId = searchParams.get("userId");
      if (userId) {
        where.userId = userId;
      }
    }

    // 창고 필터
    if (warehouseId) {
      where.warehouseId = warehouseId;
    }

    // 상품 필터
    if (productId) {
      where.productId = productId;
    }

    // 상품명/SKU 검색
    if (search) {
      where.product = {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
          { barcode: { contains: search, mode: "insensitive" } },
        ],
      };
    }

    // 보관 상태 필터
    if (storageStatus) {
      where.storageStatus = storageStatus;
    }

    // 재고 있음만
    if (hasStock === "true") {
      where.totalQty = { gt: 0 };
    }

    const skip = (page - 1) * limit;

    const [stocks, total] = await Promise.all([
      prisma.stock.findMany({
        where,
        include: {
          product: {
            select: {
              id: true,
              sku: true,
              barcode: true,
              name: true,
              nameEn: true,
              category: true,
              images: true,
              isNoData: true,
            },
          },
          warehouse: {
            select: {
              id: true,
              name: true,
              code: true,
              location: true,
            },
          },
          location: {
            select: {
              id: true,
              code: true,
              zone: true,
              aisle: true,
              rack: true,
              level: true,
            },
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: [{ warehouse: { name: "asc" } }, { product: { name: "asc" } }],
        skip,
        take: limit,
      }),
      prisma.stock.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: stocks.map((stock) => ({
        id: stock.id,
        product: stock.product,
        warehouse: stock.warehouse,
        location: stock.location,
        user: stock.user,
        availableQty: stock.availableQty,
        reservedQty: stock.reservedQty,
        totalQty: stock.totalQty,
        storageStatus: stock.storageStatus,
        storedAt: stock.storedAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    logger.error("Stocks list error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
