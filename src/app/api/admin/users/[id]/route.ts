import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// PATCH /api/admin/users/[id] - Update user role/status
export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (!hasPermission(session.user.role, PERMISSIONS.USER_EDIT)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "사용자 수정 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    const existingUser = await prisma.user.findUnique({ where: { id } });
    if (!existingUser) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "사용자를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // Prevent self-deactivation or self-role-change
    if (id === session.user.id) {
      if (body.isActive === false) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "자신의 계정을 비활성화할 수 없습니다." } },
          { status: 403 }
        );
      }
      if (body.role && body.role !== session.user.role) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "자신의 역할을 변경할 수 없습니다." } },
          { status: 403 }
        );
      }
    }

    // Role change requires special permission
    if (body.role && body.role !== existingUser.role) {
      if (!hasPermission(session.user.role, PERMISSIONS.USER_ROLE_CHANGE)) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "역할 변경 권한이 없습니다." } },
          { status: 403 }
        );
      }

      const validRoles = ["CUSTOMER", "WAREHOUSE", "ADMIN"];
      if (!validRoles.includes(body.role)) {
        return NextResponse.json(
          { success: false, error: { code: "VALIDATION_ERROR", message: "유효하지 않은 역할입니다." } },
          { status: 400 }
        );
      }
    }

    const updateData: Record<string, unknown> = {};
    if (body.role !== undefined) updateData.role = body.role;
    if (body.isActive !== undefined) updateData.isActive = body.isActive;

    const updatedUser = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        ...updatedUser,
        createdAt: updatedUser.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Admin Users PATCH error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// DELETE /api/admin/users/[id] - 사용자 소프트 삭제 (비활성화)
export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    if (!hasPermission(session.user.role, PERMISSIONS.USER_EDIT)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "사용자 수정 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (id === session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "자신의 계정을 삭제할 수 없습니다." } },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { id } });
    if (!existingUser) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "사용자를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    await prisma.user.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json({
      success: true,
      data: { id },
    });
  } catch (error) {
    console.error("Admin Users DELETE error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
