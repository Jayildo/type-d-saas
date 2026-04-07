import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { UserRole } from "@/types";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

interface InspectionItem {
  itemId: string;
  normalQty: number;
  defectQty: number;
}

interface InspectionBody {
  weight: number;
  width: number;
  height: number;
  depth: number;
  items: InspectionItem[];
  defectType?: string;
  defectNote?: string;
  inspectorNote?: string;
  photos?: string[];
}

// POST /api/warehouse/inspection/[id]/complete - 검수 완료 처리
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
    if (!hasPermission(userRole, PERMISSIONS.INSPECTION_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "검수 처리 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body: InspectionBody = await request.json();

    // 필수 필드 검증
    if (!body.weight || !body.width || !body.height || !body.depth) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "실측 데이터를 모두 입력해주세요." } },
        { status: 400 }
      );
    }

    if (!body.items || body.items.length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "상품 검수 결과를 입력해주세요." } },
        { status: 400 }
      );
    }

    // 주문 조회
    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // body.items의 itemId가 해당 주문에 속하는지 검증
    const validItemIds = new Set(order.items.map((item) => item.id));
    const invalidItems = body.items.filter((item) => !validItemIds.has(item.itemId));
    if (invalidItems.length > 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "유효하지 않은 아이템이 포함되어 있습니다" } },
        { status: 400 }
      );
    }

    // 상태 확인
    if (order.status !== "INSPECTING") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_STATUS",
            message: `검수할 수 없는 상태입니다. (현재 상태: ${order.status})`
          }
        },
        { status: 400 }
      );
    }

    // CBM 및 부피중량 계산
    const cbm = (body.width * body.height * body.depth) / 1000000; // cm³ to m³
    const volumeWeight = (body.width * body.height * body.depth) / 6000; // 항공화물 부피중량

    // 총 정상/불량 수량 계산
    const totalNormalQty = body.items.reduce((sum, item) => sum + item.normalQty, 0);
    const totalDefectQty = body.items.reduce((sum, item) => sum + item.defectQty, 0);
    const totalRequestedQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

    // 불량이 있는지 확인
    const hasDefects = totalDefectQty > 0;
    const orderAny = order as Record<string, unknown>;
    let newStatus: "PARTIAL_ISSUE" | "STORED" | "INSPECTED";
    if (hasDefects) {
      newStatus = "PARTIAL_ISSUE";
    } else if (orderAny.sourceType === "PURCHASE_ORDER" && !order.addressId) {
      // 구매대행 단독(배송 미포함) → 검수 후 바로 보관
      newStatus = "STORED";
    } else {
      newStatus = "INSPECTED";
    }

    // 트랜잭션으로 처리
    const result = await prisma.$transaction(async (tx) => {
      // 기존 검수 데이터가 있으면 삭제
      await tx.inspection.deleteMany({ where: { orderId: id } });

      // 검수 데이터 생성
      const inspection = await tx.inspection.create({
        data: {
          order: { connect: { id: id } },
          weight: body.weight,
          width: body.width,
          height: body.height,
          depth: body.depth,
          cbm,
          volumeWeight,
          requestedQty: totalRequestedQty,
          normalQty: totalNormalQty,
          defectQty: totalDefectQty,
          defectType: hasDefects && body.defectType ? body.defectType as "DAMAGE" | "STAIN" | "WRONG_ITEM" | "MISSING" | "QUALITY" | "OTHER" : null,
          defectNote: body.defectNote || null,
          inspectorId: session.user.id,
          inspectorNote: body.inspectorNote || null,
          photos: body.photos && body.photos.length > 0 ? {
            create: body.photos.map((url, index) => ({
              url,
              type: index === 0 ? "overview" : "detail",
            })),
          } : undefined,
        },
      });

      // 각 상품 아이템 검수 결과 업데이트
      for (const item of body.items) {
        await tx.orderItem.update({
          where: { id: item.itemId },
          data: {
            normalQuantity: item.normalQty,
            defectQuantity: item.defectQty,
          },
        });
      }

      // 주문 상태 업데이트
      const updatedOrder = await tx.order.update({
        where: { id },
        data: {
          status: newStatus,
          inspectedAt: new Date(),
        },
      });

      // 상태 히스토리 추가
      await tx.orderStatusHistory.create({
        data: {
          order: { connect: { id: id } },
          fromStatus: order.status,
          toStatus: newStatus,
          changedBy: session.user.id,
          note: hasDefects
            ? `검수 완료 (불량 ${totalDefectQty}개 발견)`
            : "검수 완료",
        },
      });

      // 구매대행 단독 보관 시 고객 알림
      if (newStatus === "STORED") {
        await createNotification({
          userId: order.userId,
          type: "ORDER_STATUS",
          title: "검수 완료 · 보관 시작",
          message: `주문(${order.orderNumber}) 상품 검수가 완료되어 창고에 보관됩니다.`,
          link: `/inventory`,
          tx,
        });
      }

      // 불량 발견 시 고객 알림
      if (newStatus === "PARTIAL_ISSUE") {
        await createNotification({
          userId: order.userId,
          type: "INSPECTION_ISSUE",
          title: "검수 완료 · 불량 발견",
          message: `불량 ${totalDefectQty}개 발견되었습니다.`,
          link: `/orders/${order.id}`,
          tx,
        });
      }

      return { order: updatedOrder, inspection };
    });

    return NextResponse.json({
      success: true,
      data: {
        id: result.order.id,
        orderNumber: result.order.orderNumber,
        status: result.order.status,
        inspection: {
          id: result.inspection.id,
          weight: Number(result.inspection.weight),
          cbm: Number(result.inspection.cbm),
          volumeWeight: Number(result.inspection.volumeWeight),
          normalQty: result.inspection.normalQty,
          defectQty: result.inspection.defectQty,
        },
        inspectedAt: result.order.inspectedAt?.toISOString(),
      },
      message: hasDefects
        ? `검수 완료 (불량 ${totalDefectQty}개 발견)`
        : "검수가 완료되었습니다.",
    });
  } catch (error) {
    logger.error("Warehouse Inspection Complete error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
