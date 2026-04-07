import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "로그인이 필요합니다." } },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const keyword = searchParams.get("keyword");
  const page = searchParams.get("page") || "1";

  if (!keyword || keyword.length < 2) {
    return NextResponse.json(
      { success: false, error: { code: "BAD_REQUEST", message: "검색어는 2자 이상 입력해주세요." } },
      { status: 400 }
    );
  }

  const apiKey = process.env.JUSO_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { success: false, error: { code: "CONFIG_ERROR", message: "주소 검색 API 키가 설정되지 않았습니다. 관리자에게 문의하세요." } },
      { status: 503 }
    );
  }

  try {
    const url = `https://business.juso.go.kr/addrlink/addrLinkApi.do?currentPage=${page}&countPerPage=10&keyword=${encodeURIComponent(keyword)}&confmKey=${apiKey}&resultType=json`;
    const res = await fetch(url);
    const json = await res.json();
    const results = json.results;

    if (results.common.errorCode !== "0") {
      return NextResponse.json(
        { success: false, error: { code: "JUSO_API_ERROR", message: results.common.errorMessage || "주소 검색 중 오류가 발생했습니다." } },
        { status: 500 }
      );
    }

    const data =
      results.juso?.map((j: Record<string, string>) => ({
        roadAddr: j.roadAddr,
        jibunAddr: j.jibunAddr,
        zipNo: j.zipNo,
        bdNm: j.bdNm,
      })) || [];

    return NextResponse.json({
      success: true,
      data,
      meta: { totalCount: parseInt(results.common.totalCount, 10) },
    });
  } catch (error) {
    console.error("Juso API error:", error);
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message: "주소 검색 중 오류가 발생했습니다." } },
      { status: 500 }
    );
  }
}
