import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/orders/check-tracking?trackingNumber=XXX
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
    const trackingNumber = searchParams.get("trackingNumber");

    if (!trackingNumber) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "트래킹번호를 입력해주세요." } },
        { status: 400 }
      );
    }

    const existingOrder = await prisma.order.findUnique({
      where: { trackingNumber },
      select: { id: true },
    });

    return NextResponse.json({
      success: true,
      data: {
        available: !existingOrder,
      },
    });
  } catch (error) {
    console.error("Check tracking error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
