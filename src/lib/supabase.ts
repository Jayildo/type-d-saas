import { createClient } from "@supabase/supabase-js";

// Supabase 클라이언트 설정
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// 클라이언트 측 Supabase 인스턴스 (공개 작업용)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// 서버 측 Supabase 인스턴스 (관리자 권한 작업용)
export function createServerSupabase() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

// Storage 버킷 이름
export const STORAGE_BUCKETS = {
  INSPECTION_PHOTOS: "inspection-photos", // 검수 사진
  PACKING_PHOTOS: "packing-photos", // 포장 사진
  PRODUCT_IMAGES: "product-images", // 상품 이미지
} as const;

export type StorageBucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

/**
 * 파일 업로드 함수
 */
export async function uploadFile(
  bucket: StorageBucket,
  file: File,
  path: string
): Promise<{ url: string; error: Error | null }> {
  try {
    const fileExt = file.name.split(".").pop();
    const fileName = `${path}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(fileName, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      throw uploadError;
    }

    // 공개 URL 가져오기
    const {
      data: { publicUrl },
    } = supabase.storage.from(bucket).getPublicUrl(fileName);

    return { url: publicUrl, error: null };
  } catch (error) {
    console.error("File upload error:", error);
    return { url: "", error: error as Error };
  }
}

/**
 * 여러 파일 업로드 함수
 */
export async function uploadFiles(
  bucket: StorageBucket,
  files: File[],
  basePath: string
): Promise<{ urls: string[]; errors: Error[] }> {
  const results = await Promise.all(
    files.map((file) => uploadFile(bucket, file, basePath))
  );

  const urls = results.filter((r) => r.url).map((r) => r.url);
  const errors = results.filter((r) => r.error).map((r) => r.error!);

  return { urls, errors };
}

/**
 * 파일 삭제 함수
 */
export async function deleteFile(
  bucket: StorageBucket,
  path: string
): Promise<{ success: boolean; error: Error | null }> {
  try {
    const { error } = await supabase.storage.from(bucket).remove([path]);

    if (error) {
      throw error;
    }

    return { success: true, error: null };
  } catch (error) {
    console.error("File delete error:", error);
    return { success: false, error: error as Error };
  }
}

/**
 * 여러 파일 삭제 함수
 */
export async function deleteFiles(
  bucket: StorageBucket,
  paths: string[]
): Promise<{ success: boolean; error: Error | null }> {
  try {
    const { error } = await supabase.storage.from(bucket).remove(paths);

    if (error) {
      throw error;
    }

    return { success: true, error: null };
  } catch (error) {
    console.error("Files delete error:", error);
    return { success: false, error: error as Error };
  }
}

/**
 * 특정 폴더 내 파일 목록 조회
 */
export async function listFiles(
  bucket: StorageBucket,
  folder: string
): Promise<{ files: string[]; error: Error | null }> {
  try {
    const { data, error } = await supabase.storage.from(bucket).list(folder);

    if (error) {
      throw error;
    }

    const files = data?.map((file) => `${folder}/${file.name}`) || [];
    return { files, error: null };
  } catch (error) {
    console.error("List files error:", error);
    return { files: [], error: error as Error };
  }
}

/**
 * 서명된 URL 생성 (비공개 파일용)
 */
export async function getSignedUrl(
  bucket: StorageBucket,
  path: string,
  expiresIn: number = 3600
): Promise<{ url: string; error: Error | null }> {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresIn);

    if (error) {
      throw error;
    }

    return { url: data.signedUrl, error: null };
  } catch (error) {
    console.error("Get signed URL error:", error);
    return { url: "", error: error as Error };
  }
}

/**
 * 파일 URL에서 경로 추출
 */
export function extractPathFromUrl(url: string, bucket: StorageBucket): string {
  const baseUrl = `${supabaseUrl}/storage/v1/object/public/${bucket}/`;
  return url.replace(baseUrl, "");
}
