import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { productSchema } from "@/lib/validations";
import { safeParseInt } from "@/lib/utils";

// GET /api/products - 상품 목록 조회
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
    const limit = safeParseInt(searchParams.get("limit"), 20, 100);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category") || "";
    const isActive = searchParams.get("isActive");
    const isNoData = searchParams.get("isNoData");
    const isCompanyOwned = searchParams.get("isCompanyOwned");

    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.PRODUCT_VIEW_ALL);

    // 필터 조건 구성
    const where: Record<string, unknown> = {};

    // 관리자/창고직원이 아니면 자신의 상품만 조회
    if (!canViewAll) {
      where.userId = session.user.id;
    } else {
      // 관리자가 특정 유저 상품만 보고 싶을 때
      const userId = searchParams.get("userId");
      if (userId) {
        where.userId = userId;
      }
    }

    // 검색어 (이름, SKU, 바코드)
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { sku: { contains: search, mode: "insensitive" } },
        { barcode: { contains: search, mode: "insensitive" } },
      ];
    }

    // 카테고리 필터
    if (category) {
      where.category = category;
    }

    // 활성 상태 필터
    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true";
    }

    // 노데이터 필터
    if (isNoData !== null && isNoData !== undefined && isNoData !== "") {
      where.isNoData = isNoData === "true";
    }

    // 회사 소유 상품 필터
    if (isCompanyOwned !== null && isCompanyOwned !== undefined && isCompanyOwned !== "") {
      where.isCompanyOwned = isCompanyOwned === "true";
    }

    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          _count: {
            select: {
              stocks: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: products.map((product) => ({
        id: product.id,
        sku: product.sku,
        barcode: product.barcode,
        name: product.name,
        nameEn: product.nameEn,
        category: product.category,
        hsCode: product.hsCode,
        options: product.options,
        images: product.images,
        weight: product.weight ? Number(product.weight) : null,
        width: product.width ? Number(product.width) : null,
        height: product.height ? Number(product.height) : null,
        depth: product.depth ? Number(product.depth) : null,
        isCompanyOwned: product.isCompanyOwned,
        isNoData: product.isNoData,
        isActive: product.isActive,
        user: product.user,
        stockCount: product._count.stocks,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }, {
      headers: { 'Cache-Control': 'private, max-age=60, stale-while-revalidate=120' },
    });
  } catch (error) {
    console.error("Products list error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/products - 상품 등록
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    if (!hasPermission(userRole, PERMISSIONS.PRODUCT_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = productSchema.safeParse(body);

    if (!validatedData.success) {
      const firstError = validatedData.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: firstError?.message || "유효성 검사 오류" },
        },
        { status: 400 }
      );
    }

    const data = validatedData.data;

    // SKU 중복 확인
    const existingSku = await prisma.product.findUnique({
      where: { sku: data.sku },
    });

    if (existingSku) {
      return NextResponse.json(
        { success: false, error: { code: "DUPLICATE_SKU", message: "이미 존재하는 SKU입니다." } },
        { status: 400 }
      );
    }

    // 바코드 중복 확인 (있는 경우)
    if (data.barcode) {
      const existingBarcode = await prisma.product.findFirst({
        where: { barcode: data.barcode },
      });

      if (existingBarcode) {
        return NextResponse.json(
          { success: false, error: { code: "DUPLICATE_BARCODE", message: "이미 존재하는 바코드입니다." } },
          { status: 400 }
        );
      }
    }

    // 관리자가 회사 상품 등록하는 경우 userId를 null로
    const canCreateCompanyProduct = hasPermission(userRole, PERMISSIONS.PRODUCT_VIEW_ALL);
    const userId = canCreateCompanyProduct && data.isCompanyOwned ? null : session.user.id;

    const product = await prisma.product.create({
      data: {
        userId,
        sku: data.sku,
        barcode: data.barcode || null,
        name: data.name,
        nameEn: data.nameEn || null,
        category: data.category,
        hsCode: data.hsCode || null,
        options: data.options || undefined,
        images: data.images || [],
        weight: data.weight || null,
        width: data.width || null,
        height: data.height || null,
        depth: data.depth || null,
        isCompanyOwned: canCreateCompanyProduct ? (data.isCompanyOwned || false) : false,
        isNoData: false,
        isActive: true,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        id: product.id,
        sku: product.sku,
        barcode: product.barcode,
        name: product.name,
        nameEn: product.nameEn,
        category: product.category,
        hsCode: product.hsCode,
        options: product.options,
        images: product.images,
        weight: product.weight ? Number(product.weight) : null,
        width: product.width ? Number(product.width) : null,
        height: product.height ? Number(product.height) : null,
        depth: product.depth ? Number(product.depth) : null,
        isCompanyOwned: product.isCompanyOwned,
        isNoData: product.isNoData,
        isActive: product.isActive,
        user: product.user,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Product create error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
