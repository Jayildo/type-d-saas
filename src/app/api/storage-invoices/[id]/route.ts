import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

// GET /api/storage-invoices/[id] - 청구서 상세 조회
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { id } = await params;
    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.STORAGE_INVOICE_VIEW_ALL);

    const invoice = await prisma.storageInvoice.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "청구서를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 본인 청구서이거나 전체 조회 권한이 있어야 함
    if (!canViewAll && invoice.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "해당 청구서를 조회할 권한이 없습니다." } },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        userId: invoice.userId,
        user: invoice.user,
        billingPeriodStart: invoice.billingPeriodStart.toISOString(),
        billingPeriodEnd: invoice.billingPeriodEnd.toISOString(),
        totalCBM: Number(invoice.totalCBM),
        totalBoxes: invoice.totalBoxes,
        ratePerCBM: Number(invoice.ratePerCBM),
        ratePerBox: Number(invoice.ratePerBox),
        subtotal: Number(invoice.subtotal),
        discount: Number(invoice.discount),
        totalAmount: Number(invoice.totalAmount),
        status: invoice.status,
        paidAt: invoice.paidAt?.toISOString() || null,
        createdAt: invoice.createdAt.toISOString(),
        updatedAt: invoice.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("StorageInvoice GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// PATCH /api/storage-invoices/[id] - 결제 상태 업데이트 (Admin only)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { id } = await params;
    const userRole = session.user.role;

    if (!hasPermission(userRole, PERMISSIONS.STORAGE_INVOICE_GENERATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "청구서 수정 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { status } = body;

    if (!status || !["COMPLETED", "CANCELLED"].includes(status)) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "상태는 COMPLETED 또는 CANCELLED만 가능합니다." } },
        { status: 400 }
      );
    }

    const invoice = await prisma.storageInvoice.findUnique({
      where: { id },
    });

    if (!invoice) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "청구서를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    const updateData: Record<string, unknown> = { status };
    if (status === "COMPLETED") {
      updateData.paidAt = new Date();
    }

    const updated = await prisma.storageInvoice.update({
      where: { id },
      data: updateData,
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        invoiceNumber: updated.invoiceNumber,
        status: updated.status,
        paidAt: updated.paidAt?.toISOString() || null,
        totalAmount: Number(updated.totalAmount),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("StorageInvoice PATCH error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
