import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// PATCH /api/stocks/[id]/location - 재고 위치 설정
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || !["WAREHOUSE", "ADMIN"].includes(session.user.role)) {
      return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
    }

    const { id } = await params;
    const { locationId } = await request.json();

    if (!locationId) {
      return NextResponse.json({ error: "위치를 선택해주세요" }, { status: 400 });
    }

    // Verify stock exists
    const existingStock = await prisma.stock.findUnique({ where: { id } });
    if (!existingStock) {
      return NextResponse.json({ error: "재고를 찾을 수 없습니다" }, { status: 404 });
    }

    // Verify location exists
    const location = await prisma.storageLocation.findUnique({ where: { id: locationId } });
    if (!location) {
      return NextResponse.json({ error: "유효하지 않은 위치입니다" }, { status: 400 });
    }

    const stock = await prisma.stock.update({
      where: { id },
      data: { location: { connect: { id: locationId } } },
      include: {
        location: true,
        product: { select: { id: true, name: true, sku: true } },
        warehouse: { select: { id: true, name: true, code: true } },
      },
    });

    return NextResponse.json({ success: true, data: stock });
  } catch (error) {
    console.error("Stock location PATCH error:", error);
    return NextResponse.json(
      { error: "서버 오류가 발생했습니다" },
      { status: 500 }
    );
  }
}
