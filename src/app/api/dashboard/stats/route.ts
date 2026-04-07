import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// GET /api/dashboard/stats - 고객 대시보드 통계
export async function GET() {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    // 이번 달 시작일
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const SHIPPING_IN_PROGRESS = new Set([
      "REGISTERED", "INBOUND_WAITING", "INSPECTING", "INSPECTED",
      "PARTIAL_ISSUE", "PAYMENT_PENDING", "PAYMENT_COMPLETED", "PACKING",
    ]);
    const SHIPPING_COMPLETED = new Set(["SHIPPED", "DELIVERED"]);
    const PURCHASE_IN_PROGRESS = new Set([
      "REQUESTED", "ACCEPTED", "PAYMENT_WAITING", "PAYMENT_COMPLETED", "PURCHASING", "CN_SHIPPING",
    ]);
    const PURCHASE_COMPLETED = new Set(["ARRIVED_WAREHOUSE", "COMPLETED"]);

    // 병렬로 통계 조회 — groupBy로 count 쿼리 4개 통합, 총 6개 쿼리
    const [
      shippingGroupBy,
      orderMonthly,
      orderSpending,
      purchaseGroupBy,
      purchaseMonthly,
      purchaseSpending,
    ] = await Promise.all([
      // 배송 주문 상태별 카운트 (전체 count, 진행중, 완료를 한 번에 계산)
      prisma.order.groupBy({
        by: ['status'],
        where: { userId },
        _count: true,
      }),
      // 이번 달 배송 주문 수
      prisma.order.count({
        where: { userId, createdAt: { gte: monthStart } },
      }),
      // 이번 달 배송 결제 금액
      prisma.order.aggregate({
        where: { userId, paidAt: { gte: monthStart }, totalAmount: { not: null } },
        _sum: { totalAmount: true },
      }),
      // 구매 주문 상태별 카운트 (전체 count, 진행중, 완료를 한 번에 계산)
      prisma.purchaseOrder.groupBy({
        by: ['status'],
        where: { userId },
        _count: true,
      }),
      // 이번 달 구매대행 수
      prisma.purchaseOrder.count({
        where: { userId, createdAt: { gte: monthStart } },
      }),
      // 이번 달 구매대행 결제 금액
      prisma.purchaseOrder.aggregate({
        where: { userId, paidAt: { gte: monthStart }, totalAmountKRW: { not: null } },
        _sum: { totalAmountKRW: true },
      }),
    ]);

    // 상태별 카운트를 Record로 변환하고 파생 통계 계산
    const shippingByStatus: Record<string, number> = {};
    let orderTotal = 0;
    let orderInProgress = 0;
    let orderCompleted = 0;
    for (const g of shippingGroupBy) {
      shippingByStatus[g.status] = g._count;
      orderTotal += g._count;
      if (SHIPPING_IN_PROGRESS.has(g.status)) orderInProgress += g._count;
      if (SHIPPING_COMPLETED.has(g.status)) orderCompleted += g._count;
    }

    const purchaseByStatus: Record<string, number> = {};
    let purchaseTotal = 0;
    let purchaseInProgress = 0;
    let purchaseCompleted = 0;
    for (const g of purchaseGroupBy) {
      purchaseByStatus[g.status] = g._count;
      purchaseTotal += g._count;
      if (PURCHASE_IN_PROGRESS.has(g.status)) purchaseInProgress += g._count;
      if (PURCHASE_COMPLETED.has(g.status)) purchaseCompleted += g._count;
    }

    // 배송 + 구매대행 통합 합산
    const totalOrders = orderTotal + purchaseTotal;
    const inProgressOrders = orderInProgress + purchaseInProgress;
    const completedOrders = orderCompleted + purchaseCompleted;
    const monthlyOrders = orderMonthly + purchaseMonthly;
    const monthlySpendingTotal =
      (orderSpending._sum.totalAmount ? Number(orderSpending._sum.totalAmount) : 0) +
      (purchaseSpending._sum.totalAmountKRW ? Number(purchaseSpending._sum.totalAmountKRW) : 0);

    return NextResponse.json({
      success: true,
      data: {
        totalOrders,
        inProgressOrders,
        completedOrders,
        monthlyOrders,
        monthlySpending: monthlySpendingTotal,
        shippingByStatus,
        purchaseByStatus,
      },
    }, {
      headers: { 'Cache-Control': 'private, max-age=30, stale-while-revalidate=60' },
    });
  } catch (error) {
    console.error("Dashboard Stats GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
