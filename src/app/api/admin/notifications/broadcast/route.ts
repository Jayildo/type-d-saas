import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "관리자 권한이 필요합니다." } },
      { status: 403 }
    );
  }

  let body: { title?: string; message?: string; targetRole?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "요청 형식이 올바르지 않습니다." } },
      { status: 400 }
    );
  }

  const { title, message, targetRole } = body;

  if (!title || typeof title !== "string" || title.trim().length === 0) {
    return NextResponse.json(
      { success: false, error: { code: "VALIDATION_ERROR", message: "제목을 입력해주세요." } },
      { status: 400 }
    );
  }

  if (!message || typeof message !== "string" || message.trim().length === 0) {
    return NextResponse.json(
      { success: false, error: { code: "VALIDATION_ERROR", message: "내용을 입력해주세요." } },
      { status: 400 }
    );
  }

  const validRoles = ["CUSTOMER", "WAREHOUSE", "ALL"];
  const resolvedRole = targetRole || "ALL";
  if (!validRoles.includes(resolvedRole)) {
    return NextResponse.json(
      { success: false, error: { code: "VALIDATION_ERROR", message: "유효하지 않은 대상 역할입니다." } },
      { status: 400 }
    );
  }

  // Query target users
  const whereClause =
    resolvedRole === "ALL"
      ? {}
      : { role: resolvedRole as "CUSTOMER" | "WAREHOUSE" };

  const targetUsers = await prisma.user.findMany({
    where: whereClause,
    select: { id: true },
  });

  if (targetUsers.length === 0) {
    return NextResponse.json({
      success: true,
      data: { count: 0, message: "대상 사용자가 없습니다." },
    });
  }

  // Bulk create notifications
  const result = await prisma.notification.createMany({
    data: targetUsers.map((u) => ({
      userId: u.id,
      type: "BROADCAST",
      title: title.trim(),
      message: message.trim(),
    })),
  });

  return NextResponse.json({
    success: true,
    data: {
      count: result.count,
      message: `${result.count}명에게 알림을 발송했습니다.`,
    },
  });
}
