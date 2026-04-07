import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { UserRole } from "@/types";
import { logger } from "@/lib/logger";

// GET /api/warehouse/inspection/[id] - 검수 상세 정보
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, name: true, email: true, phone: true }
        },
        warehouse: true,
        items: true,
        inspection: {
          include: {
            photos: true,
          },
        },
        address: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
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
          customsCode: order.address.customsCode,
        } : null,
        items: order.items.map(item => ({
          id: item.id,
          productNameKo: item.productNameKo,
          productNameEn: item.productNameEn,
          category: item.category,
          hsCode: item.hsCode,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          normalQuantity: item.normalQuantity,
          defectQuantity: item.defectQuantity,
        })),
        extraInspection: order.extraInspection,
        repackaging: order.repackaging,
        extraPhotos: order.extraPhotos,
        customerNote: order.customerNote,
        internalNote: order.internalNote,
        declaredValue: Number(order.declaredValue),
        inspection: order.inspection ? {
          id: order.inspection.id,
          weight: Number(order.inspection.weight),
          width: Number(order.inspection.width),
          height: Number(order.inspection.height),
          depth: Number(order.inspection.depth),
          cbm: Number(order.inspection.cbm),
          volumeWeight: Number(order.inspection.volumeWeight),
          requestedQty: order.inspection.requestedQty,
          normalQty: order.inspection.normalQty,
          defectQty: order.inspection.defectQty,
          defectType: order.inspection.defectType,
          defectNote: order.inspection.defectNote,
          inspectorNote: order.inspection.inspectorNote,
          photos: order.inspection.photos.map(photo => ({
            id: photo.id,
            url: photo.url,
            type: photo.type,
          })),
          createdAt: order.inspection.createdAt.toISOString(),
        } : null,
        createdAt: order.createdAt.toISOString(),
        inboundAt: order.inboundAt?.toISOString() || null,
        inspectedAt: order.inspectedAt?.toISOString() || null,
      },
    });
  } catch (error) {
    logger.error("Warehouse Inspection Detail GET error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
