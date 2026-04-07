import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { productUpdateSchema } from "@/lib/validations";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/products/[id] - 상품 상세 조회
export async function GET(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        stocks: {
          include: {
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
              },
            },
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "상품을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 권한 확인: 자신의 상품이거나 관리자
    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.PRODUCT_VIEW_ALL);

    if (!canViewAll && product.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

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
        stocks: product.stocks.map((stock) => ({
          id: stock.id,
          warehouse: stock.warehouse,
          location: stock.location,
          availableQty: stock.availableQty,
          reservedQty: stock.reservedQty,
          totalQty: stock.totalQty,
          storageStatus: stock.storageStatus,
          storedAt: stock.storedAt.toISOString(),
        })),
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Product detail error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PATCH /api/products/[id] - 상품 수정
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "상품을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 권한 확인: 자신의 상품이거나 관리자
    const userRole = session.user.role;
    const canEditAll = hasPermission(userRole, PERMISSIONS.PRODUCT_EDIT_ALL);

    if (!canEditAll && product.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = productUpdateSchema.safeParse(body);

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

    // SKU 변경 시 중복 확인
    if (data.sku && data.sku !== product.sku) {
      const existingSku = await prisma.product.findUnique({
        where: { sku: data.sku },
      });

      if (existingSku) {
        return NextResponse.json(
          { success: false, error: { code: "DUPLICATE_SKU", message: "이미 존재하는 SKU입니다." } },
          { status: 400 }
        );
      }
    }

    // 바코드 변경 시 중복 확인
    if (data.barcode && data.barcode !== product.barcode) {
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

    // 업데이트할 데이터 구성
    const updateData: Record<string, unknown> = {};
    if (data.sku !== undefined) updateData.sku = data.sku;
    if (data.barcode !== undefined) updateData.barcode = data.barcode || null;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.nameEn !== undefined) updateData.nameEn = data.nameEn || null;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.hsCode !== undefined) updateData.hsCode = data.hsCode || null;
    if (data.options !== undefined) updateData.options = data.options || null;
    if (data.images !== undefined) updateData.images = data.images || [];
    if (data.weight !== undefined) updateData.weight = data.weight || null;
    if (data.width !== undefined) updateData.width = data.width || null;
    if (data.height !== undefined) updateData.height = data.height || null;
    if (data.depth !== undefined) updateData.depth = data.depth || null;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    // 관리자만 회사 소유 상품 설정 가능
    if (canEditAll && data.isCompanyOwned !== undefined) {
      updateData.isCompanyOwned = data.isCompanyOwned;
      if (data.isCompanyOwned) {
        updateData.userId = null;
      }
    }

    // 노데이터 상품 해제 (관리자)
    if (canEditAll && data.isNoData !== undefined) {
      updateData.isNoData = data.isNoData;
    }

    const updated = await prisma.product.update({
      where: { id },
      data: updateData,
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
        id: updated.id,
        sku: updated.sku,
        barcode: updated.barcode,
        name: updated.name,
        nameEn: updated.nameEn,
        category: updated.category,
        hsCode: updated.hsCode,
        options: updated.options,
        images: updated.images,
        weight: updated.weight ? Number(updated.weight) : null,
        width: updated.width ? Number(updated.width) : null,
        height: updated.height ? Number(updated.height) : null,
        depth: updated.depth ? Number(updated.depth) : null,
        isCompanyOwned: updated.isCompanyOwned,
        isNoData: updated.isNoData,
        isActive: updated.isActive,
        user: updated.user,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Product update error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// DELETE /api/products/[id] - 상품 삭제 (비활성화)
export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            stocks: {
              where: {
                totalQty: { gt: 0 },
              },
            },
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "상품을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 권한 확인: 자신의 상품이거나 관리자
    const userRole = session.user.role;
    const canDeleteAll = hasPermission(userRole, PERMISSIONS.PRODUCT_DELETE);

    if (!canDeleteAll && product.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    // 재고가 있으면 삭제 불가
    if (product._count.stocks > 0) {
      return NextResponse.json(
        { success: false, error: { code: "HAS_STOCK", message: "재고가 있는 상품은 삭제할 수 없습니다." } },
        { status: 400 }
      );
    }

    // 실제 삭제 대신 비활성화
    await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({
      success: true,
      data: { id },
    });
  } catch (error) {
    console.error("Product delete error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
