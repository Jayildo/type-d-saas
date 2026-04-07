import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/dashboard/recent-orders - 최근 주문 목록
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
    const limit = parseInt(searchParams.get("limit") || "5");

    const [orders, purchaseOrders] = await Promise.all([
      prisma.order.findMany({
        where: { userId: session.user.id },
        select: {
          id: true,
          orderNumber: true,
          trackingNumber: true,
          status: true,
          shippingMethod: true,
          totalAmount: true,
          createdAt: true,
          shippedAt: true,
          warehouse: {
            select: { code: true, name: true },
          },
          items: {
            select: { productNameKo: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.purchaseOrder.findMany({
        where: { userId: session.user.id },
        select: {
          id: true,
          purchaseOrderNumber: true,
          cnTrackingNumber: true,
          status: true,
          totalAmountKRW: true,
          createdAt: true,
          cnShippedAt: true,
          destinationWarehouse: {
            select: { code: true, name: true },
          },
          items: {
            select: { productName: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
    ]);

    const formattedOrders = orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      trackingNumber: order.trackingNumber,
      status: order.status,
      shippingMethod: order.shippingMethod,
      warehouse: {
        code: order.warehouse.code,
        name: order.warehouse.name,
      },
      itemSummary: order.items.length > 0
        ? order.items.length > 1
          ? `${order.items[0].productNameKo} 외 ${order.items.length - 1}건`
          : order.items[0].productNameKo
        : "-",
      totalAmount: order.totalAmount ? Number(order.totalAmount) : null,
      createdAt: order.createdAt.toISOString(),
      shippedAt: order.shippedAt?.toISOString() || null,
      type: "delivery" as const,
    }));

    const formattedPurchaseOrders = purchaseOrders.map((po) => ({
      id: po.id,
      orderNumber: po.purchaseOrderNumber,
      trackingNumber: po.cnTrackingNumber || "",
      status: po.status,
      shippingMethod: null,
      warehouse: po.destinationWarehouse ? {
        code: po.destinationWarehouse.code,
        name: po.destinationWarehouse.name,
      } : { code: "-", name: "-" },
      itemSummary: po.items.length > 0
        ? po.items.length > 1
          ? `${po.items[0].productName} 외 ${po.items.length - 1}건`
          : po.items[0].productName
        : "-",
      totalAmount: po.totalAmountKRW ? Number(po.totalAmountKRW) : null,
      createdAt: po.createdAt.toISOString(),
      shippedAt: po.cnShippedAt?.toISOString() || null,
      type: "purchase" as const,
    }));

    const allOrders = [...formattedOrders, ...formattedPurchaseOrders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);

    return NextResponse.json({
      success: true,
      data: allOrders,
    }, {
      headers: { 'Cache-Control': 'private, max-age=30, stale-while-revalidate=60' },
    });
  } catch (error) {
    console.error("Dashboard Recent Orders GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
