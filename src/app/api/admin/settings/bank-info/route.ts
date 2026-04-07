import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { z } from "zod";

const bankInfoSchema = z.object({
  bankName: z.string().min(1, "은행명을 입력해주세요."),
  accountNumber: z.string().min(1, "계좌번호를 입력해주세요."),
  accountHolder: z.string().min(1, "예금주를 입력해주세요."),
});

// GET /api/admin/settings/bank-info
export async function GET() {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (!hasPermission(session.user.role, PERMISSIONS.SETTINGS_EDIT)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const settings = await prisma.systemSetting.findMany({
      where: { key: { in: ["bank_name", "bank_account", "bank_holder"] } },
    });

    const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));

    return NextResponse.json({
      success: true,
      data: {
        bankName: map.bank_name || "",
        accountNumber: map.bank_account || "",
        accountHolder: map.bank_holder || "",
      },
    });
  } catch (error) {
    console.error("Admin bank-info GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PUT /api/admin/settings/bank-info
export async function PUT(request: Request) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (!hasPermission(session.user.role, PERMISSIONS.SETTINGS_EDIT)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validated = bankInfoSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: validated.error.issues[0]?.message || "유효성 검사 오류" } },
        { status: 400 }
      );
    }

    const { bankName, accountNumber, accountHolder } = validated.data;

    await prisma.$transaction([
      prisma.systemSetting.upsert({
        where: { key: "bank_name" },
        create: { key: "bank_name", value: bankName },
        update: { value: bankName },
      }),
      prisma.systemSetting.upsert({
        where: { key: "bank_account" },
        create: { key: "bank_account", value: accountNumber },
        update: { value: accountNumber },
      }),
      prisma.systemSetting.upsert({
        where: { key: "bank_holder" },
        create: { key: "bank_holder", value: accountHolder },
        update: { value: accountHolder },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin bank-info PUT error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
