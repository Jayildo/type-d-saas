import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createPurchaseOrderSchema } from "@/lib/validations";
import { generatePurchaseOrderNumber, safeParseInt } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import type { PurchaseStatus } from "@prisma/client";

// GET /api/purchase-orders - 구매대행 목록 조회
export async function GET(request: Request) {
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
    const status = searchParams.get("status") as PurchaseStatus | null;
    const search = searchParams.get("search");
    const userId = searchParams.get("userId"); // 관리자가 특정 유저 조회 시

    // 권한에 따른 조회 범위 설정
    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.PURCHASE_VIEW_ALL);

    const where: Record<string, unknown> = {};

    // 고객은 본인 주문만 조회
    if (!canViewAll) {
      where.userId = session.user.id;
    } else if (userId) {
      // 관리자가 특정 유저 주문 조회
      where.userId = userId;
    }

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { purchaseOrderNumber: { contains: search, mode: "insensitive" } },
        { items: { some: { productName: { contains: search, mode: "insensitive" } } } },
      ];
    }

    const [purchaseOrders, total] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          items: true,
          destinationWarehouse: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.purchaseOrder.count({ where }),
    ]);

    const formattedOrders = purchaseOrders.map((po) => ({
      id: po.id,
      purchaseOrderNumber: po.purchaseOrderNumber,
      status: po.status,
      itemSummary:
        po.items.length > 0
          ? po.items.length > 1
            ? `${po.items[0].productName} 외 ${po.items.length - 1}건`
            : po.items[0].productName
          : "-",
      itemCount: po.items.length,
      totalQuantity: po.items.reduce((sum, item) => sum + item.quantity, 0),
      totalProductCostCNY: po.totalProductCostCNY ? Number(po.totalProductCostCNY) : null,
      totalAmountKRW: po.totalAmountKRW ? Number(po.totalAmountKRW) : null,
      destinationWarehouse: po.destinationWarehouse,
      user: canViewAll ? po.user : undefined,
      createdAt: po.createdAt.toISOString(),
    }));

    return NextResponse.json({
      success: true,
      data: formattedOrders,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("PurchaseOrders GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/purchase-orders - 구매대행 신청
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
    if (!hasPermission(userRole, PERMISSIONS.PURCHASE_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = createPurchaseOrderSchema.safeParse(body);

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

    // 배송 포함 시 필수 필드 검증
    if (data.includeShipping && (!data.shippingMethod || !data.shippingAddressId)) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: "배송 포함 시 배송 방법과 배송지를 선택해주세요." },
        },
        { status: 400 }
      );
    }

    // 도착 창고 확인
    if (data.destinationWarehouseId) {
      const warehouse = await prisma.warehouse.findUnique({
        where: { id: data.destinationWarehouseId },
      });

      if (!warehouse) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "창고를 찾을 수 없습니다." } },
          { status: 400 }
        );
      }

      if (!warehouse.isActive) {
        return NextResponse.json(
          { success: false, error: { code: "INACTIVE_WAREHOUSE", message: "비활성화된 창고에는 요청할 수 없습니다." } },
          { status: 400 }
        );
      }
    }

    // 주문번호 생성
    const purchaseOrderNumber = generatePurchaseOrderNumber();

    // 구매대행 주문 생성
    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        purchaseOrderNumber,
        user: { connect: { id: session.user.id } },
        destinationWarehouse: data.destinationWarehouseId
          ? { connect: { id: data.destinationWarehouseId } }
          : undefined,
        customerNote: data.customerNote,
        includeShipping: data.includeShipping ?? false,
        shippingMethod: data.includeShipping ? data.shippingMethod : undefined,
        shippingAddress: data.includeShipping && data.shippingAddressId
          ? { connect: { id: data.shippingAddressId } }
          : undefined,
        items: {
          create: data.items.map((item) => ({
            productUrl: item.productUrl,
            productName: item.productName,
            productOptions: item.productOptions,
            category: item.category,
            quantity: item.quantity,
            note: item.note,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: purchaseOrder.id,
          purchaseOrderNumber: purchaseOrder.purchaseOrderNumber,
          status: purchaseOrder.status,
          itemCount: purchaseOrder.items.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("PurchaseOrders POST error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
