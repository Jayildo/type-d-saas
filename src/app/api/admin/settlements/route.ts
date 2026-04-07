import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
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

    const settlements = await prisma.$queryRaw`
      SELECT
        u.id as "userId",
        u.name as "userName",
        u.email as "userEmail",
        TO_CHAR(DATE_TRUNC('month', o."createdAt"), 'YYYY-MM') as period,
        CAST(COUNT(o.id) AS INTEGER) as "orderCount",
        COALESCE(SUM(CAST(o."totalAmount" AS NUMERIC)), 0) as "totalAmount",
        COALESCE(SUM(CASE WHEN o."paidAt" IS NOT NULL THEN CAST(o."totalAmount" AS NUMERIC) ELSE 0 END), 0) as "paidAmount"
      FROM "Order" o
      JOIN "User" u ON o."userId" = u.id
      GROUP BY u.id, u.name, u.email, DATE_TRUNC('month', o."createdAt")
      ORDER BY period DESC, "totalAmount" DESC
    `;

    const summary = await prisma.$queryRaw<Array<{
      totalRevenue: number;
      paidRevenue: number;
      unpaidRevenue: number;
      totalOrders: number;
    }>>`
      SELECT
        COALESCE(SUM(CAST("totalAmount" AS NUMERIC)), 0) as "totalRevenue",
        COALESCE(SUM(CASE WHEN "paidAt" IS NOT NULL THEN CAST("totalAmount" AS NUMERIC) ELSE 0 END), 0) as "paidRevenue",
        COALESCE(SUM(CASE WHEN "paidAt" IS NULL AND "totalAmount" IS NOT NULL THEN CAST("totalAmount" AS NUMERIC) ELSE 0 END), 0) as "unpaidRevenue",
        CAST(COUNT(id) AS INTEGER) as "totalOrders"
      FROM "Order"
    `;

    const summaryData = summary[0] || {
      totalRevenue: 0,
      paidRevenue: 0,
      unpaidRevenue: 0,
      totalOrders: 0,
    };

    const response = NextResponse.json({
      success: true,
      data: {
        settlements: (settlements as Array<Record<string, unknown>>).map((s) => ({
          ...s,
          totalAmount: Number(s.totalAmount) || 0,
          paidAmount: Number(s.paidAmount) || 0,
        })),
        summary: {
          totalRevenue: Number(summaryData.totalRevenue) || 0,
          paidRevenue: Number(summaryData.paidRevenue) || 0,
          unpaidRevenue: Number(summaryData.unpaidRevenue) || 0,
          totalOrders: Number(summaryData.totalOrders) || 0,
        },
      },
    });

    response.headers.set("Cache-Control", "private, max-age=30");
    return response;
  } catch (error) {
    console.error("Admin Settlements GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
