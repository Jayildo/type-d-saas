import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";
import { z } from "zod";
import { checkRateLimit, writeLimiter } from "@/lib/rateLimit";

const notificationSchema = z.object({
  title: z.string().min(1, "제목을 입력해주세요.").max(100),
  message: z.string().min(1, "내용을 입력해주세요.").max(500),
  type: z
    .enum(["ORDER_STATUS", "PAYMENT", "STOCK", "SYSTEM", "GENERAL"])
    .optional(),
  userId: z.string().optional(),
});

// GET - Get user's notifications
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get("unreadOnly") === "true";

    const cacheKey = `notif:${session.user.id}:${unreadOnly}`;
    const cached = await cache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }

    const where: Record<string, unknown> = { userId: session.user.id };
    if (unreadOnly) where.isRead = false;

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.notification.count({
        where: { userId: session.user.id, isRead: false },
      }),
    ]);

    const responseData = {
      success: true,
      data: { notifications, unreadCount },
    };

    await cache.set(cacheKey, responseData, 25);
    return NextResponse.json(responseData);
  } catch (error) {
    console.error("Notifications GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST - Create notification (e.g., customer notifying admin of payment)
export async function POST(request: NextRequest) {
  try {
    const rateLimitResult = await checkRateLimit(request, writeLimiter);
    if (rateLimitResult) return rateLimitResult;

    const session = await auth();
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const result = notificationSchema.safeParse(body);

    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: firstIssue?.message ?? "입력값이 올바르지 않습니다.",
            issues: result.error.issues,
          },
        },
        { status: 400 }
      );
    }

    const { title, message, type } = result.data;

    // Find all admin users to notify
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
    });

    // Create notifications for all admins
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: type ?? "GENERAL",
          title,
          message,
        })),
      });

      // Invalidate notification cache for all notified admins
      await Promise.all(
        admins.flatMap((admin) => [
          cache.del(`notif:${admin.id}:true`),
          cache.del(`notif:${admin.id}:false`),
        ])
      );
    }

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Notifications POST error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PATCH - Mark notifications as read
export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { id, markAllRead } = body;

    if (markAllRead) {
      await prisma.notification.updateMany({
        where: { userId: session.user.id, isRead: false },
        data: { isRead: true },
      });
    } else if (id) {
      await prisma.notification.updateMany({
        where: { id, userId: session.user.id },
        data: { isRead: true },
      });
    }

    await Promise.all([
      cache.del(`notif:${session.user.id}:true`),
      cache.del(`notif:${session.user.id}:false`),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Notifications PATCH error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
