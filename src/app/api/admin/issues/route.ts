import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { safeParseInt } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const session = await auth();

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

    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const search = url.searchParams.get("search");
    const page = safeParseInt(url.searchParams.get("page"), 1);
    const limit = safeParseInt(url.searchParams.get("limit"), 20, 100);

    // Build where clause
    const where: Record<string, unknown> = {};
    if (status && status !== "ALL") {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { description: { contains: search, mode: "insensitive" } },
        { order: { orderNumber: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [issues, total] = await Promise.all([
      prisma.issue.findMany({
        where,
        include: {
          order: {
            select: {
              orderNumber: true,
              user: { select: { name: true, email: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.issue.count({ where }),
    ]);

    // Status summary
    const statusCounts = await prisma.issue.groupBy({
      by: ["status"],
      _count: { id: true },
    });

    const statusSummary: Record<string, number> = {};
    let totalCount = 0;
    for (const sc of statusCounts) {
      statusSummary[sc.status] = sc._count.id;
      totalCount += sc._count.id;
    }

    const response = NextResponse.json({
      success: true,
      data: {
        issues: issues.map((issue) => ({
          id: issue.id,
          orderId: issue.orderId,
          orderNumber: issue.order.orderNumber,
          customerName: issue.order.user.name || issue.order.user.email,
          type: issue.type,
          status: issue.status,
          description: issue.description,
          resolution: issue.resolution,
          createdBy: issue.createdBy,
          resolvedBy: issue.resolvedBy,
          createdAt: issue.createdAt.toISOString(),
          resolvedAt: issue.resolvedAt?.toISOString() || null,
        })),
        total,
        page,
        limit,
        statusSummary: {
          total: totalCount,
          ...statusSummary,
        },
      },
    });

    response.headers.set("Cache-Control", "private, max-age=30");
    return response;
  } catch (error) {
    console.error("Admin Issues GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
