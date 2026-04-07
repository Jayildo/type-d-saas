import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/settings/bank-info — 로그인 사용자용 계좌 정보 조회
export async function GET() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const settings = await prisma.systemSetting.findMany({
      where: { key: { in: ["bank_name", "bank_account", "bank_holder"] } },
    });

    const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));

    return NextResponse.json({
      success: true,
      data: {
        bankName: map.bank_name || null,
        accountNumber: map.bank_account || null,
        accountHolder: map.bank_holder || null,
      },
    }, {
      headers: { "Cache-Control": "private, max-age=300" },
    });
  } catch (error) {
    console.error("Bank-info GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
