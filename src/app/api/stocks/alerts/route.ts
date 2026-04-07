import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

const RATE_PER_CBM_PER_DAY = 500; // KRW
const LONG_TERM_DAYS = 30;

// GET /api/stocks/alerts - 30일 이상 장기 보관 재고 알림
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
    const canViewAll =
      hasPermission(userRole, PERMISSIONS.STOCK_VIEW_ALL);

    const now = new Date();
    const thresholdDate = new Date(now.getTime() - LONG_TERM_DAYS * 24 * 60 * 60 * 1000);

    const where: Record<string, unknown> = {
      storageStatus: "STORED",
      storedAt: { lte: thresholdDate },
    };

    if (!canViewAll) {
      where.userId = session.user.id;
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);

    const [stocks, total] = await Promise.all([
      prisma.stock.findMany({
        where,
        include: {
          product: {
            select: {
              name: true,
              sku: true,
              width: true,
              height: true,
              depth: true,
            },
          },
          warehouse: {
            select: {
              name: true,
            },
          },
        },
        orderBy: { storedAt: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.stock.count({ where }),
    ]);

    const alerts = stocks.map((stock) => {
      const dayStored = Math.ceil(
        (now.getTime() - stock.storedAt.getTime()) / (1000 * 60 * 60 * 24)
      );

      const width = stock.product.width ? Number(stock.product.width) : 0;
      const height = stock.product.height ? Number(stock.product.height) : 0;
      const depth = stock.product.depth ? Number(stock.product.depth) : 0;

      const cbmPerItem =
        width > 0 && height > 0 && depth > 0
          ? (width * height * depth) / 1_000_000
          : 0.01;

      const totalCBM = cbmPerItem * stock.totalQty;
      const estimatedFee = Math.round(dayStored * totalCBM * RATE_PER_CBM_PER_DAY);

      return {
        stockId: stock.id,
        productName: stock.product.name,
        sku: stock.product.sku,
        warehouseName: stock.warehouse.name,
        qty: stock.totalQty,
        dayStored,
        estimatedFee,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        alerts,
        totalAlerts: total,
      },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("Stocks alerts GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
