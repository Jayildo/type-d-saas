import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { UserRole } from "@/types";
import { safeParseInt } from "@/lib/utils";

// GET /api/warehouse/packing - 포장 대기 주문 목록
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
    if (!hasPermission(userRole, PERMISSIONS.PACKING_VIEW)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "포장 조회 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = safeParseInt(searchParams.get("page"), 1);
    const limit = safeParseInt(searchParams.get("limit"), 20, 100);
    const status = searchParams.get("status"); // PAYMENT_COMPLETED, PACKING, SHIPPED
    const search = searchParams.get("search");

    // 포장 가능한 상태의 주문들 (결제 완료, 포장 중, 출고 완료)
    const where: Record<string, unknown> = {
      status: {
        in: status
          ? [status]
          : ["PAYMENT_COMPLETED", "PACKING", "SHIPPED"]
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
        select: {
          id: true,
          orderNumber: true,
          trackingNumber: true,
          status: true,
          shippingMethod: true,
          totalAmount: true,
          paidAt: true,
          shippedAt: true,
          user: {
            select: { id: true, name: true, email: true, phone: true },
          },
          warehouse: {
            select: { code: true, name: true },
          },
          items: {
            select: { id: true, productNameKo: true, quantity: true, normalQuantity: true },
          },
          inspection: {
            select: { weight: true, cbm: true, volumeWeight: true },
          },
          address: {
            select: { recipientName: true, phone: true, postalCode: true, address1: true, address2: true },
          },
          shipment: {
            select: { domesticCarrier: true, domesticTrackingNo: true, shippedAt: true },
          },
        },
        orderBy: { paidAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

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
        phone: order.user.phone,
      },
      warehouse: {
        code: order.warehouse.code,
        name: order.warehouse.name,
      },
      address: order.address ? {
        recipientName: order.address.recipientName,
        phone: order.address.phone,
        postalCode: order.address.postalCode,
        address1: order.address.address1,
        address2: order.address.address2,
      } : null,
      items: order.items.map(item => ({
        id: item.id,
        productNameKo: item.productNameKo,
        quantity: item.quantity,
        normalQuantity: item.normalQuantity,
      })),
      inspection: order.inspection ? {
        weight: Number(order.inspection.weight),
        cbm: Number(order.inspection.cbm),
        volumeWeight: Number(order.inspection.volumeWeight),
      } : null,
      shipment: order.shipment ? {
        domesticCarrier: order.shipment.domesticCarrier,
        domesticTrackingNo: order.shipment.domesticTrackingNo,
        shippedAt: order.shipment.shippedAt?.toISOString(),
      } : null,
      totalAmount: order.totalAmount ? Number(order.totalAmount) : null,
      paidAt: order.paidAt?.toISOString() || null,
      shippedAt: order.shippedAt?.toISOString() || null,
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
    console.error("Warehouse Packing GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
