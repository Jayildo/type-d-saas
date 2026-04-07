import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { z } from "zod";
import { logger } from "@/lib/logger";

const adjustmentSchema = z.object({
  stockId: z.string().min(1, "재고를 선택해주세요."),
  type: z.enum(["ADJUSTMENT_PLUS", "ADJUSTMENT_MINUS", "DAMAGED"]),
  quantity: z.number().int().min(1, "수량은 1 이상이어야 합니다."),
  reason: z.string().min(1, "조정 사유를 입력해주세요."),
});

// POST /api/stocks/adjustment - 재고 조정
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
    if (!hasPermission(userRole, PERMISSIONS.STOCK_ADJUSTMENT)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = adjustmentSchema.safeParse(body);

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

    // 트랜잭션 내부에서 재고 확인 및 조정 처리 (race condition 방지)
    const result = await prisma.$transaction(async (tx) => {
      // 트랜잭션 내에서 재고 조회 (최신 상태 보장)
      const stock = await tx.stock.findUnique({
        where: { id: data.stockId },
      });

      if (!stock) {
        throw Object.assign(new Error("재고를 찾을 수 없습니다."), { code: "NOT_FOUND" });
      }

      // 차감 조정 시 가용 수량 확인
      if (data.type === "ADJUSTMENT_MINUS" || data.type === "DAMAGED") {
        if (stock.availableQty < data.quantity) {
          throw Object.assign(
            new Error(`가용 수량이 부족합니다. (가용: ${stock.availableQty}, 요청: ${data.quantity})`),
            { code: "INSUFFICIENT_STOCK" }
          );
        }
      }

      const beforeAvailable = stock.availableQty;
      const beforeReserved = stock.reservedQty;

      let newAvailable = beforeAvailable;
      let newTotal = stock.totalQty;

      switch (data.type) {
        case "ADJUSTMENT_PLUS":
          newAvailable += data.quantity;
          newTotal += data.quantity;
          break;
        case "ADJUSTMENT_MINUS":
        case "DAMAGED":
          newAvailable -= data.quantity;
          newTotal -= data.quantity;
          break;
      }

      // 재고 업데이트
      const updatedStock = await tx.stock.update({
        where: { id: data.stockId },
        data: {
          availableQty: newAvailable,
          totalQty: newTotal,
        },
      });

      // 변동 이력 생성
      const transaction = await tx.stockTransaction.create({
        data: {
          stockId: stock.id,
          type: data.type,
          quantity: data.type === "ADJUSTMENT_PLUS" ? data.quantity : -data.quantity,
          beforeAvailable,
          afterAvailable: newAvailable,
          beforeReserved,
          afterReserved: beforeReserved,
          note: data.reason,
          createdBy: session.user.id,
        },
      });

      return { stock: updatedStock, transaction };
    });

    return NextResponse.json({
      success: true,
      data: {
        stockId: result.stock.id,
        transactionId: result.transaction.id,
        availableQty: result.stock.availableQty,
        totalQty: result.stock.totalQty,
        adjustment: {
          type: data.type,
          quantity: data.quantity,
          reason: data.reason,
        },
      },
    });
  } catch (error) {
    if (error instanceof Error && "code" in error) {
      const code = (error as Error & { code: string }).code;
      if (code === "NOT_FOUND") {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: error.message } },
          { status: 404 }
        );
      }
      if (code === "INSUFFICIENT_STOCK") {
        return NextResponse.json(
          { success: false, error: { code: "INSUFFICIENT_STOCK", message: error.message } },
          { status: 400 }
        );
      }
    }
    logger.error("Stock adjustment error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
