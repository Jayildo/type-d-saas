import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Type D - 중국 배송대행 플랫폼";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)",
          fontFamily: "sans-serif",
        }}
      >
        {/* Logo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            marginBottom: 40,
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              background: "#3b82f6",
              borderRadius: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontSize: 36,
              fontWeight: 700,
            }}
          >
            T
          </div>
          <span
            style={{
              color: "white",
              fontSize: 48,
              fontWeight: 700,
            }}
          >
            Type D
          </span>
        </div>

        {/* Title */}
        <div
          style={{
            color: "white",
            fontSize: 56,
            fontWeight: 700,
            textAlign: "center",
            lineHeight: 1.2,
            marginBottom: 20,
          }}
        >
          중국에서 한국까지
        </div>
        <div
          style={{
            color: "white",
            fontSize: 56,
            fontWeight: 700,
            textAlign: "center",
            lineHeight: 1.2,
            marginBottom: 30,
          }}
        >
          배송의 모든 것
        </div>

        {/* Subtitle */}
        <div
          style={{
            color: "#94a3b8",
            fontSize: 24,
            textAlign: "center",
          }}
        >
          배송대행 · 구매대행 · 재고관리 · 실시간 추적
        </div>
      </div>
    ),
    { ...size }
  );
}
