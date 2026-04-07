import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { z } from "zod";
import { logger } from "@/lib/logger";

const inboundSchema = z.object({
  productId: z.string().min(1, "상품을 선택해주세요."),
  warehouseId: z.string().min(1, "창고를 선택해주세요."),
  locationId: z.string().optional(),
  quantity: z.number().int().min(1, "수량은 1 이상이어야 합니다."),
  referenceType: z.string().optional(), // 'PurchaseOrder', 'DirectInbound' 등
  referenceId: z.string().optional(),
  note: z.string().optional(),
});

// POST /api/stocks/inbound - 재고 입고
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    if (!hasPermission(userRole, PERMISSIONS.STOCK_INBOUND)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = inboundSchema.safeParse(body);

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

    // 상품 확인
    const product = await prisma.product.findUnique({
      where: { id: data.productId },
    });

    if (!product) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "상품을 찾을 수 없습니다." } },
        { status: 400 }
      );
    }

    // 창고 확인
    const warehouse = await prisma.warehouse.findUnique({
      where: { id: data.warehouseId },
    });

    if (!warehouse) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "창고를 찾을 수 없습니다." } },
        { status: 400 }
      );
    }

    // 위치 확인 (있는 경우)
    if (data.locationId) {
      const location = await prisma.storageLocation.findUnique({
        where: { id: data.locationId },
      });

      if (!location || location.warehouseId !== data.warehouseId) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "보관 위치를 찾을 수 없습니다." } },
          { status: 400 }
        );
      }
    }

    // 트랜잭션으로 재고 및 변동 이력 처리
    const result = await prisma.$transaction(async (tx) => {
      // 기존 재고 조회 또는 생성
      const existingStock = await tx.stock.findFirst({
        where: {
          productId: data.productId,
          userId: product.userId,
          warehouseId: data.warehouseId,
          locationId: data.locationId || null,
        },
      });

      let stock;
      let beforeAvailable = 0;
      let beforeReserved = 0;

      if (existingStock) {
        beforeAvailable = existingStock.availableQty;
        beforeReserved = existingStock.reservedQty;

        stock = await tx.stock.update({
          where: { id: existingStock.id },
          data: {
            availableQty: { increment: data.quantity },
            totalQty: { increment: data.quantity },
            storageStatus: "STORED",
          },
        });
      } else {
        stock = await tx.stock.create({
          data: {
            productId: data.productId,
            userId: product.userId,
            warehouseId: data.warehouseId,
            locationId: data.locationId || null,
            availableQty: data.quantity,
            reservedQty: 0,
            totalQty: data.quantity,
            storageStatus: "STORED",
          },
        });
      }

      // 변동 이력 생성
      const transaction = await tx.stockTransaction.create({
        data: {
          stockId: stock.id,
          type: "INBOUND",
          quantity: data.quantity,
          beforeAvailable,
          afterAvailable: stock.availableQty,
          beforeReserved,
          afterReserved: stock.reservedQty,
          referenceType: data.referenceType || null,
          referenceId: data.referenceId || null,
          note: data.note || "재고 입고",
          createdBy: session.user.id,
        },
      });

      return { stock, transaction };
    });

    return NextResponse.json({
      success: true,
      data: {
        stockId: result.stock.id,
        transactionId: result.transaction.id,
        availableQty: result.stock.availableQty,
        totalQty: result.stock.totalQty,
      },
    });
  } catch (error) {
    logger.error("Stock inbound error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
