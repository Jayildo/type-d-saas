import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { generateOrderNumber } from "@/lib/utils";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { createNotification } from "@/lib/notifications";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const arriveSchema = z.object({
  warehouseId: z.string().min(1, "창고를 선택해주세요."),
  receivedItems: z
    .array(
      z.object({
        itemId: z.string(),
        receivedQuantity: z.number().int().min(0),
      })
    )
    .optional(),
  note: z.string().optional(),
});

// POST /api/purchase-orders/[id]/arrive - 창고 도착 처리 (CN_SHIPPING → ARRIVED_WAREHOUSE)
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

    const userRole = session.user.role;
    // 창고 직원 또는 관리자만 도착 처리 가능
    if (!hasPermission(userRole, PERMISSIONS.PURCHASE_EDIT)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!purchaseOrder) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "구매대행 주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    if (purchaseOrder.arrivedAt) {
      return NextResponse.json(
        { success: false, error: { code: "ALREADY_ARRIVED", message: "이미 입고 처리된 구매대행입니다." } },
        { status: 409 }
      );
    }

    if (purchaseOrder.status !== "CN_SHIPPING") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "중국 내 배송 중 상태에서만 도착 처리할 수 있습니다." } },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validatedData = arriveSchema.safeParse(body);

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

    const updated = await prisma.$transaction(async (tx) => {
      // 수령 수량 업데이트 (제공된 경우)
      const itemsWithReceived: Array<{
        itemId: string;
        productId: string | null;
        productName: string;
        receivedQuantity: number;
      }> = [];

      if (data.receivedItems && data.receivedItems.length > 0) {
        await Promise.all(
          data.receivedItems.map((receivedItem) =>
            tx.purchaseOrderItem.update({
              where: { id: receivedItem.itemId },
              data: { receivedQuantity: receivedItem.receivedQuantity },
            })
          )
        );

        for (const receivedItem of data.receivedItems) {
          const item = purchaseOrder.items.find((i) => i.id === receivedItem.itemId);
          if (item) {
            itemsWithReceived.push({
              itemId: item.id,
              productId: item.productId,
              productName: item.productName,
              receivedQuantity: receivedItem.receivedQuantity,
            });
          }
        }
      } else {
        // 제공되지 않은 경우 요청 수량 그대로 수령
        await Promise.all(
          purchaseOrder.items.map((item) =>
            tx.purchaseOrderItem.update({
              where: { id: item.id },
              data: { receivedQuantity: item.quantity },
            })
          )
        );

        for (const item of purchaseOrder.items) {
          itemsWithReceived.push({
            itemId: item.id,
            productId: item.productId,
            productName: item.productName,
            receivedQuantity: item.quantity,
          });
        }
      }

      // 재고 자동 입고 처리
      for (const item of itemsWithReceived) {
        if (item.receivedQuantity <= 0) continue;

        let productId = item.productId;

        // 연결된 상품이 없으면 노데이터 상품 생성
        if (!productId) {
          const noDataProduct = await tx.product.create({
            data: {
              sku: `ND-${purchaseOrder.purchaseOrderNumber}-${item.itemId.slice(-4)}`,
              name: item.productName,
              category: "미분류",
              userId: purchaseOrder.userId,
              isNoData: true,
              isCompanyOwned: false,
            },
          });
          productId = noDataProduct.id;

          // PurchaseOrderItem에 productId 연결
          await tx.purchaseOrderItem.update({
            where: { id: item.itemId },
            data: { productId: noDataProduct.id },
          });
        }

        // 기존 재고 확인
        const existingStock = await tx.stock.findFirst({
          where: {
            productId,
            userId: purchaseOrder.userId,
            warehouseId: data.warehouseId,
          },
        });

        if (existingStock) {
          // 기존 재고에 추가
          await tx.stock.update({
            where: { id: existingStock.id },
            data: {
              availableQty: { increment: item.receivedQuantity },
              totalQty: { increment: item.receivedQuantity },
              storageStatus: "STORED",
            },
          });

          // 재고 트랜잭션 기록
          await tx.stockTransaction.create({
            data: {
              stockId: existingStock.id,
              type: "INBOUND",
              quantity: item.receivedQuantity,
              beforeAvailable: existingStock.availableQty,
              afterAvailable: existingStock.availableQty + item.receivedQuantity,
              beforeReserved: existingStock.reservedQty,
              afterReserved: existingStock.reservedQty,
              referenceType: "PurchaseOrder",
              referenceId: purchaseOrder.id,
              note: `구매대행 입고 (${purchaseOrder.purchaseOrderNumber})`,
              createdBy: session.user.id,
            },
          });
        } else {
          // 새 재고 생성
          const newStock = await tx.stock.create({
            data: {
              productId,
              userId: purchaseOrder.userId,
              warehouseId: data.warehouseId,
              availableQty: item.receivedQuantity,
              reservedQty: 0,
              totalQty: item.receivedQuantity,
              storageStatus: "STORED",
              storedAt: new Date(),
            },
          });

          // 재고 트랜잭션 기록
          await tx.stockTransaction.create({
            data: {
              stockId: newStock.id,
              type: "INBOUND",
              quantity: item.receivedQuantity,
              beforeAvailable: 0,
              afterAvailable: item.receivedQuantity,
              beforeReserved: 0,
              afterReserved: 0,
              referenceType: "PurchaseOrder",
              referenceId: purchaseOrder.id,
              note: `구매대행 입고 (${purchaseOrder.purchaseOrderNumber})`,
              createdBy: session.user.id,
            },
          });
        }
      }

      // 주문 상태 업데이트
      const updatedPO = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: "ARRIVED_WAREHOUSE",
          destinationWarehouseId: data.warehouseId,
          arrivedAt: new Date(),
        },
        include: {
          items: true,
          destinationWarehouse: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
      });

      if (purchaseOrder.includeShipping) {
        // 배송 포함: Order 생성 (입고/검수 파이프라인 진입)
        const warehouseForOrder = await tx.warehouse.findUnique({
          where: { id: data.warehouseId },
        });

        const orderNumber = generateOrderNumber(warehouseForOrder?.code || "W");
        const trackingNumber = purchaseOrder.cnTrackingNumber || `PO-${purchaseOrder.purchaseOrderNumber}`;

        const orderData: Record<string, unknown> = {
          orderNumber,
          user: { connect: { id: purchaseOrder.userId } },
          trackingNumber,
          warehouse: { connect: { id: data.warehouseId } },
          status: "REGISTERED",
          sourceType: "PURCHASE_ORDER",
          declaredValue: purchaseOrder.totalProductCostCNY || 0,
          customerNote: `구매대행 연동 - ${purchaseOrder.purchaseOrderNumber}`,
          items: {
            create: purchaseOrder.items.map((item) => ({
              productNameKo: item.productName,
              productNameEn: item.productName,
              category: item.category,
              quantity: item.receivedQuantity || item.quantity,
              unitPrice: item.unitPriceCNY || 0,
            })),
          },
          statusHistory: {
            create: {
              toStatus: "REGISTERED",
              changedBy: session.user.id,
              note: `구매대행 연동 자동 생성 (${purchaseOrder.purchaseOrderNumber})`,
            },
          },
        };

        if (purchaseOrder.shippingAddressId) {
          orderData.shippingMethod = purchaseOrder.shippingMethod || "AIR";
          orderData.address = { connect: { id: purchaseOrder.shippingAddressId } };
        }

        const newOrder = await tx.order.create({ data: orderData as Parameters<typeof tx.order.create>[0]["data"] });

        await tx.purchaseOrder.update({
          where: { id },
          data: { linkedOrderId: newOrder.id },
        });

        await createNotification({
          userId: purchaseOrder.userId,
          type: "ORDER_STATUS",
          title: "배송대행 주문 자동 생성",
          message: `구매대행(${purchaseOrder.purchaseOrderNumber}) 상품이 도착하여 배송 주문(${orderNumber})이 생성되었습니다.`,
          link: `/progress`,
          tx,
        });
      } else {
        // 구매만 (보관): Order 생성하지 않음
        await createNotification({
          userId: purchaseOrder.userId,
          type: "ORDER_STATUS",
          title: "상품 입고 완료",
          message: `구매대행(${purchaseOrder.purchaseOrderNumber}) 상품이 창고에 도착하여 보관 처리되었습니다.`,
          link: `/progress`,
          tx,
        });
      }

      return updatedPO;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        purchaseOrderNumber: updated.purchaseOrderNumber,
        status: updated.status,
        destinationWarehouse: updated.destinationWarehouse,
        arrivedAt: updated.arrivedAt?.toISOString(),
        items: updated.items.map((item) => ({
          id: item.id,
          productName: item.productName,
          quantity: item.quantity,
          receivedQuantity: item.receivedQuantity,
        })),
      },
    });
  } catch (error) {
    logger.error("PurchaseOrder arrive error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
