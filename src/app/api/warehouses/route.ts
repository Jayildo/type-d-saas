import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";

// GET /api/warehouses - 활성 창고 목록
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
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50") || 50));

    const cacheKey = `wh:list:${page}:${limit}`;
    const cacheHeaders = { 'Cache-Control': 'private, max-age=60, stale-while-revalidate=120' };

    const cached = await cache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: { "X-Cache": "HIT", ...cacheHeaders },
      });
    }

    const where = { isActive: true };

    const [warehouses, total] = await Promise.all([
      prisma.warehouse.findMany({
        where,
        select: {
          id: true,
          code: true,
          name: true,
          city: true,
          location: true,
        },
        orderBy: { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.warehouse.count({ where }),
    ]);

    const responseData = {
      success: true,
      data: warehouses,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };

    await cache.set(cacheKey, responseData, 3600);

    return NextResponse.json(responseData, {
      headers: { "X-Cache": "MISS", ...cacheHeaders },
    });
  } catch (error) {
    console.error("Warehouses GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
