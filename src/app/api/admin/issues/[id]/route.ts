import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// PATCH /api/admin/issues/[id] - 이슈 처리 (승인/거부)
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();
    const { id } = await params;

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "관리자 권한이 필요합니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { action, resolution } = body; // action: "approve" | "reject"

    if (!["approve", "reject"].includes(action)) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "유효하지 않은 액션입니다. (approve/reject)" } },
        { status: 400 }
      );
    }

    const issue = await prisma.issue.findUnique({
      where: { id },
      include: {
        order: {
          select: { id: true, orderNumber: true, userId: true, status: true, payment: true },
        },
      },
    });

    if (!issue) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "이슈를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    if (["RESOLVED", "CLOSED"].includes(issue.status)) {
      return NextResponse.json(
        { success: false, error: { code: "ALREADY_RESOLVED", message: "이미 처리된 이슈입니다." } },
        { status: 400 }
      );
    }

    if (action === "approve") {
      // 승인: 반품 요청이면 환불 처리도 함께
      const result = await prisma.$transaction(async (tx) => {
        // 이슈 해결 처리
        const updatedIssue = await tx.issue.update({
          where: { id },
          data: {
            status: "RESOLVED",
            resolution: resolution || (issue.type === "RETURN_REQUEST" ? "반품 승인 및 환불 처리" : "승인 처리"),
            resolvedBy: session.user.id,
            resolvedAt: new Date(),
          },
        });

        // 반품 요청이면 주문 환불 처리
        if (issue.type === "RETURN_REQUEST") {
          const refundableStatuses = ["PAYMENT_COMPLETED", "PACKING", "SHIPPED", "DELIVERED"];
          if (refundableStatuses.includes(issue.order.status)) {
            await tx.order.update({
              where: { id: issue.order.id },
              data: { status: "REFUNDED" },
            });

            if (issue.order.payment) {
              await tx.payment.update({
                where: { id: issue.order.payment.id },
                data: { status: "REFUNDED" },
              });
            }

            await tx.orderStatusHistory.create({
              data: {
                order: { connect: { id: issue.order.id } },
                fromStatus: issue.order.status,
                toStatus: "REFUNDED",
                changedBy: session.user.id,
                note: `반품 승인으로 환불 처리 (이슈 #${issue.id.slice(-6)})`,
              },
            });
          }
        }

        // 고객에게 알림
        await tx.notification.create({
          data: {
            userId: issue.order.userId,
            type: "SYSTEM",
            title: issue.type === "RETURN_REQUEST" ? "반품 요청 승인" : "이슈 처리 완료",
            message:
              issue.type === "RETURN_REQUEST"
                ? `주문 ${issue.order.orderNumber}의 반품이 승인되었습니다. 환불이 진행됩니다.`
                : `주문 ${issue.order.orderNumber}의 이슈가 해결되었습니다.`,
            link: `/orders/${issue.order.id}`,
          },
        });

        return updatedIssue;
      });

      return NextResponse.json({
        success: true,
        data: { id: result.id, status: result.status, resolution: result.resolution },
      });
    } else {
      // 거부
      const result = await prisma.$transaction(async (tx) => {
        const updatedIssue = await tx.issue.update({
          where: { id },
          data: {
            status: "CLOSED",
            resolution: resolution || "요청이 거부되었습니다.",
            resolvedBy: session.user.id,
            resolvedAt: new Date(),
          },
        });

        await tx.notification.create({
          data: {
            userId: issue.order.userId,
            type: "SYSTEM",
            title: issue.type === "RETURN_REQUEST" ? "반품 요청 거부" : "이슈 종료",
            message:
              issue.type === "RETURN_REQUEST"
                ? `주문 ${issue.order.orderNumber}의 반품 요청이 거부되었습니다.${resolution ? ` 사유: ${resolution}` : ""}`
                : `주문 ${issue.order.orderNumber}의 이슈가 종료되었습니다.`,
            link: `/orders/${issue.order.id}`,
          },
        });

        return updatedIssue;
      });

      return NextResponse.json({
        success: true,
        data: { id: result.id, status: result.status, resolution: result.resolution },
      });
    }
  } catch (error) {
    console.error("Admin issue action error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
