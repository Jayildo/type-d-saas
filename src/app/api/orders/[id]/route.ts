import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

// GET /api/orders/[id] - 주문 상세
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { id } = await params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: {
          select: { name: true, email: true, phone: true },
        },
        items: true,
        warehouse: true,
        address: true,
        inspection: {
          include: {
            photos: true,
          },
        },
        payment: true,
        shipment: true,
        issues: true,
        statusHistory: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 권한 확인 (본인 주문 또는 관리자/창고직원)
    if (
      order.userId !== session.user.id &&
      session.user.role !== "ADMIN" &&
      session.user.role !== "WAREHOUSE"
    ) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "접근 권한이 없습니다." } },
        { status: 403 }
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
        items: order.items.map((item) => ({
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
        warehouse: {
          id: order.warehouse.id,
          code: order.warehouse.code,
          name: order.warehouse.name,
          city: order.warehouse.city,
        },
        address: order.address ? {
          id: order.address.id,
          recipientName: order.address.recipientName,
          phone: order.address.phone,
          postalCode: order.address.postalCode,
          address1: order.address.address1,
          address2: order.address.address2,
          customsCode: order.address.customsCode,
        } : null,
        inspection: order.inspection
          ? {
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
              photos: order.inspection.photos.map((p) => ({
                id: p.id,
                url: p.url,
                type: p.type,
              })),
            }
          : null,
        declaredValue: Number(order.declaredValue),
        shippingFee: order.shippingFee ? Number(order.shippingFee) : null,
        extraServiceFee: order.extraServiceFee ? Number(order.extraServiceFee) : null,
        totalAmount: order.totalAmount ? Number(order.totalAmount) : null,
        extraInspection: order.extraInspection,
        repackaging: order.repackaging,
        extraPhotos: order.extraPhotos,
        customerNote: order.customerNote,
        payment: order.payment
          ? {
              method: order.payment.method,
              status: order.payment.status,
              amount: Number(order.payment.amount),
              paidAt: order.payment.paidAt?.toISOString(),
            }
          : null,
        shipment: order.shipment
          ? {
              domesticCarrier: order.shipment.domesticCarrier,
              domesticTrackingNo: order.shipment.domesticTrackingNo,
              shippedAt: order.shipment.shippedAt?.toISOString(),
              deliveredAt: order.shipment.deliveredAt?.toISOString(),
            }
          : null,
        statusHistory: order.statusHistory.map((h) => ({
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          note: h.note,
          createdAt: h.createdAt.toISOString(),
        })),
        user: order.user
          ? {
              name: order.user.name,
              email: order.user.email,
              phone: order.user.phone,
            }
          : undefined,
        createdAt: order.createdAt.toISOString(),
        inboundAt: order.inboundAt?.toISOString(),
        inspectedAt: order.inspectedAt?.toISOString(),
        paidAt: order.paidAt?.toISOString(),
        shippedAt: order.shippedAt?.toISOString(),
        deliveredAt: order.deliveredAt?.toISOString(),
      },
    });
  } catch (error) {
    logger.error("Order GET error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
