import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { pricingTierSchema } from "@/lib/validations";

// GET /api/pricing-tiers - 요금제 목록 조회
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
    const activeOnly = searchParams.get("activeOnly") !== "false";

    const cacheKey = `ptier:list:${activeOnly}`;
    const cacheHeaders = { 'Cache-Control': 'private, max-age=60, stale-while-revalidate=120' };

    const cached = await cache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: { "X-Cache": "HIT", ...cacheHeaders },
      });
    }

    const where: Record<string, unknown> = {};
    if (activeOnly) where.isActive = true;

    const tiers = await prisma.pricingTier.findMany({
      where,
      orderBy: { name: "asc" },
      include: {
        _count: { select: { users: true } },
      },
    });

    const responseData = {
      success: true,
      data: tiers.map((tier) => ({
        id: tier.id,
        name: tier.name,
        description: tier.description,
        purchaseFeeRate: Number(tier.purchaseFeeRate),
        storageDiscount: Number(tier.storageDiscount),
        shippingDiscount: Number(tier.shippingDiscount),
        paymentTermDays: tier.paymentTermDays,
        creditLimit: tier.creditLimit ? Number(tier.creditLimit) : null,
        isActive: tier.isActive,
        userCount: tier._count.users,
        createdAt: tier.createdAt.toISOString(),
        updatedAt: tier.updatedAt.toISOString(),
      })),
    };

    await cache.set(cacheKey, responseData, 3600);

    return NextResponse.json(responseData, {
      headers: { "X-Cache": "MISS", ...cacheHeaders },
    });
  } catch (error) {
    console.error("Pricing tiers list error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/pricing-tiers - 요금제 등록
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

    if (!hasPermission(userRole, PERMISSIONS.PRICING_TIER_MANAGE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "요금제 관리 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parseResult = pricingTierSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: parseResult.error.issues[0]?.message || "입력값이 올바르지 않습니다." } },
        { status: 400 }
      );
    }
    const data = parseResult.data;

    const tier = await prisma.pricingTier.create({
      data: {
        name: data.name,
        description: data.description || null,
        purchaseFeeRate: data.customRates?.purchaseFeePercent ?? 0,
        storageDiscount: data.discountPercent ?? 0,
        shippingDiscount: data.customRates?.airPerKg ?? 0,
        paymentTermDays: data.freeStorageDays ?? 0,
        creditLimit: null,
        isActive: data.isActive,
      },
    });

    await cache.delByPrefix("ptier:");

    return NextResponse.json({
      success: true,
      data: {
        id: tier.id,
        name: tier.name,
        description: tier.description,
        purchaseFeeRate: Number(tier.purchaseFeeRate),
        storageDiscount: Number(tier.storageDiscount),
        shippingDiscount: Number(tier.shippingDiscount),
        paymentTermDays: tier.paymentTermDays,
        creditLimit: tier.creditLimit ? Number(tier.creditLimit) : null,
        isActive: tier.isActive,
        createdAt: tier.createdAt.toISOString(),
        updatedAt: tier.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Pricing tier create error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
