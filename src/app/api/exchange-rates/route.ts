import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { exchangeRateSchema } from "@/lib/validations";

// GET /api/exchange-rates - 환율 목록 조회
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
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const fromCurrency = searchParams.get("fromCurrency") || "";
    const toCurrency = searchParams.get("toCurrency") || "";
    const current = searchParams.get("current"); // "true" = 현재 적용 환율만

    const where: Record<string, unknown> = {};

    if (fromCurrency) where.fromCurrency = fromCurrency;
    if (toCurrency) where.toCurrency = toCurrency;

    const cacheHeaders = { 'Cache-Control': 'private, max-age=60, stale-while-revalidate=120' };

    // 현재 적용 환율만 조회
    if (current === "true") {
      const cacheKey = `xrate:current:${fromCurrency || "CNY"}:${toCurrency || "KRW"}`;
      const cached = await cache.get(cacheKey);
      if (cached) {
        return NextResponse.json(cached, {
          headers: { "X-Cache": "HIT", ...cacheHeaders },
        });
      }

      where.effectiveDate = { lte: new Date() };

      const latestRate = await prisma.exchangeRate.findFirst({
        where,
        orderBy: { effectiveDate: "desc" },
      });

      const responseData = {
        success: true,
        data: latestRate
          ? {
              id: latestRate.id,
              fromCurrency: latestRate.fromCurrency,
              toCurrency: latestRate.toCurrency,
              rate: Number(latestRate.rate),
              effectiveDate: latestRate.effectiveDate.toISOString(),
              createdAt: latestRate.createdAt.toISOString(),
            }
          : null,
      };

      await cache.set(cacheKey, responseData, 3600);

      return NextResponse.json(responseData, {
        headers: { "X-Cache": "MISS", ...cacheHeaders },
      });
    }

    const cacheKey = `xrate:list:${page}:${limit}:${fromCurrency}:${toCurrency}`;
    const cached = await cache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: { "X-Cache": "HIT", ...cacheHeaders },
      });
    }

    const skip = (page - 1) * limit;

    const [rates, total] = await Promise.all([
      prisma.exchangeRate.findMany({
        where,
        orderBy: { effectiveDate: "desc" },
        skip,
        take: limit,
      }),
      prisma.exchangeRate.count({ where }),
    ]);

    const responseData = {
      success: true,
      data: rates.map((rate) => ({
        id: rate.id,
        fromCurrency: rate.fromCurrency,
        toCurrency: rate.toCurrency,
        rate: Number(rate.rate),
        effectiveDate: rate.effectiveDate.toISOString(),
        createdAt: rate.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };

    await cache.set(cacheKey, responseData, 3600);

    return NextResponse.json(responseData, {
      headers: { "X-Cache": "MISS", ...cacheHeaders },
    });
  } catch (error) {
    console.error("Exchange rates list error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/exchange-rates - 환율 등록
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;

    if (!hasPermission(userRole, PERMISSIONS.EXCHANGE_RATE_MANAGE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "환율 관리 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parseResult = exchangeRateSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: parseResult.error.issues[0]?.message || "입력값이 올바르지 않습니다." } },
        { status: 400 }
      );
    }
    const data = parseResult.data;

    const newRate = await prisma.exchangeRate.create({
      data: {
        fromCurrency: data.fromCurrency,
        toCurrency: data.toCurrency,
        rate: data.rate,
        effectiveDate: data.effectiveFrom ? new Date(data.effectiveFrom) : new Date(),
      },
    });

    await cache.delByPrefix("xrate:");

    return NextResponse.json({
      success: true,
      data: {
        id: newRate.id,
        fromCurrency: newRate.fromCurrency,
        toCurrency: newRate.toCurrency,
        rate: Number(newRate.rate),
        effectiveDate: newRate.effectiveDate.toISOString(),
        createdAt: newRate.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Exchange rate create error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
