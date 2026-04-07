import { NextResponse } from "next/server";
import { getSiteConfig } from "@/lib/site-config";

export async function GET() {
  try {
    const config = await getSiteConfig();
    return NextResponse.json(
      { success: true, data: config },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (error) {
    console.error("[GET /api/site-config]", error);
    return NextResponse.json({ success: false, error: { message: "서버 오류가 발생했습니다." } }, { status: 500 });
  }
}
