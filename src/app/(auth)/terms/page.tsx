"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ui";
import { useSiteConfig } from "@/hooks/useSiteConfig";

export default function TermsPage() {
  const { siteConfig } = useSiteConfig();
  return (
    <div className="relative min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/register" className="inline-block">
            <div className="mx-auto w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold text-2xl">T</span>
            </div>
          </Link>
          <h1 className="mt-4 text-3xl font-bold text-gray-900">이용약관</h1>
          <p className="mt-2 text-sm text-gray-600">{siteConfig.siteName} 서비스 이용약관</p>
        </div>

        {/* Content */}
        <div className="bg-white py-8 px-6 shadow-lg rounded-xl">
          <div className="prose prose-gray max-w-none">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">제1조 (목적)</h2>
            <p className="text-gray-600 mb-6">
              이 약관은 {siteConfig.siteName}(이하 &quot;회사&quot;)가 제공하는 중국 배송대행 서비스(이하 &quot;서비스&quot;)의
              이용조건 및 절차, 회사와 회원 간의 권리, 의무 및 책임사항 등을 규정함을 목적으로 합니다.
            </p>

            <h2 className="text-xl font-semibold text-gray-900 mb-4">제2조 (정의)</h2>
            <p className="text-gray-600 mb-6">
              1. &quot;서비스&quot;란 회사가 제공하는 중국 배송대행 관련 모든 서비스를 의미합니다.<br />
              2. &quot;회원&quot;이란 회사와 서비스 이용계약을 체결하고 회원 아이디를 부여받은 자를 의미합니다.<br />
              3. &quot;아이디&quot;란 회원의 식별과 서비스 이용을 위하여 회원이 설정하고 회사가 승인한 이메일 주소를 의미합니다.
            </p>

            <h2 className="text-xl font-semibold text-gray-900 mb-4">제3조 (약관의 효력 및 변경)</h2>
            <p className="text-gray-600 mb-6">
              1. 이 약관은 서비스를 이용하고자 하는 모든 회원에게 적용됩니다.<br />
              2. 회사는 필요한 경우 관련 법령을 위배하지 않는 범위에서 이 약관을 변경할 수 있습니다.<br />
              3. 변경된 약관은 웹사이트에 공지함으로써 효력이 발생합니다.
            </p>

            <h2 className="text-xl font-semibold text-gray-900 mb-4">제4조 (서비스의 제공)</h2>
            <p className="text-gray-600 mb-6">
              회사는 다음과 같은 서비스를 제공합니다:<br />
              1. 중국 상품 구매대행 서비스<br />
              2. 중국 → 한국 배송대행 서비스<br />
              3. 상품 검수 및 포장 서비스<br />
              4. 기타 회사가 정하는 서비스
            </p>

            <div className="mt-8 pt-6 border-t border-gray-200">
              <p className="text-sm text-gray-500">
                본 약관은 2024년 1월 1일부터 시행됩니다.
              </p>
            </div>
          </div>

          <div className="mt-8 text-center">
            <Link
              href="/register"
              className="inline-flex items-center text-blue-600 hover:text-blue-500 font-medium"
            >
              ← 회원가입으로 돌아가기
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
