import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { UserRole } from "@/types";
import { safeParseInt } from "@/lib/utils";

// GET /api/warehouse/inspection - 검수 대기 주문 목록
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
    if (!hasPermission(userRole, PERMISSIONS.INSPECTION_VIEW)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "검수 조회 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = safeParseInt(searchParams.get("page"), 1);
    const limit = safeParseInt(searchParams.get("limit"), 20, 100);
    const status = searchParams.get("status"); // INSPECTING, INSPECTED, PARTIAL_ISSUE
    const search = searchParams.get("search");

    // 검수 관련 상태의 주문들
    const where: Record<string, unknown> = {
      status: {
        in: status
          ? [status]
          : ["INSPECTING", "INSPECTED", "PARTIAL_ISSUE"]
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
          inspection: true,
        },
        orderBy: { createdAt: "desc" },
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
        normalQuantity: item.normalQuantity,
        defectQuantity: item.defectQuantity,
      })),
      extraInspection: order.extraInspection,
      repackaging: order.repackaging,
      extraPhotos: order.extraPhotos,
      customerNote: order.customerNote,
      declaredValue: Number(order.declaredValue),
      inspection: order.inspection ? {
        id: order.inspection.id,
        weight: Number(order.inspection.weight),
        width: Number(order.inspection.width),
        height: Number(order.inspection.height),
        depth: Number(order.inspection.depth),
        cbm: Number(order.inspection.cbm),
        volumeWeight: Number(order.inspection.volumeWeight),
        normalQty: order.inspection.normalQty,
        defectQty: order.inspection.defectQty,
        defectType: order.inspection.defectType,
        defectNote: order.inspection.defectNote,
        inspectorNote: order.inspection.inspectorNote,
      } : null,
      createdAt: order.createdAt.toISOString(),
      inboundAt: order.inboundAt?.toISOString() || null,
      inspectedAt: order.inspectedAt?.toISOString() || null,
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
    console.error("Warehouse Inspection GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
