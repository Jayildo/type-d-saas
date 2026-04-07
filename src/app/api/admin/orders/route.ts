import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

interface UnifiedOrder {
  id: string;
  orderNumber: string;
  type: "SHIPPING" | "PURCHASE";
  status: string;
  customerName: string;
  customerEmail: string;
  trackingNumber: string;
  shippingMethod: string | null;
  itemCount: number;
  weight: number;
  totalAmount: number;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
}

// GET /api/admin/orders - List all orders (admin)
export async function GET(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (!hasPermission(session.user.role, PERMISSIONS.ORDER_VIEW_ALL)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "주문 조회 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1") || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "10") || 10));
    const status = searchParams.get("status");
    const shippingMethod = searchParams.get("shippingMethod");
    const search = searchParams.get("search");
    const type = searchParams.get("type") || "shipping"; // shipping | purchase | all

    // --- SHIPPING ORDERS ---
    if (type === "shipping" || type === "all") {
      // (shipping query stays the same as before when type=shipping)
    }

    if (type === "purchase") {
      // Purchase orders only
      const purchaseWhere: Record<string, unknown> = {};
      if (status) purchaseWhere.status = status;
      if (search) {
        purchaseWhere.OR = [
          { purchaseOrderNumber: { contains: search, mode: "insensitive" } },
          { user: { name: { contains: search, mode: "insensitive" } } },
        ];
      }

      const [purchaseOrders, purchaseTotal] = await Promise.all([
        prisma.purchaseOrder.findMany({
          where: purchaseWhere,
          include: {
            user: { select: { name: true, email: true } },
            items: true,
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.purchaseOrder.count({ where: purchaseWhere }),
      ]);

      const formatted: UnifiedOrder[] = purchaseOrders.map((po) => ({
        id: po.id,
        orderNumber: po.purchaseOrderNumber,
        type: "PURCHASE" as const,
        status: po.status,
        customerName: po.user.name,
        customerEmail: po.user.email,
        trackingNumber: po.cnTrackingNumber || "-",
        shippingMethod: null,
        itemCount: po.items.length,
        weight: 0,
        totalAmount: po.totalAmountKRW ? Number(po.totalAmountKRW) : 0,
        createdAt: po.createdAt.toISOString(),
        paidAt: po.paidAt ? po.paidAt.toISOString() : null,
        shippedAt: po.cnShippedAt ? po.cnShippedAt.toISOString() : null,
      }));

      return NextResponse.json({
        success: true,
        data: formatted,
        pagination: { page, limit, total: purchaseTotal, totalPages: Math.ceil(purchaseTotal / limit) },
      });
    }

    if (type === "all") {
      // Merge both shipping and purchase orders with DB-level pagination
      // Strategy: fetch (page * limit) rows from each table, merge-sort, then slice the target page.
      // This avoids loading the entire dataset into memory while keeping cross-table sort accuracy.
      const shippingWhere: Record<string, unknown> = {};
      const purchaseWhere: Record<string, unknown> = {};

      if (search) {
        shippingWhere.OR = [
          { orderNumber: { contains: search, mode: "insensitive" } },
          { trackingNumber: { contains: search, mode: "insensitive" } },
          { user: { name: { contains: search, mode: "insensitive" } } },
        ];
        purchaseWhere.OR = [
          { purchaseOrderNumber: { contains: search, mode: "insensitive" } },
          { user: { name: { contains: search, mode: "insensitive" } } },
        ];
      }

      // Fetch only up to (page * limit) rows per table — avoids full table scans
      const MAX_FETCH = 500;
      const fetchLimit = Math.min(page * limit, MAX_FETCH);

      const [shippingOrders, purchaseOrders, shippingTotal, purchaseTotal] = await Promise.all([
        prisma.order.findMany({
          where: shippingWhere,
          include: {
            user: { select: { name: true, email: true } },
            items: true,
            inspection: { select: { weight: true } },
          },
          orderBy: { createdAt: "desc" },
          take: fetchLimit,
        }),
        prisma.purchaseOrder.findMany({
          where: purchaseWhere,
          include: {
            user: { select: { name: true, email: true } },
            items: true,
          },
          orderBy: { createdAt: "desc" },
          take: fetchLimit,
        }),
        prisma.order.count({ where: shippingWhere }),
        prisma.purchaseOrder.count({ where: purchaseWhere }),
      ]);

      const shippingFormatted: UnifiedOrder[] = shippingOrders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        type: "SHIPPING" as const,
        status: order.status,
        customerName: order.user.name,
        customerEmail: order.user.email,
        trackingNumber: order.trackingNumber,
        shippingMethod: order.shippingMethod,
        itemCount: order.items.length,
        weight: order.inspection?.weight ? Number(order.inspection.weight) : 0,
        totalAmount: order.totalAmount ? Number(order.totalAmount) : 0,
        createdAt: order.createdAt.toISOString(),
        paidAt: order.paidAt ? order.paidAt.toISOString() : null,
        shippedAt: order.shippedAt ? order.shippedAt.toISOString() : null,
      }));

      const purchaseFormatted: UnifiedOrder[] = purchaseOrders.map((po) => ({
        id: po.id,
        orderNumber: po.purchaseOrderNumber,
        type: "PURCHASE" as const,
        status: po.status,
        customerName: po.user.name,
        customerEmail: po.user.email,
        trackingNumber: po.cnTrackingNumber || "-",
        shippingMethod: null,
        itemCount: po.items.length,
        weight: 0,
        totalAmount: po.totalAmountKRW ? Number(po.totalAmountKRW) : 0,
        createdAt: po.createdAt.toISOString(),
        paidAt: po.paidAt ? po.paidAt.toISOString() : null,
        shippedAt: po.cnShippedAt ? po.cnShippedAt.toISOString() : null,
      }));

      const merged = [...shippingFormatted, ...purchaseFormatted]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      const totalAll = shippingTotal + purchaseTotal;
      const paginatedData = merged.slice((page - 1) * limit, page * limit);

      return NextResponse.json({
        success: true,
        data: paginatedData,
        pagination: { page, limit, total: totalAll, totalPages: Math.ceil(totalAll / limit) },
      });
    }

    // Default: shipping only (type === "shipping")
    const where: Record<string, unknown> = {};

    if (status) {
      where.status = status;
    }

    if (shippingMethod) {
      where.shippingMethod = shippingMethod;
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { trackingNumber: { contains: search, mode: "insensitive" } },
        { user: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          user: { select: { name: true, email: true } },
          items: true,
          inspection: { select: { weight: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    const formattedOrders: UnifiedOrder[] = orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      type: "SHIPPING" as const,
      status: order.status,
      customerName: order.user.name,
      customerEmail: order.user.email,
      trackingNumber: order.trackingNumber,
      shippingMethod: order.shippingMethod,
      itemCount: order.items.length,
      weight: order.inspection?.weight ? Number(order.inspection.weight) : 0,
      totalAmount: order.totalAmount ? Number(order.totalAmount) : 0,
      createdAt: order.createdAt.toISOString(),
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
      shippedAt: order.shippedAt ? order.shippedAt.toISOString() : null,
    }));

    return NextResponse.json({
      success: true,
      data: formattedOrders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Admin Orders GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
