import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createOutboundRequestSchema } from "@/lib/validations";
import { generateOutboundNumber, safeParseInt } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import type { OrderStatus } from "@prisma/client";
import { logger } from "@/lib/logger";

// GET /api/outbound-requests - 출고 요청 목록 조회
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = safeParseInt(searchParams.get("page"), 1);
    const limit = safeParseInt(searchParams.get("limit"), 20, 100);
    const status = searchParams.get("status") as OrderStatus | null;
    const search = searchParams.get("search");
    const userId = searchParams.get("userId");
    const warehouseId = searchParams.get("warehouseId");

    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.OUTBOUND_VIEW_ALL);

    const where: Record<string, unknown> = {};

    // 고객은 본인 출고 요청만 조회
    if (!canViewAll) {
      where.userId = session.user.id;
    } else if (userId) {
      where.userId = userId;
    }

    if (status) {
      where.status = status;
    }

    if (warehouseId) {
      where.fromWarehouseId = warehouseId;
    }

    if (search) {
      where.OR = [
        { outboundNumber: { contains: search, mode: "insensitive" } },
        { items: { some: { product: { name: { contains: search, mode: "insensitive" } } } } },
        { items: { some: { product: { sku: { contains: search, mode: "insensitive" } } } } },
      ];
    }

    const [outboundRequests, total] = await Promise.all([
      prisma.outboundRequest.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  sku: true,
                  name: true,
                  images: true,
                },
              },
            },
          },
          fromWarehouse: {
            select: {
              id: true,
              name: true,
              code: true,
              location: true,
            },
          },
          toWarehouse: {
            select: {
              id: true,
              name: true,
              code: true,
              location: true,
            },
          },
          address: {
            select: {
              id: true,
              recipientName: true,
              phone: true,
              address1: true,
              address2: true,
              postalCode: true,
            },
          },
          shipment: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.outboundRequest.count({ where }),
    ]);

    const formattedRequests = outboundRequests.map((req) => ({
      id: req.id,
      outboundNumber: req.outboundNumber,
      status: req.status,
      serviceType: req.serviceType,
      itemSummary:
        req.items.length > 0
          ? req.items.length > 1
            ? `${req.items[0].product.name} 외 ${req.items.length - 1}건`
            : req.items[0].product.name
          : "-",
      itemCount: req.items.length,
      totalQuantity: req.items.reduce((sum, item) => sum + item.requestedQty, 0),
      fromWarehouse: req.fromWarehouse,
      toWarehouse: req.toWarehouse,
      intlShippingMethod: req.intlShippingMethod,
      address: req.address,
      totalWeight: req.totalWeight ? Number(req.totalWeight) : null,
      totalCBM: req.totalCBM ? Number(req.totalCBM) : null,
      totalAmount: req.totalAmount ? Number(req.totalAmount) : null,
      user: canViewAll ? req.user : undefined,
      shipment: req.shipment
        ? {
            intlTrackingNumber: req.shipment.intlTrackingNumber,
            domesticTrackingNo: req.shipment.domesticTrackingNo,
            domesticCarrier: req.shipment.domesticCarrier,
          }
        : null,
      createdAt: req.createdAt.toISOString(),
      packedAt: req.packedAt?.toISOString() || null,
      shippedAt: req.shippedAt?.toISOString() || null,
    }));

    return NextResponse.json({
      success: true,
      data: formattedRequests,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    }, {
      headers: { 'Cache-Control': 'private, max-age=30, stale-while-revalidate=60' },
    });
  } catch (error) {
    logger.error("OutboundRequests GET error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/outbound-requests - 출고 요청 생성
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    if (!hasPermission(userRole, PERMISSIONS.OUTBOUND_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = createOutboundRequestSchema.safeParse(body);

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

    // 출고 창고 확인
    const fromWarehouse = await prisma.warehouse.findUnique({
      where: { id: data.fromWarehouseId },
    });

    if (!fromWarehouse) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "출고 창고를 찾을 수 없습니다." } },
        { status: 400 }
      );
    }

    if (!fromWarehouse.isActive) {
      return NextResponse.json(
        { success: false, error: { code: "INACTIVE_WAREHOUSE", message: "비활성화된 창고에는 요청할 수 없습니다." } },
        { status: 400 }
      );
    }

    // 배송지 확인 (배송 포함 서비스인 경우)
    if (data.addressId) {
      const address = await prisma.address.findFirst({
        where: { id: data.addressId, userId: session.user.id },
      });

      if (!address) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "배송지를 찾을 수 없습니다." } },
          { status: 400 }
        );
      }
    }

    // 재고 확인 및 예약 (N+1 방지: 단일 findMany로 모든 재고 조회)
    const stockIds = data.items.map((item) => item.stockId);
    const stocks = await prisma.stock.findMany({
      where: { id: { in: stockIds } },
      include: { product: true },
    });
    const stockMap = new Map(stocks.map((s) => [s.id, s]));

    const stockChecks = data.items.map((item) => {
      const stock = stockMap.get(item.stockId);

      if (!stock) {
        return { valid: false as const, error: `재고를 찾을 수 없습니다. (ID: ${item.stockId})` };
      }

      // 본인 재고인지 확인 (회사 재고가 아닌 경우)
      if (stock.userId && stock.userId !== session.user.id) {
        return { valid: false as const, error: `다른 사용자의 재고입니다. (${stock.product.name})` };
      }

      // 가용 수량 확인
      if (stock.availableQty < item.requestedQty) {
        return {
          valid: false as const,
          error: `가용 재고가 부족합니다. (${stock.product.name}: 요청 ${item.requestedQty}개, 가용 ${stock.availableQty}개)`,
        };
      }

      // 창고 일치 확인
      if (stock.warehouseId !== data.fromWarehouseId) {
        return { valid: false as const, error: `선택한 창고에 없는 재고입니다. (${stock.product.name})` };
      }

      return { valid: true as const, stock, requestedQty: item.requestedQty };
    });

    const invalidCheck = stockChecks.find((check) => !check.valid);
    if (invalidCheck && "error" in invalidCheck) {
      return NextResponse.json(
        { success: false, error: { code: "STOCK_ERROR", message: invalidCheck.error } },
        { status: 400 }
      );
    }

    // 출고 번호 생성
    const outboundNumber = generateOutboundNumber();

    // 트랜잭션으로 출고 요청 생성 및 재고 예약
    const outboundRequest = await prisma.$transaction(async (tx) => {
      // 출고 요청 생성
      const request = await tx.outboundRequest.create({
        data: {
          outboundNumber,
          userId: session.user.id,
          serviceType: data.serviceType,
          fromWarehouseId: data.fromWarehouseId,
          toWarehouseId: data.toWarehouseId || null,
          intlShippingMethod: data.intlShippingMethod || null,
          addressId: data.addressId || null,
          customerNote: data.customerNote,
          status: "REGISTERED",
          items: {
            create: data.items.map((item) => ({
              productId: item.productId,
              stockId: item.stockId,
              requestedQty: item.requestedQty,
            })),
          },
          statusHistory: {
            create: {
              toStatus: "REGISTERED",
              changedBy: session.user.id,
              note: "출고 요청 생성",
            },
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
        },
      });

      // 재고 예약 처리
      for (const item of data.items) {
        const stock = await tx.stock.findUnique({ where: { id: item.stockId } });
        if (!stock || stock.availableQty < item.requestedQty) {
          throw new Error(`가용 재고 부족: ${item.stockId}`);
        }

        await tx.stock.update({
          where: { id: item.stockId },
          data: {
            availableQty: { decrement: item.requestedQty },
            reservedQty: { increment: item.requestedQty },
            storageStatus: "OUTBOUND_REQUESTED",
          },
        });

        // 재고 트랜잭션 기록
        await tx.stockTransaction.create({
          data: {
            stockId: item.stockId,
            type: "OUTBOUND",
            quantity: -item.requestedQty,
            beforeAvailable: stock.availableQty,
            afterAvailable: stock.availableQty - item.requestedQty,
            beforeReserved: stock.reservedQty,
            afterReserved: stock.reservedQty + item.requestedQty,
            referenceType: "OutboundRequest",
            referenceId: request.id,
            note: `출고 요청 예약 (${outboundNumber})`,
            createdBy: session.user.id,
          },
        });
      }

      return request;
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: outboundRequest.id,
          outboundNumber: outboundRequest.outboundNumber,
          status: outboundRequest.status,
          itemCount: outboundRequest.items.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    logger.error("OutboundRequests POST error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
