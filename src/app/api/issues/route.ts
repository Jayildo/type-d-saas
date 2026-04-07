import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createIssueSchema } from "@/lib/validations";

// POST /api/issues - 고객 이슈 생성 (반품 요청 등)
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
    const validatedData = createIssueSchema.safeParse(body);

    if (!validatedData.success) {
      const firstError = validatedData.error.issues[0];
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: firstError?.message || "유효성 검사 오류" } },
        { status: 400 }
      );
    }

    const { orderId, type, description } = validatedData.data;

    // 주문 확인 + 소유자 확인
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "주문을 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    if (order.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "본인의 주문만 이슈를 등록할 수 있습니다." } },
        { status: 403 }
      );
    }

    // 반품 요청은 DELIVERED 상태에서만 가능
    if (type === "RETURN_REQUEST" && order.status !== "DELIVERED") {
      return NextResponse.json(
        { success: false, error: { code: "INVALID_STATUS", message: "반품 요청은 배송완료 상태에서만 가능합니다." } },
        { status: 400 }
      );
    }

    // 이미 동일 타입의 미해결 이슈가 있는지 확인
    const existingIssue = await prisma.issue.findFirst({
      where: {
        orderId,
        type,
        status: { in: ["OPEN", "WAITING_CUSTOMER", "WAITING_ADMIN"] },
      },
    });

    if (existingIssue) {
      return NextResponse.json(
        { success: false, error: { code: "DUPLICATE", message: "이미 처리 중인 동일 유형의 이슈가 있습니다." } },
        { status: 409 }
      );
    }

    const issue = await prisma.$transaction(async (tx) => {
      const newIssue = await tx.issue.create({
        data: {
          order: { connect: { id: orderId } },
          type,
          status: "OPEN",
          description,
          createdBy: session.user.id,
        },
      });

      // Admin에게 알림
      const admins = await tx.user.findMany({
        where: { role: "ADMIN" },
        select: { id: true },
      });

      for (const admin of admins) {
        await tx.notification.create({
          data: {
            userId: admin.id,
            type: "SYSTEM",
            title: type === "RETURN_REQUEST" ? "반품 요청 접수" : "이슈 접수",
            message: `주문 ${order.orderNumber}에 대한 ${type === "RETURN_REQUEST" ? "반품 요청" : "이슈"}이 접수되었습니다.`,
            link: `/admin/issues`,
          },
        });
      }

      return newIssue;
    });

    return NextResponse.json({
      success: true,
      data: {
        id: issue.id,
        orderId: issue.orderId,
        type: issue.type,
        status: issue.status,
      },
    });
  } catch (error) {
    console.error("Issue create error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
