import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase, STORAGE_BUCKETS, type StorageBucket } from "@/lib/supabase";
import { checkRateLimit, uploadLimiter } from "@/lib/rateLimit";
import { auth } from "@/lib/auth";
import { logger } from "@/lib/logger";

function detectMimeFromBytes(buffer: ArrayBuffer): string | null {
  const bytes = new Uint8Array(buffer).slice(0, 12);
  // JPEG: FF D8 FF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return "image/png";
  // GIF: 47 49 46 38
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return "image/gif";
  // WebP: 52 49 46 46 ... 57 45 42 50
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json(
        { error: "인증이 필요합니다" },
        { status: 401 }
      );
    }

    const rateLimitResponse = await checkRateLimit(request, uploadLimiter);
    if (rateLimitResponse) return rateLimitResponse;

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const bucket = formData.get("bucket") as StorageBucket;
    const path = formData.get("path") as string;

    if (!file) {
      return NextResponse.json(
        { error: "파일이 필요합니다." },
        { status: 400 }
      );
    }

    if (!bucket || !Object.values(STORAGE_BUCKETS).includes(bucket)) {
      return NextResponse.json(
        { error: "유효하지 않은 버킷입니다." },
        { status: 400 }
      );
    }

    if (!path) {
      return NextResponse.json(
        { error: "경로가 필요합니다." },
        { status: 400 }
      );
    }

    // 파일 크기 체크 (10MB 제한)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: "파일 크기는 10MB 이하여야 합니다." },
        { status: 400 }
      );
    }

    // 이미지 파일 타입 체크
    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "이미지 파일만 업로드할 수 있습니다. (JPEG, PNG, GIF, WebP)" },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    // Path sanitization — prevent directory traversal and restrict characters
    const sanitizedPath = path
      .replace(/\.\./g, "")                     // prevent directory traversal
      .replace(/[^a-zA-Z0-9/_-]/g, "");         // allow only safe characters

    // Enforce user-prefixed path for non-admin users
    const userPrefix = session.user.id;
    const securePath =
      session.user.role === "ADMIN"
        ? sanitizedPath
        : `${userPrefix}/${sanitizedPath}`;

    // ArrayBuffer로 변환
    const arrayBuffer = await file.arrayBuffer();
    const buffer = new Uint8Array(arrayBuffer);

    // Magic bytes validation — reject files whose content doesn't match declared MIME type
    const detectedMime = detectMimeFromBytes(arrayBuffer);
    if (!detectedMime || detectedMime !== file.type) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_FILE",
            message: "파일 형식이 올바르지 않습니다.",
          },
        },
        { status: 400 }
      );
    }

    // Derive extension from detected MIME type (not client-declared)
    const MIME_TO_EXT: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/gif": "gif",
      "image/webp": "webp",
    };
    const fileExt = MIME_TO_EXT[detectedMime] || "bin";

    // 파일명 생성
    const fileName = `${securePath}/${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;

    // Supabase Storage에 업로드
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(fileName, buffer, {
        contentType: detectedMime,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      logger.error("Supabase upload error", { error: uploadError instanceof Error ? uploadError.message : String(uploadError) });
      return NextResponse.json(
        { error: "파일 업로드에 실패했습니다." },
        { status: 500 }
      );
    }

    // 공개 URL 가져오기
    const { data: { publicUrl } } = supabase.storage
      .from(bucket)
      .getPublicUrl(fileName);

    return NextResponse.json({
      url: publicUrl,
      fileName,
    });
  } catch (error) {
    logger.error("Upload API error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { error: "서버 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json(
        { error: "인증이 필요합니다" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const bucket = searchParams.get("bucket") as StorageBucket;
    const path = searchParams.get("path");

    if (!bucket || !Object.values(STORAGE_BUCKETS).includes(bucket)) {
      return NextResponse.json(
        { error: "유효하지 않은 버킷입니다." },
        { status: 400 }
      );
    }

    if (!path) {
      return NextResponse.json(
        { error: "경로가 필요합니다." },
        { status: 400 }
      );
    }

    // IDOR 방지: 비관리자는 자신의 파일만 삭제 가능
    if (session.user.role !== "ADMIN") {
      if (!path.startsWith(`${session.user.id}/`)) {
        return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
      }
    }

    const supabase = createServerSupabase();

    const { error } = await supabase.storage.from(bucket).remove([path]);

    if (error) {
      logger.error("Supabase delete error", { error: error instanceof Error ? error.message : String(error) });
      return NextResponse.json(
        { error: "파일 삭제에 실패했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Delete API error", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json(
      { error: "서버 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
