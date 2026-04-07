import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateInvoiceNumber } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { z } from "zod";

const storageInvoiceSchema = z.object({
  userId: z.string().min(1, "고객 ID를 입력해주세요"),
  billingPeriodStart: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "유효하지 않은 시작일입니다",
  }),
  billingPeriodEnd: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: "유효하지 않은 종료일입니다",
  }),
}).refine((data) => new Date(data.billingPeriodStart) < new Date(data.billingPeriodEnd), {
  message: "시작일은 종료일보다 이전이어야 합니다",
});

const RATE_PER_CBM_PER_DAY = 500; // KRW

// GET /api/storage-invoices - 청구서 목록 조회
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const userRole = session.user.role;
    const canViewAll = hasPermission(userRole, PERMISSIONS.STORAGE_INVOICE_VIEW_ALL);

    const where: Record<string, unknown> = {};

    if (!canViewAll) {
      where.userId = session.user.id;
    } else {
      const requestedUserId = searchParams.get("userId");
      if (requestedUserId) {
        where.userId = requestedUserId;
      }
    }

    const [invoices, total] = await Promise.all([
      prisma.storageInvoice.findMany({
        where,
        include: {
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.storageInvoice.count({ where }),
    ]);

    const formattedInvoices = invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      userId: inv.userId,
      user: inv.user,
      billingPeriodStart: inv.billingPeriodStart.toISOString(),
      billingPeriodEnd: inv.billingPeriodEnd.toISOString(),
      totalCBM: Number(inv.totalCBM),
      totalBoxes: inv.totalBoxes,
      ratePerCBM: Number(inv.ratePerCBM),
      ratePerBox: Number(inv.ratePerBox),
      subtotal: Number(inv.subtotal),
      discount: Number(inv.discount),
      totalAmount: Number(inv.totalAmount),
      status: inv.status,
      paidAt: inv.paidAt?.toISOString() || null,
      createdAt: inv.createdAt.toISOString(),
    }));

    return NextResponse.json({
      success: true,
      data: formattedInvoices,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("StorageInvoices GET error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/storage-invoices - 청구서 생성 (Admin only)
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    if (!hasPermission(userRole, PERMISSIONS.STORAGE_INVOICE_GENERATE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "청구서 생성 권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = storageInvoiceSchema.safeParse(body);

    if (!parsed.success) {
      const firstError = parsed.error.issues[0];
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: firstError?.message || "유효성 검사 오류" } },
        { status: 400 }
      );
    }

    const { userId, billingPeriodStart, billingPeriodEnd } = parsed.data;
    const startDate = new Date(billingPeriodStart);
    const endDate = new Date(billingPeriodEnd);

    // 대상 사용자 확인
    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "사용자를 찾을 수 없습니다." } },
        { status: 404 }
      );
    }

    // 해당 기간에 보관 중이던 재고를 배치로 조회하여 보관료 계산
    const stockWhere = {
      userId,
      storedAt: { lte: endDate },
      totalQty: { gt: 0 },
    };

    const stockCount = await prisma.stock.count({ where: stockWhere });

    let totalCBM = 0;
    let totalFee = 0;
    let totalBoxes = 0;
    const BATCH_SIZE = 500;

    for (let skip = 0; skip < stockCount; skip += BATCH_SIZE) {
      const batch = await prisma.stock.findMany({
        where: stockWhere,
        include: {
          product: {
            select: {
              width: true,
              height: true,
              depth: true,
            },
          },
        },
        skip,
        take: BATCH_SIZE,
      });

      totalBoxes += batch.length;

      for (const stock of batch) {
        const effectiveStart = stock.storedAt > startDate ? stock.storedAt : startDate;
        const days = Math.ceil(
          (endDate.getTime() - effectiveStart.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (days <= 0) continue;

        const width = stock.product.width ? Number(stock.product.width) : 0;
        const height = stock.product.height ? Number(stock.product.height) : 0;
        const depth = stock.product.depth ? Number(stock.product.depth) : 0;

        const cbmPerItem =
          width > 0 && height > 0 && depth > 0
            ? (width * height * depth) / 1_000_000
            : 0.01;

        const stockCBM = cbmPerItem * stock.totalQty;
        totalCBM += stockCBM;
        totalFee += Math.round(days * stockCBM * RATE_PER_CBM_PER_DAY);
      }
    }

    // 청구번호 생성: INV-YYMMDD-XXXX
    const invoiceNumber = generateInvoiceNumber();
    const roundedCBM = Math.round(totalCBM * 10000) / 10000;

    const invoice = await prisma.storageInvoice.create({
      data: {
        invoiceNumber,
        userId,
        billingPeriodStart: startDate,
        billingPeriodEnd: endDate,
        totalCBM: roundedCBM,
        totalBoxes,
        ratePerCBM: RATE_PER_CBM_PER_DAY,
        ratePerBox: 0,
        subtotal: totalFee,
        discount: 0,
        totalAmount: totalFee,
        status: "PENDING",
      },
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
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
          totalAmount: Number(invoice.totalAmount),
          status: invoice.status,
          createdAt: invoice.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("StorageInvoices POST error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
