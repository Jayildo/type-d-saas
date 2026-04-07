import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "관리자 권한이 필요합니다." } },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50")));
    const userId = searchParams.get("userId");
    const action = searchParams.get("action");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (dateFrom) dateFilter.gte = new Date(dateFrom);
    if (dateTo) dateFilter.lte = new Date(dateTo);
    const hasDateFilter = Object.keys(dateFilter).length > 0;

    const results: Array<{
      id: string;
      type: "order" | "outbound";
      entityId: string;
      entityLabel: string;
      fromStatus: string | null | undefined;
      toStatus: string;
      changedBy: string | null;
      note: string | null | undefined;
      createdAt: Date;
    }> = [];

    // Order status changes
    if (!action || action === "order") {
      const orderHistory = await prisma.orderStatusHistory.findMany({
        where: {
          ...(userId ? { changedBy: { equals: userId } } : {}),
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        include: {
          order: { select: { orderNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit * 2,
      });

      results.push(
        ...orderHistory.map((h) => ({
          id: h.id,
          type: "order" as const,
          entityId: h.orderId,
          entityLabel: h.order.orderNumber,
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          changedBy: h.changedBy,
          note: h.note,
          createdAt: h.createdAt,
        }))
      );
    }

    // Outbound status changes
    if (!action || action === "outbound") {
      const outboundHistory = await prisma.outboundStatusHistory.findMany({
        where: {
          ...(userId ? { changedBy: { equals: userId } } : {}),
          ...(hasDateFilter ? { createdAt: dateFilter } : {}),
        },
        include: {
          outboundRequest: { select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit * 2,
      });

      results.push(
        ...outboundHistory.map((h) => ({
          id: h.id,
          type: "outbound" as const,
          entityId: h.outboundRequestId,
          entityLabel: h.outboundRequestId.slice(0, 8),
          fromStatus: h.fromStatus,
          toStatus: h.toStatus,
          changedBy: h.changedBy,
          note: h.note,
          createdAt: h.createdAt,
        }))
      );
    }

    // Sort merged results by createdAt desc
    results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Get true total counts via separate DB queries (fixes incorrect in-memory pagination total)
    const sharedWhere = {
      ...(userId ? { changedBy: { equals: userId } } : {}),
      ...(hasDateFilter ? { createdAt: dateFilter } : {}),
    };

    const [orderCount, outboundCount] = await Promise.all([
      (!action || action === "order")
        ? prisma.orderStatusHistory.count({ where: sharedWhere })
        : Promise.resolve(0),
      (!action || action === "outbound")
        ? prisma.outboundStatusHistory.count({ where: sharedWhere })
        : Promise.resolve(0),
    ]);
    const total = orderCount + outboundCount;

    const paged = results.slice((page - 1) * limit, page * limit);

    // Resolve changedBy user names
    const userIds = [...new Set(paged.map((r) => r.changedBy).filter((id): id is string => Boolean(id)))];
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    const data = paged.map((r) => ({
      ...r,
      changedByUser: r.changedBy
        ? (userMap.get(r.changedBy) || { id: r.changedBy, name: "알 수 없음", email: "" })
        : { id: "", name: "시스템", email: "" },
    }));

    return NextResponse.json({
      success: true,
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("Admin audit-log error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
