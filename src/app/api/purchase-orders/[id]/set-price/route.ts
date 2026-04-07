import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { purchaseOrderPricingSchema } from "@/lib/validations";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// POST /api/purchase-orders/[id]/set-price - 가격 설정 (ACCEPTED → PAYMENT_WAITING)
export async function POST(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "관리자만 가격 설정이 가능합니다." } },
        { status: 403 }
      );
    }

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        items: true,
        user: {
          select: {
            pricingTierId: true,
            pricingTier: {
              select: {
                purchaseFeeRate: true,
                storageDiscount: true,
                shippingDiscount: true,
              },
            },
          },
        },
      },
    });

    if (!purchaseOrder) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "구매대행 주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    const allowedStatuses = ["ACCEPTED", "PAYMENT_WAITING"];
    if (!allowedStatuses.includes(purchaseOrder.status)) {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "결제 확인 전에만 가격 설정이 가능합니다." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validatedData = purchaseOrderPricingSchema.safeParse(body);

    if (!validatedData.success) {
      const firstError = validatedData.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: firstError?.message || "유효성 검사 오류" },
        },
        { status: 400 }
      );
    }

    const data = validatedData.data;

    // 상품별 단가 검증 및 업데이트 준비
    const itemUpdates = data.items.map((itemData) => {
      const item = purchaseOrder.items.find((i) => i.id === itemData.itemId);
      if (!item) {
        throw new Error(`상품 아이템을 찾을 수 없습니다: ${itemData.itemId}`);
      }
      return {
        id: itemData.itemId,
        unitPriceCNY: itemData.unitPriceCNY,
      };
    });

    // 상품 총액 계산 (CNY)
    const totalProductCostCNY = data.items.reduce((sum: number, itemData: { itemId: string; unitPriceCNY: number }) => {
      const orderItem = purchaseOrder.items.find((i) => i.id === itemData.itemId);
      return sum + itemData.unitPriceCNY * (orderItem?.quantity || 0);
    }, 0);

    // 총 결제 금액 계산 (KRW)
    // = (상품총액 + 중국배송비) * 환율 + 구매수수료
    const totalCNY = totalProductCostCNY + (data.domesticShippingCNY || 0);

    // PricingTier 자동 적용: purchaseFeeKRW가 0이고 사용자에게 요금제가 있으면 자동 계산
    let purchaseFeeKRW = data.purchaseFeeKRW || 0;
    if (purchaseFeeKRW === 0 && purchaseOrder.user?.pricingTier) {
      const feeRate = Number(purchaseOrder.user.pricingTier.purchaseFeeRate);
      purchaseFeeKRW = Math.round(totalCNY * data.exchangeRate * feeRate);
    }

    const totalAmountKRW = totalCNY * data.exchangeRate + purchaseFeeKRW;

    // 트랜잭션으로 업데이트
    const updated = await prisma.$transaction(async (tx) => {
      // 각 아이템 단가 업데이트
      for (const itemUpdate of itemUpdates) {
        await tx.purchaseOrderItem.update({
          where: { id: itemUpdate.id },
          data: { unitPriceCNY: itemUpdate.unitPriceCNY },
        });
      }

      // 주문 가격 정보 업데이트
      const updatedPO = await tx.purchaseOrder.update({
        where: { id },
        data: {
          // ACCEPTED에서만 PAYMENT_WAITING으로 전환, 나머지는 상태 유지
          ...(purchaseOrder.status === "ACCEPTED" ? { status: "PAYMENT_WAITING" } : {}),
          totalProductCostCNY,
          domesticShippingCNY: data.domesticShippingCNY || 0,
          purchaseFeeKRW,
          exchangeRate: data.exchangeRate,
          totalAmountKRW,
          pricedAt: new Date(),
        },
      });

      await createNotification({
        userId: purchaseOrder.userId,
        type: "PRICE_SET",
        title: "가격 설정 완료",
        message: "결제를 진행해주세요.",
        link: purchaseOrder.linkedOrderId ? `/orders/${purchaseOrder.linkedOrderId}` : `/progress`,
        tx,
      });

      return updatedPO;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        purchaseOrderNumber: updated.purchaseOrderNumber,
        status: updated.status,
        totalProductCostCNY: Number(updated.totalProductCostCNY),
        domesticShippingCNY: Number(updated.domesticShippingCNY),
        purchaseFeeKRW: Number(updated.purchaseFeeKRW),
        exchangeRate: Number(updated.exchangeRate),
        totalAmountKRW: Number(updated.totalAmountKRW),
        pricedAt: updated.pricedAt?.toISOString(),
      },
    });
  } catch (error) {
    logger.error("PurchaseOrder set-price error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
