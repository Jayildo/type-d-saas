import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";
import { authLimiter, checkRateLimitStrict } from "@/lib/rateLimit";
import { sendPasswordResetEmail } from "@/lib/email";
import crypto from "crypto";
import { z } from "zod";

const schema = z.object({
  email: z.string().email("올바른 이메일 형식이 아닙니다."),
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

    const { email } = validated.data;

    // Check user exists (but always return success for security)
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      // Generate token
      const token = crypto.randomBytes(32).toString("hex");

      // Store in Redis with 1 hour TTL
      await cache.set(`reset:${token}`, email, 3600);

      // Send email
      try {
        await sendPasswordResetEmail(email, token);
      } catch (emailError) {
        console.error("Failed to send reset email:", emailError);
      }
    }

    // Always return success (security: don't reveal if email exists)
    return NextResponse.json({
      success: true,
      message: "비밀번호 재설정 링크가 이메일로 발송되었습니다.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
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
