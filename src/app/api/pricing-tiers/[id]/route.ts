import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/pricing-tiers/[id] - 요금제 상세
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { id } = await params;

    const tier = await prisma.pricingTier.findUnique({
      where: { id },
      include: {
        users: {
          select: { id: true, name: true, email: true },
          take: 20,
        },
        _count: { select: { users: true } },
      },
    });

    if (!tier) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "요금제를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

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
        users: tier.users,
        userCount: tier._count.users,
        createdAt: tier.createdAt.toISOString(),
        updatedAt: tier.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Pricing tier detail error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PATCH /api/pricing-tiers/[id] - 요금제 수정
export async function PATCH(request: NextRequest, { params }: RouteParams) {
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

    const { id } = await params;
    const body = await request.json();

    const existing = await prisma.pricingTier.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "요금제를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    const updateData: Record<string, unknown> = {};
    const allowedFields = [
      "name", "description", "purchaseFeeRate", "storageDiscount",
      "shippingDiscount", "paymentTermDays", "creditLimit", "isActive",
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    const tier = await prisma.pricingTier.update({
      where: { id },
      data: updateData,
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
    console.error("Pricing tier update error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// DELETE /api/pricing-tiers/[id] - 요금제 삭제 (비활성화)
export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

    const { id } = await params;

    const existing = await prisma.pricingTier.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "요금제를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    await prisma.pricingTier.update({
      where: { id },
      data: { isActive: false },
    });

    await cache.delByPrefix("ptier:");

    return NextResponse.json({
      success: true,
      data: { message: "요금제가 비활성화되었습니다." },
    });
  } catch (error) {
    console.error("Pricing tier delete error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
