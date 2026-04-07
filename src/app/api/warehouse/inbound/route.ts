import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { UserRole } from "@/types";
import { safeParseInt } from "@/lib/utils";
import { logger } from "@/lib/logger";

// GET /api/warehouse/inbound - 입고 대기 패키지 목록
export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role as UserRole;
    if (!hasPermission(userRole, PERMISSIONS.INBOUND_VIEW)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "입고 조회 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = safeParseInt(searchParams.get("page"), 1);
    const limit = safeParseInt(searchParams.get("limit"), 20, 100);
    const status = searchParams.get("status"); // REGISTERED, INBOUND_WAITING
    const search = searchParams.get("search");

    // 입고 대기 상태의 주문들
    const where: Record<string, unknown> = {
      status: {
        in: status
          ? [status]
          : ["REGISTERED", "INBOUND_WAITING"]
      }
    };

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { trackingNumber: { contains: search, mode: "insensitive" } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          user: {
            select: { id: true, name: true, email: true }
          },
          warehouse: true,
          items: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    // 구매대행 CN_SHIPPING + ARRIVED_WAREHOUSE 건도 포함
    const purchaseStatusFilter = status
      ? [status].filter((s) => ["CN_SHIPPING", "ARRIVED_WAREHOUSE"].includes(s))
      : ["CN_SHIPPING", "ARRIVED_WAREHOUSE"];

    const purchaseOrders = purchaseStatusFilter.length === 0 ? [] : await prisma.purchaseOrder.findMany({
      where: { status: { in: purchaseStatusFilter as ("CN_SHIPPING" | "ARRIVED_WAREHOUSE")[] } },
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: true,
        destinationWarehouse: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const formattedPurchaseOrders = purchaseOrders.map((po) => ({
      id: po.id,
      orderNumber: po.purchaseOrderNumber,
      trackingNumber: po.cnTrackingNumber || "-",
      status: po.status,
      shippingMethod: null,
      customer: {
        id: po.user.id,
        name: po.user.name,
        email: po.user.email,
      },
      warehouse: po.destinationWarehouse ? {
        id: po.destinationWarehouse.id,
        code: po.destinationWarehouse.code,
        name: po.destinationWarehouse.name,
      } : { id: "", code: "-", name: "-" },
      itemCount: po.items.length,
      itemSummary: po.items.length > 0
        ? po.items.length > 1
          ? `${po.items[0].productName} 외 ${po.items.length - 1}건`
          : po.items[0].productName
        : "-",
      declaredValue: 0,
      createdAt: po.createdAt.toISOString(),
      inboundAt: null,
      type: "purchase" as const,
    }));

    const formattedOrders = orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      trackingNumber: order.trackingNumber,
      status: order.status,
      shippingMethod: order.shippingMethod,
      customer: {
        id: order.user.id,
        name: order.user.name,
        email: order.user.email,
      },
      warehouse: {
        code: order.warehouse.code,
        name: order.warehouse.name,
      },
      itemCount: order.items.length,
      itemSummary: order.items.length > 0
        ? order.items.length > 1
          ? `${order.items[0].productNameKo} 외 ${order.items.length - 1}건`
          : order.items[0].productNameKo
        : "-",
      declaredValue: Number(order.declaredValue),
      createdAt: order.createdAt.toISOString(),
      inboundAt: order.inboundAt?.toISOString() || null,
      type: "delivery" as const,
    }));

    const allOrders = [...formattedOrders, ...formattedPurchaseOrders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return NextResponse.json({
      success: true,
      data: allOrders,
      meta: {
        page,
        limit,
        total: total + purchaseOrders.length,
        totalPages: Math.ceil((total + purchaseOrders.length) / limit),
      },
    });
  } catch (error) {
    logger.error("Warehouse Inbound GET error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/warehouse/inbound - 트래킹번호로 패키지 검색/등록
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role as UserRole;
    if (!hasPermission(userRole, PERMISSIONS.INBOUND_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "입고 등록 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { trackingNumber } = body;

    if (!trackingNumber || typeof trackingNumber !== "string") {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "트래킹번호를 입력해주세요." } },
        { status: 400 }
      );
    }

    // 트래킹번호로 주문 검색
    const order = await prisma.order.findUnique({
      where: { trackingNumber: trackingNumber.trim() },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        },
        warehouse: true,
        items: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "해당 트래킹번호로 등록된 주문이 없습니다." } },
        { status: 404 }
      );
    }

    // 이미 입고된 주문인지 확인
    if (order.status !== "REGISTERED" && order.status !== "INBOUND_WAITING") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_STATUS",
            message: `이미 처리된 주문입니다. (현재 상태: ${order.status})`
          }
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: order.id,
        orderNumber: order.orderNumber,
        trackingNumber: order.trackingNumber,
        status: order.status,
        shippingMethod: order.shippingMethod,
        customer: {
          id: order.user.id,
          name: order.user.name,
          email: order.user.email,
        },
        warehouse: {
          code: order.warehouse.code,
          name: order.warehouse.name,
        },
        items: order.items.map(item => ({
          id: item.id,
          productNameKo: item.productNameKo,
          productNameEn: item.productNameEn,
          category: item.category,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
        })),
        declaredValue: Number(order.declaredValue),
        extraInspection: order.extraInspection,
        repackaging: order.repackaging,
        extraPhotos: order.extraPhotos,
        customerNote: order.customerNote,
        createdAt: order.createdAt.toISOString(),
      },
    });
  } catch (error) {
    logger.error("Warehouse Inbound POST error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
