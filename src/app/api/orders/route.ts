import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { createOrderSchema } from "@/lib/validations";
import { generateOrderNumber, safeParseInt } from "@/lib/utils";

// GET /api/orders - 내 주문 목록
export async function GET(request: Request) {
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
    const status = searchParams.get("status");
    const search = searchParams.get("search");

    const where: Record<string, unknown> = { userId: session.user.id };

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { trackingNumber: { contains: search, mode: "insensitive" } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: true,
          warehouse: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    const formattedOrders = orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      trackingNumber: order.trackingNumber,
      status: order.status,
      shippingMethod: order.shippingMethod,
      itemSummary:
        order.items.length > 0
          ? order.items.length > 1
            ? `${order.items[0].productNameKo} 외 ${order.items.length - 1}건`
            : order.items[0].productNameKo
          : "-",
      totalAmount: order.totalAmount ? Number(order.totalAmount) : null,
      createdAt: order.createdAt.toISOString(),
    }));

    return NextResponse.json({
      success: true,
      data: formattedOrders,
      meta: {
        page,
        limit,
        total,
      },
    }, {
      headers: { 'Cache-Control': 'private, max-age=30, stale-while-revalidate=60' },
    });
  } catch (error) {
    console.error("Orders GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/orders - 배송대행 신청
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const validatedData = createOrderSchema.safeParse(body);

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

    // 트래킹번호 중복 확인
    const existingOrder = await prisma.order.findUnique({
      where: { trackingNumber: data.trackingNumber },
    });

    if (existingOrder) {
      return NextResponse.json(
        { success: false, error: { code: "DUPLICATE_TRACKING", message: "이미 등록된 트래킹번호입니다." } },
        { status: 400 }
      );
    }

    // 배송지 소유권 확인 (IDOR 방지)
    if (data.addressId) {
      const address = await prisma.address.findFirst({
        where: { id: data.addressId, userId: session.user.id },
      });
      if (!address) {
        return NextResponse.json(
          { success: false, error: { code: "INVALID_ADDRESS", message: "유효하지 않은 배송지입니다." } },
          { status: 400 }
        );
      }
    }

    // 창고 코드 가져오기
    const warehouse = await prisma.warehouse.findUnique({
      where: { id: data.warehouseId },
    });

    if (!warehouse) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "창고를 찾을 수 없습니다." } },
        { status: 400 }
      );
    }

    if (!warehouse.isActive) {
      return NextResponse.json(
        { success: false, error: { code: "INACTIVE_WAREHOUSE", message: "비활성화된 창고에는 요청할 수 없습니다." } },
        { status: 400 }
      );
    }

    // 주문번호 생성
    const orderNumber = generateOrderNumber(warehouse.code);

    // 신고가액 계산
    const declaredValue = data.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

    // 주문 생성
    const order = await prisma.order.create({
      data: {
        orderNumber,
        userId: session.user.id,
        trackingNumber: data.trackingNumber,
        shippingMethod: data.shippingMethod,
        warehouseId: data.warehouseId,
        addressId: data.addressId,
        declaredValue,
        extraInspection: data.extraInspection,
        repackaging: data.repackaging,
        extraPhotos: data.extraPhotos,
        customerNote: data.customerNote,
        items: {
          create: data.items.map((item) => ({
            productNameKo: item.productNameKo,
            productNameEn: item.productNameEn,
            category: item.category,
            hsCode: item.hsCode,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        },
        statusHistory: {
          create: {
            toStatus: "REGISTERED",
            changedBy: session.user.id,
            note: "주문 생성",
          },
        },
      },
      include: {
        items: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Orders POST error:", error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { success: false, error: { code: "DUPLICATE_TRACKING", message: "이미 등록된 트래킹번호입니다." } },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
