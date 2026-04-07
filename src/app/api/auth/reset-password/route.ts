import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";
import { authLimiter, checkRateLimitStrict } from "@/lib/rateLimit";
import bcrypt from "bcryptjs";
import { z } from "zod";

const schema = z
  .object({
    token: z.string().min(1, "토큰이 필요합니다."),
    email: z.string().email("올바른 이메일 형식이 아닙니다."),
    newPassword: z.string().min(8, "비밀번호는 8자 이상이어야 합니다."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "비밀번호가 일치하지 않습니다.",
    path: ["confirmPassword"],
  });

export async function POST(request: NextRequest) {
  const rateLimitResponse = await checkRateLimitStrict(request, authLimiter);
  if (rateLimitResponse) return rateLimitResponse;

  try {
    const body = await request.json();
    const validated = schema.safeParse(body);

    if (!validated.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message:
              validated.error.issues[0]?.message || "유효성 검사 오류",
          },
        },
        { status: 400 }
      );
    }

    const { token, email, newPassword } = validated.data;

    // Verify token in Redis
    const storedEmail = await cache.get<string>(`reset:${token}`);
    if (!storedEmail || storedEmail !== email) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_TOKEN",
            message: "유효하지 않거나 만료된 토큰입니다.",
          },
        },
        { status: 400 }
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // Delete token from Redis first (prevent replay attacks)
    await cache.del(`reset:${token}`);

    // Update user password
    await prisma.user.update({
      where: { email },
      data: { password: hashedPassword },
    });

    return NextResponse.json({
      success: true,
      message: "비밀번호가 성공적으로 변경되었습니다.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "서버 오류가 발생했습니다.",
        },
      },
      { status: 500 }
    );
  }
}
