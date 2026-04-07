import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import type { OrderStatus } from "@prisma/client";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

// GET /api/admin/orders/[id] - Admin order detail
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        items: true,
        inspection: { include: { photos: true } },
        address: true,
        payment: true,
        shipment: true,
        statusHistory: { orderBy: { createdAt: "desc" } },
        warehouse: { select: { name: true, city: true, location: true } },
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    const formatted = {
      id: order.id,
      orderNumber: order.orderNumber,
      trackingNumber: order.trackingNumber,
      status: order.status,
      shippingMethod: order.shippingMethod,
      declaredValue: Number(order.declaredValue),
      shippingFee: order.shippingFee ? Number(order.shippingFee) : null,
      extraServiceFee: order.extraServiceFee ? Number(order.extraServiceFee) : null,
      totalAmount: order.totalAmount ? Number(order.totalAmount) : null,
      extraInspection: order.extraInspection,
      repackaging: order.repackaging,
      extraPhotos: order.extraPhotos,
      customerNote: order.customerNote,
      internalNote: order.internalNote,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
      inboundAt: order.inboundAt?.toISOString() ?? null,
      inspectedAt: order.inspectedAt?.toISOString() ?? null,
      paidAt: order.paidAt?.toISOString() ?? null,
      shippedAt: order.shippedAt?.toISOString() ?? null,
      deliveredAt: order.deliveredAt?.toISOString() ?? null,
      user: order.user,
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
      inspection: order.inspection
        ? {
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
            inspectorId: order.inspection.inspectorId,
            inspectorNote: order.inspection.inspectorNote,
            photos: order.inspection.photos,
            createdAt: order.inspection.createdAt.toISOString(),
          }
        : null,
      address: order.address,
      payment: order.payment
        ? {
            id: order.payment.id,
            method: order.payment.method,
            status: order.payment.status,
            amount: Number(order.payment.amount),
            paidAt: order.payment.paidAt?.toISOString() ?? null,
          }
        : null,
      shipment: order.shipment
        ? {
            id: order.shipment.id,
            intlCarrier: order.shipment.intlCarrier,
            intlTrackingNumber: order.shipment.intlTrackingNumber,
            domesticCarrier: order.shipment.domesticCarrier,
            domesticTrackingNo: order.shipment.domesticTrackingNo,
            packingPhotos: order.shipment.packingPhotos,
            shippedAt: order.shipment.shippedAt?.toISOString() ?? null,
            deliveredAt: order.shipment.deliveredAt?.toISOString() ?? null,
          }
        : null,
      statusHistory: order.statusHistory.map((h) => ({
        id: h.id,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        changedBy: h.changedBy,
        note: h.note,
        createdAt: h.createdAt.toISOString(),
      })),
      warehouse: order.warehouse,
    };

    return NextResponse.json({ success: true, data: formatted });
  } catch (error) {
    logger.error("Admin Order Detail GET error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PATCH /api/admin/orders/[id] - Update order status
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (!hasPermission(session.user.role, PERMISSIONS.ORDER_EDIT)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "주문 수정 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { status, note, revert, reason } = body;

    const order = await prisma.order.findUnique({ where: { id } });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    const ORDER_STATUS_LABELS_KR: Record<string, string> = {
      REGISTERED: "신청 완료",
      INBOUND_WAITING: "입고 대기",
      INSPECTING: "검수 중",
      INSPECTED: "검수 완료",
      PARTIAL_ISSUE: "부분 이슈",
      ISSUE_HOLD: "이슈 보류",
      PAYMENT_PENDING: "결제 대기",
      PAYMENT_COMPLETED: "결제 완료",
      PACKING: "포장 중",
      SHIPPED: "배송 중",
      DELIVERED: "배송 완료",
      CANCELLED: "취소됨",
      REFUNDED: "환불됨",
    };

    // === REVERT MODE ===
    if (revert === true) {
      const REVERT_MAP: Record<string, string> = {
        INBOUND_WAITING: "REGISTERED",
        INSPECTING: "INBOUND_WAITING",
        INSPECTED: "INSPECTING",
        PAYMENT_PENDING: "INSPECTED",
        PAYMENT_COMPLETED: "PAYMENT_PENDING",
        PACKING: "PAYMENT_COMPLETED",
        SHIPPED: "PACKING",
      };

      const NON_REVERTIBLE = ["REGISTERED", "DELIVERED", "CANCELLED", "REFUNDED"];

      if (NON_REVERTIBLE.includes(order.status)) {
        return NextResponse.json(
          { success: false, error: { code: "BAD_REQUEST", message: "이 상태에서는 되돌릴 수 없습니다." } },
          { status: 400 }
        );
      }

      const previousStatus = REVERT_MAP[order.status] as OrderStatus | undefined;
      if (!previousStatus) {
        return NextResponse.json(
          { success: false, error: { code: "BAD_REQUEST", message: "되돌릴 수 없는 상태입니다." } },
          { status: 400 }
        );
      }

      // Build timestamp clears based on current status being reverted
      const timestampClear: Record<string, null> = {};
      switch (order.status) {
        case "INSPECTED":
          timestampClear.inspectedAt = null;
          break;
        case "PAYMENT_COMPLETED":
          timestampClear.paidAt = null;
          break;
        case "SHIPPED":
          timestampClear.shippedAt = null;
          break;
        case "DELIVERED":
          timestampClear.deliveredAt = null;
          break;
      }

      const updated = await prisma.$transaction(async (tx) => {
        const updatedOrder = await tx.order.update({
          where: { id },
          data: {
            status: previousStatus,
            ...timestampClear,
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            order: { connect: { id } },
            fromStatus: order.status,
            toStatus: previousStatus,
            changedBy: session.user.id,
            note: reason ? `[되돌리기] ${reason}` : "[되돌리기]",
          },
        });

        await createNotification({
          userId: order.userId,
          type: "ORDER_STATUS",
          title: "주문 상태 변경",
          message: `주문 ${order.orderNumber}이(가) ${ORDER_STATUS_LABELS_KR[previousStatus] || previousStatus}(으)로 되돌려졌습니다.`,
          link: `/orders/${order.id}`,
          tx,
        });

        return updatedOrder;
      });

      return NextResponse.json({
        success: true,
        data: { id: updated.id, status: updated.status },
      });
    }

    // === FORWARD STATUS CHANGE MODE ===
    if (!status) {
      return NextResponse.json(
        { success: false, error: { code: "BAD_REQUEST", message: "상태값이 필요합니다." } },
        { status: 400 }
      );
    }

    // 허용된 상태 전환 맵
    const ALLOWED_TRANSITIONS: Record<string, string[]> = {
      REGISTERED:        ["INBOUND_WAITING", "CANCELLED"],
      INBOUND_WAITING:   ["INSPECTING", "CANCELLED"],
      INSPECTING:        ["INSPECTED", "PARTIAL_ISSUE", "ISSUE_HOLD", "CANCELLED"],
      INSPECTED:         ["PAYMENT_PENDING", "STORED", "CANCELLED"],
      PARTIAL_ISSUE:     ["ISSUE_HOLD", "INSPECTED", "CANCELLED"],
      ISSUE_HOLD:        ["INSPECTED", "CANCELLED"],
      STORED:            ["PAYMENT_PENDING", "CANCELLED"],
      PAYMENT_PENDING:   ["PAYMENT_COMPLETED", "CANCELLED"],
      PAYMENT_COMPLETED: ["PACKING", "CANCELLED"],
      PACKING:           ["SHIPPED", "CANCELLED"],
      SHIPPED:           ["DELIVERED"],
      DELIVERED:         ["REFUNDED"],
      REFUNDED:          [],
      CANCELLED:         [],
    };

    const allowedNext = ALLOWED_TRANSITIONS[order.status];
    if (!allowedNext || !allowedNext.includes(status)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_TRANSITION", message: `${order.status}에서 ${status}(으)로 변경할 수 없습니다.` } },
        { status: 400 }
      );
    }

    // Build timestamp updates based on new status
    const timestampUpdate: Record<string, Date> = {};
    const now = new Date();

    switch (status) {
      case "INBOUND_WAITING":
        timestampUpdate.inboundAt = now;
        break;
      case "INSPECTED":
        timestampUpdate.inspectedAt = now;
        break;
      case "PAYMENT_COMPLETED":
        timestampUpdate.paidAt = now;
        break;
      case "SHIPPED":
        timestampUpdate.shippedAt = now;
        break;
      case "DELIVERED":
        timestampUpdate.deliveredAt = now;
        break;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id },
        data: {
          status,
          ...timestampUpdate,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          order: { connect: { id } },
          fromStatus: order.status,
          toStatus: status,
          changedBy: session.user.id,
          note: note || null,
        },
      });

      await createNotification({
        userId: order.userId,
        type: "ORDER_STATUS",
        title: "주문 상태 변경",
        message: `주문 ${order.orderNumber}이(가) ${ORDER_STATUS_LABELS_KR[status] || status}(으)로 변경되었습니다.`,
        link: `/orders/${order.id}`,
        tx,
      });

      return updatedOrder;
    });

    return NextResponse.json({
      success: true,
      data: { id: updated.id, status: updated.status },
    });
  } catch (error) {
    logger.error("Admin Order PATCH error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
