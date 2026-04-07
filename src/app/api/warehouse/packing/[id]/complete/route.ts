import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { UserRole } from "@/types";
import { logger } from "@/lib/logger";

interface CompletePackingBody {
  domesticCarrier: string;
  domesticTrackingNo: string;
  packingPhotos?: string[];
}

// POST /api/warehouse/packing/[id]/complete - 포장 완료 & 출고
export async function POST(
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
    if (!hasPermission(userRole, PERMISSIONS.PACKING_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "출고 처리 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body: CompletePackingBody = await request.json();

    // 필수 필드 검증
    if (!body.domesticCarrier || !body.domesticTrackingNo) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "배송사와 운송장번호를 입력해주세요." } },
        { status: 400 }
      );
    }

    // 주문 조회
    const order = await prisma.order.findUnique({
      where: { id },
      include: { shipment: true },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 상태 확인 (결제 완료 또는 포장 중인 주문만 출고 가능)
    if (order.status !== "PAYMENT_COMPLETED" && order.status !== "PACKING") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_STATUS",
            message: `출고할 수 없는 상태입니다. (현재 상태: ${order.status})`
          }
        },
        { status: 400 }
      );
    }

    const now = new Date();

    // 트랜잭션으로 처리
    const result = await prisma.$transaction(async (tx) => {
      // 기존 shipment가 있으면 업데이트, 없으면 생성
      let shipment;
      if (order.shipment) {
        shipment = await tx.shipment.update({
          where: { orderId: id },
          data: {
            domesticCarrier: body.domesticCarrier,
            domesticTrackingNo: body.domesticTrackingNo,
            packingPhotos: body.packingPhotos || [],
            shippedAt: now,
          },
        });
      } else {
        shipment = await tx.shipment.create({
          data: {
            orderId: id,
            domesticCarrier: body.domesticCarrier,
            domesticTrackingNo: body.domesticTrackingNo,
            packingPhotos: body.packingPhotos || [],
            shippedAt: now,
          },
        });
      }

      // 주문 상태 업데이트
      const updatedOrder = await tx.order.update({
        where: { id },
        data: {
          status: "SHIPPED",
          shippedAt: now,
        },
      });

      // 상태 히스토리 추가
      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          fromStatus: order.status,
          toStatus: "SHIPPED",
          changedBy: session.user.id,
          note: `출고 완료 (${body.domesticCarrier}: ${body.domesticTrackingNo})`,
        },
      });

      return { order: updatedOrder, shipment };
    });

    return NextResponse.json({
      success: true,
      data: {
        id: result.order.id,
        orderNumber: result.order.orderNumber,
        status: result.order.status,
        shipment: {
          domesticCarrier: result.shipment.domesticCarrier,
          domesticTrackingNo: result.shipment.domesticTrackingNo,
          shippedAt: result.shipment.shippedAt?.toISOString(),
        },
        shippedAt: result.order.shippedAt?.toISOString(),
      },
      message: "출고가 완료되었습니다.",
    });
  } catch (error) {
    logger.error("Warehouse Packing Complete error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
