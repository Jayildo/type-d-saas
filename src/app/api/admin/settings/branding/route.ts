import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getSiteConfig, updateSiteConfig, type SiteConfig } from "@/lib/site-config";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: { message: "권한이 없습니다." } }, { status: 403 });
    }

    const config = await getSiteConfig();
    return NextResponse.json({ success: true, data: config });
  } catch (error) {
    console.error("[GET /api/admin/settings/branding]", error);
    return NextResponse.json({ success: false, error: { message: "서버 오류가 발생했습니다." } }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: { message: "권한이 없습니다." } }, { status: 403 });
    }

    const body = await req.json();
    const allowedKeys: (keyof SiteConfig)[] = [
      "siteName",
      "siteDescription",
      "siteTagline",
      "siteLogoUrl",
      "siteLogoInitial",
      "siteContactEmail",
      "siteContactPhone",
      "siteCopyright",
      "siteThemePreset",
    ];

    const updates: Partial<SiteConfig> = {};
    for (const key of allowedKeys) {
      if (body[key] !== undefined) {
        updates[key] = String(body[key]);
      }
    }

    const updatedConfig = await updateSiteConfig(updates);
    return NextResponse.json({ success: true, data: updatedConfig });
  } catch (error) {
    console.error("[PUT /api/admin/settings/branding]", error);
    return NextResponse.json({ success: false, error: { message: "서버 오류가 발생했습니다." } }, { status: 500 });
  }
}
