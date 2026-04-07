import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

const RATE_PER_CBM_PER_DAY = 500; // KRW

// GET /api/storage-fees/calculate - 현재 보관료 계산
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
    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.STORAGE_INVOICE_VIEW_ALL);

    // 대상 사용자 결정
    let targetUserId = session.user.id;
    const requestedUserId = searchParams.get("userId");

    if (requestedUserId && canViewAll) {
      targetUserId = requestedUserId;
    } else if (requestedUserId && !canViewAll) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "다른 사용자의 보관료를 조회할 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 200);

    const stockWhere = {
      userId: targetUserId,
      storageStatus: "STORED" as const,
    };

    const now = new Date();

    // 전체 합계를 raw SQL로 계산 (모든 행을 로드하지 않고 DB에서 집계)
    const [summary] = await prisma.$queryRaw<[{
      total_items: bigint;
      total_cbm: number;
      total_fee: number;
    }]>`
      SELECT
        COUNT(*)::bigint AS total_items,
        COALESCE(SUM(
          CASE
            WHEN p."width" > 0 AND p."height" > 0 AND p."depth" > 0
            THEN (p."width" * p."height" * p."depth" / 1000000.0) * s."totalQty"
            ELSE 0.01 * s."totalQty"
          END
        ), 0)::float8 AS total_cbm,
        COALESCE(SUM(
          ROUND(
            CEIL(EXTRACT(EPOCH FROM (${now}::timestamp - s."storedAt")) / 86400.0)
            * CASE
                WHEN p."width" > 0 AND p."height" > 0 AND p."depth" > 0
                THEN (p."width" * p."height" * p."depth" / 1000000.0) * s."totalQty"
                ELSE 0.01 * s."totalQty"
              END
            * ${RATE_PER_CBM_PER_DAY}
          )
        ), 0)::float8 AS total_fee
      FROM "Stock" s
      JOIN "Product" p ON s."productId" = p."id"
      WHERE s."userId" = ${targetUserId}
        AND s."storageStatus" = 'STORED'
    `;

    const grandTotalCBM = summary.total_cbm;
    let grandTotalFee = Math.round(summary.total_fee);
    const total = Number(summary.total_items);

    // PricingTier 보관료 할인 적용
    const userWithTier = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        pricingTier: {
          select: { storageDiscount: true },
        },
      },
    });
    const storageDiscount = userWithTier?.pricingTier
      ? Number(userWithTier.pricingTier.storageDiscount)
      : 0;
    if (storageDiscount > 0) {
      grandTotalFee = Math.round(grandTotalFee * (1 - storageDiscount));
    }

    // 페이지네이션된 상세 목록
    const paginatedStocks = await prisma.stock.findMany({
      where: stockWhere,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            width: true,
            height: true,
            depth: true,
          },
        },
        warehouse: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      skip: (page - 1) * limit,
      take: limit,
    });

    const stockDetails = paginatedStocks.map((stock) => {
      const days = Math.ceil(
        (now.getTime() - stock.storedAt.getTime()) / (1000 * 60 * 60 * 24)
      );

      // CBM 계산: cm -> m3
      const width = stock.product.width ? Number(stock.product.width) : 0;
      const height = stock.product.height ? Number(stock.product.height) : 0;
      const depth = stock.product.depth ? Number(stock.product.depth) : 0;

      const cbmPerItem =
        width > 0 && height > 0 && depth > 0
          ? Math.round((width * height * depth) / 1_000_000 * 1_000_000) / 1_000_000
          : 0.01;

      const totalCBM = Math.round(cbmPerItem * stock.totalQty * 10000) / 10000;
      const fee = Math.round(days * totalCBM * RATE_PER_CBM_PER_DAY);

      return {
        stockId: stock.id,
        productName: stock.product.name,
        sku: stock.product.sku,
        warehouseName: stock.warehouse.name,
        qty: stock.totalQty,
        days,
        cbm: Math.round(totalCBM * 10000) / 10000,
        fee,
      };
    });

    return NextResponse.json({
      success: true,
      data: {
        stocks: stockDetails,
        totalFee: grandTotalFee,
        totalCBM: Math.round(grandTotalCBM * 10000) / 10000,
        totalBoxes: total,
        ratePerCBMPerDay: RATE_PER_CBM_PER_DAY,
        storageDiscount,
      },
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("StorageFees calculate GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
