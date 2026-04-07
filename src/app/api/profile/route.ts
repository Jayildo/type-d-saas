import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";

// PATCH 프로필 업데이트 스키마 (phone, image, name)
const profilePatchSchema = z.object({
  name: z.string().trim().min(2, "이름은 2자 이상이어야 합니다.").max(50).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^01[016789]\d{7,8}$/, "유효한 전화번호를 입력해주세요.")
    .optional()
    .or(z.literal("")),
  image: z
    .string()
    .trim()
    .url("유효한 URL을 입력해주세요.")
    .max(500)
    .optional()
    .or(z.literal("")),
});

// GET /api/profile - 프로필 조회
export async function GET() {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        image: true,
        role: true,
        createdAt: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "사용자를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...user,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Profile GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PATCH /api/profile - 프로필 수정 (이름/전화번호/이미지)
export async function PATCH(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const result = profilePatchSchema.safeParse(body);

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

    const { name, phone, image } = result.data;
    const updateData: { name?: string; phone?: string; image?: string } = {};

    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone || null as unknown as string;
    if (image !== undefined) updateData.image = image || null as unknown as string;

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "수정할 내용이 없습니다." } },
        { status: 400 }
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        image: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        ...updatedUser,
        createdAt: updatedUser.createdAt.toISOString(),
      },
      message: "프로필이 수정되었습니다.",
    });
  } catch (error) {
    console.error("Profile PATCH error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PUT /api/profile - 프로필 수정
export async function PUT(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { name, phone, image, currentPassword, newPassword } = body;

    // 업데이트할 데이터
    const updateData: { name?: string; phone?: string; image?: string; password?: string } = {};

    if (name !== undefined) {
      if (!name || name.length < 2) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "이름은 2자 이상이어야 합니다." } },
          { status: 400 }
        );
      }
      updateData.name = name;
    }

    if (phone !== undefined) {
      updateData.phone = phone;
    }

    if (image !== undefined) {
      updateData.image = image;
    }

    // 비밀번호 변경 요청인 경우
    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "현재 비밀번호를 입력해주세요." } },
          { status: 400 }
        );
      }

      // 현재 사용자 조회 (비밀번호 포함)
      const user = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { password: true },
      });

      if (!user) {
        return NextResponse.json(
          { success: false, error: { code: "NOT_FOUND", message: "사용자를 찾을 수 없습니다." } },
          { status: 404 }
        );
      }

      // 현재 비밀번호 확인
      const isValidPassword = await bcrypt.compare(currentPassword, user.password);
      if (!isValidPassword) {
        return NextResponse.json(
          { success: false, error: { code: "INVALID_PASSWORD", message: "현재 비밀번호가 일치하지 않습니다." } },
          { status: 400 }
        );
      }

      // 새 비밀번호 검증
      if (newPassword.length < 8) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "새 비밀번호는 8자 이상이어야 합니다." } },
          { status: 400 }
        );
      }

      // 새 비밀번호 해시
      updateData.password = await bcrypt.hash(newPassword, 12);
    }

    // 업데이트할 내용이 없는 경우
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "수정할 내용이 없습니다." } },
        { status: 400 }
      );
    }

    // 프로필 업데이트
    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        image: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        ...updatedUser,
        createdAt: updatedUser.createdAt.toISOString(),
      },
      message: newPassword ? "프로필과 비밀번호가 수정되었습니다." : "프로필이 수정되었습니다.",
    });
  } catch (error) {
    console.error("Profile PUT error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
