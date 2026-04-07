import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { safeParseInt } from "@/lib/utils";

// GET /api/stocks/transactions - 재고 변동 이력 조회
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
    const page = safeParseInt(searchParams.get("page"), 1);
    const limit = safeParseInt(searchParams.get("limit"), 50, 100);
    const stockId = searchParams.get("stockId") || "";
    const productId = searchParams.get("productId") || "";
    const warehouseId = searchParams.get("warehouseId") || "";
    const type = searchParams.get("type") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";

    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.STOCK_VIEW_ALL);

    // 필터 조건 구성
    const where: Record<string, unknown> = {};

    // 관리자/창고직원이 아니면 자신의 재고 이력만 조회
    if (!canViewAll) {
      where.stock = {
        userId: session.user.id,
      };
    } else {
      // 관리자가 특정 유저 이력만 보고 싶을 때
      const userId = searchParams.get("userId");
      if (userId) {
        where.stock = {
          userId,
        };
      }
    }

    // 특정 재고 이력
    if (stockId) {
      where.stockId = stockId;
    }

    // 특정 상품 이력
    if (productId) {
      where.stock = {
        ...(where.stock as object || {}),
        productId,
      };
    }

    // 특정 창고 이력
    if (warehouseId) {
      where.stock = {
        ...(where.stock as object || {}),
        warehouseId,
      };
    }

    // 변동 유형 필터
    if (type) {
      where.type = type;
    }

    // 날짜 범위 필터
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        (where.createdAt as Record<string, Date>).gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        (where.createdAt as Record<string, Date>).lte = end;
      }
    }

    const skip = (page - 1) * limit;

    const [transactions, total] = await Promise.all([
      prisma.stockTransaction.findMany({
        where,
        include: {
          stock: {
            include: {
              product: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                },
              },
              warehouse: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
              location: {
                select: {
                  id: true,
                  code: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.stockTransaction.count({ where }),
    ]);

    // createdBy 사용자 정보 조회
    const createdByIds = [...new Set(transactions.map((tx) => tx.createdBy).filter(Boolean) as string[])];
    const users = createdByIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: createdByIds } },
          select: { id: true, name: true },
        })
      : [];
    const userMap = new Map(users.map((u) => [u.id, u]));

    return NextResponse.json({
      success: true,
      data: transactions.map((tx) => ({
        id: tx.id,
        stock: {
          id: tx.stock.id,
          product: tx.stock.product,
          warehouse: tx.stock.warehouse,
          location: tx.stock.location,
        },
        type: tx.type,
        quantity: tx.quantity,
        beforeAvailable: tx.beforeAvailable,
        afterAvailable: tx.afterAvailable,
        beforeReserved: tx.beforeReserved,
        afterReserved: tx.afterReserved,
        referenceType: tx.referenceType,
        referenceId: tx.referenceId,
        note: tx.note,
        createdBy: tx.createdBy ? userMap.get(tx.createdBy) || null : null,
        createdAt: tx.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Stock transactions list error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
