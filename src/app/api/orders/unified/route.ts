import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { unifiedOrderSchema } from "@/lib/validations";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { generatePurchaseOrderNumber } from "@/lib/utils";

// POST /api/orders/unified - 구매대행+배송 통합 주문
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
    if (!hasPermission(userRole, PERMISSIONS.PURCHASE_CREATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = unifiedOrderSchema.safeParse(body);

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

    // 배송지 확인
    const address = await prisma.address.findUnique({
      where: { id: data.shippingAddressId },
    });

    if (!address || address.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "배송지를 찾을 수 없습니다." } },
        { status: 400 }
      );
    }

    // 도착 창고 확인 (optional)
    if (data.destinationWarehouseId) {
      const warehouse = await prisma.warehouse.findUnique({
        where: { id: data.destinationWarehouseId },
      });
      if (!warehouse) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "창고를 찾을 수 없습니다." } },
          { status: 400 }
        );
      }
    }

    const purchaseOrderNumber = generatePurchaseOrderNumber();

    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        purchaseOrderNumber,
        user: { connect: { id: session.user.id } },
        destinationWarehouse: data.destinationWarehouseId
          ? { connect: { id: data.destinationWarehouseId } }
          : undefined,
        customerNote: data.customerNote,
        includeShipping: true,
        shippingMethod: data.shippingMethod,
        shippingAddress: { connect: { id: data.shippingAddressId } },
        items: {
          create: [
            {
              productUrl: data.productUrl,
              productName: data.productName,
              productOptions: data.productOptions,
              category: data.category,
              quantity: data.quantity,
            },
          ],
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
          id: purchaseOrder.id,
          purchaseOrderNumber: purchaseOrder.purchaseOrderNumber,
          status: purchaseOrder.status,
          includeShipping: purchaseOrder.includeShipping,
          itemCount: purchaseOrder.items.length,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Unified order POST error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
