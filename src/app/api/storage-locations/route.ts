import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { z } from "zod";

const storageLocationSchema = z.object({
  warehouseId: z.string().min(1, "창고를 선택해주세요."),
  zone: z.string().min(1, "구역을 입력해주세요.").max(2),
  aisle: z.string().min(1, "통로를 입력해주세요.").max(2),
  rack: z.string().min(1, "랙을 입력해주세요.").max(2),
  level: z.string().min(1, "층을 입력해주세요.").max(2),
  maxCBM: z.number().positive().optional(),
});

// GET /api/storage-locations - 보관 위치 목록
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
    const warehouseId = searchParams.get("warehouseId") || "";
    const zone = searchParams.get("zone") || "";
    const isActive = searchParams.get("isActive");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "100");

    const where: Record<string, unknown> = {};

    if (warehouseId) {
      where.warehouseId = warehouseId;
    }

    if (zone) {
      where.zone = zone;
    }

    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true";
    }

    const skip = (page - 1) * limit;

    const [locations, total] = await Promise.all([
      prisma.storageLocation.findMany({
        where,
        include: {
          warehouse: {
            select: {
              id: true,
              name: true,
              code: true,
              location: true,
            },
          },
          _count: {
            select: {
              stocks: true,
            },
          },
        },
        orderBy: [{ zone: "asc" }, { aisle: "asc" }, { rack: "asc" }, { level: "asc" }],
        skip,
        take: limit,
      }),
      prisma.storageLocation.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: locations.map((loc) => ({
        id: loc.id,
        warehouse: loc.warehouse,
        zone: loc.zone,
        aisle: loc.aisle,
        rack: loc.rack,
        level: loc.level,
        code: loc.code,
        maxCBM: loc.maxCBM ? Number(loc.maxCBM) : null,
        currentCBM: loc.currentCBM ? Number(loc.currentCBM) : null,
        isActive: loc.isActive,
        stockCount: loc._count.stocks,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Storage locations list error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}

// POST /api/storage-locations - 보관 위치 생성
export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
        { status: 401 }
      );
    }

    const userRole = session.user.role;
    if (!hasPermission(userRole, PERMISSIONS.LOCATION_MANAGE)) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "권한이 없습니다." } },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validatedData = storageLocationSchema.safeParse(body);

    if (!validatedData.success) {
      const firstError = validatedData.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          error: { code: "VALIDATION_ERROR", message: firstError?.message || "유효성 검사 오류" },
        },
        { status: 400 }
      );
    }

    const data = validatedData.data;

    // 창고 확인
    const warehouse = await prisma.warehouse.findUnique({
      where: { id: data.warehouseId },
    });

    if (!warehouse) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "창고를 찾을 수 없습니다." } },
        { status: 400 }
      );
    }

    // 코드 생성: A-01-02-3 형식
    const code = `${data.zone}-${data.aisle}-${data.rack}-${data.level}`;

    // 중복 확인
    const existing = await prisma.storageLocation.findUnique({
      where: { code },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: { code: "DUPLICATE", message: "이미 존재하는 보관 위치입니다." } },
        { status: 400 }
      );
    }

    const location = await prisma.storageLocation.create({
      data: {
        warehouseId: data.warehouseId,
        zone: data.zone,
        aisle: data.aisle,
        rack: data.rack,
        level: data.level,
        code,
        maxCBM: data.maxCBM || null,
        currentCBM: 0,
        isActive: true,
      },
      include: {
        warehouse: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        id: location.id,
        warehouse: location.warehouse,
        zone: location.zone,
        aisle: location.aisle,
        rack: location.rack,
        level: location.level,
        code: location.code,
        maxCBM: location.maxCBM ? Number(location.maxCBM) : null,
        currentCBM: location.currentCBM ? Number(location.currentCBM) : null,
        isActive: location.isActive,
      },
    });
  } catch (error) {
    console.error("Storage location create error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "서버 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
