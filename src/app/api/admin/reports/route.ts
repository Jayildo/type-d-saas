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

    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const [
      thisMonthOrders,
      lastMonthOrders,
      newCustomers,
      lastMonthNewCustomers,
      outbounds,
      statusDistribution,
    ] = await Promise.all([
      prisma.order.aggregate({
        where: { createdAt: { gte: thisMonthStart } },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
      prisma.order.aggregate({
        where: { createdAt: { gte: lastMonthStart, lte: lastMonthEnd } },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
      prisma.user.count({
        where: { createdAt: { gte: thisMonthStart }, role: "CUSTOMER" },
      }),
      prisma.user.count({
        where: { createdAt: { gte: lastMonthStart, lte: lastMonthEnd }, role: "CUSTOMER" },
      }),
      prisma.outboundRequest.count({
        where: { createdAt: { gte: thisMonthStart } },
      }),
      prisma.order.groupBy({
        by: ["status"],
        _count: { id: true },
      }),
    ]);

    // Calculate change percentages
    const thisRevenue = Number(thisMonthOrders._sum.totalAmount || 0);
    const lastRevenue = Number(lastMonthOrders._sum.totalAmount || 0);
    const revenueChange = lastRevenue > 0
      ? Math.round(((thisRevenue - lastRevenue) / lastRevenue) * 100)
      : 0;

    const thisOrderCount = thisMonthOrders._count.id;
    const lastOrderCount = lastMonthOrders._count.id;
    const orderChange = lastOrderCount > 0
      ? Math.round(((thisOrderCount - lastOrderCount) / lastOrderCount) * 100)
      : 0;

    const customerChange = lastMonthNewCustomers > 0
      ? Math.round(((newCustomers - lastMonthNewCustomers) / lastMonthNewCustomers) * 100)
      : 0;

    const response = NextResponse.json({
      success: true,
      data: {
        summary: {
          totalRevenue: thisRevenue,
          revenueChange,
          totalOrders: thisOrderCount,
          orderChange,
          newCustomers,
          customerChange,
          totalOutbounds: outbounds,
        },
        statusDistribution: statusDistribution.map((s) => ({
          status: s.status,
          count: s._count.id,
        })),
      },
    });

    response.headers.set("Cache-Control", "private, max-age=60");
    return response;
  } catch (error) {
    console.error("Admin Reports GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
