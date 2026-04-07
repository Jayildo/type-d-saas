"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/ui";
import { useSiteConfig } from "@/hooks/useSiteConfig";

export default function PrivacyPage() {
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
          <h1 className="mt-4 text-3xl font-bold text-gray-900">개인정보처리방침</h1>
          <p className="mt-2 text-sm text-gray-600">{siteConfig.siteName} 개인정보 보호정책</p>
        </div>

        {/* Content */}
        <div className="bg-white py-8 px-6 shadow-lg rounded-xl">
          <div className="prose prose-gray max-w-none">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">1. 개인정보 수집 항목</h2>
            <p className="text-gray-600 mb-6">
              회사는 서비스 제공을 위해 다음과 같은 개인정보를 수집합니다:<br />
              • 필수항목: 이메일, 이름, 비밀번호<br />
              • 선택항목: 연락처, 배송지 주소<br />
              • 자동수집: 접속 IP, 접속 시간, 브라우저 정보
            </p>

            <h2 className="text-xl font-semibold text-gray-900 mb-4">2. 개인정보 수집 목적</h2>
            <p className="text-gray-600 mb-6">
              수집된 개인정보는 다음의 목적으로 사용됩니다:<br />
              • 회원 가입 및 관리<br />
              • 배송대행 서비스 제공<br />
              • 고객 문의 응대<br />
              • 서비스 개선 및 통계 분석
            </p>

            <h2 className="text-xl font-semibold text-gray-900 mb-4">3. 개인정보 보유 기간</h2>
            <p className="text-gray-600 mb-6">
              회사는 회원 탈퇴 시까지 개인정보를 보유합니다. 단, 관련 법령에 따라 일정 기간
              보존이 필요한 정보는 해당 기간 동안 보관됩니다:<br />
              • 계약 또는 청약철회 등에 관한 기록: 5년<br />
              • 소비자 불만 또는 분쟁처리에 관한 기록: 3년<br />
              • 웹사이트 방문 기록: 3개월
            </p>

            <h2 className="text-xl font-semibold text-gray-900 mb-4">4. 개인정보의 제3자 제공</h2>
            <p className="text-gray-600 mb-6">
              회사는 원칙적으로 회원의 개인정보를 제3자에게 제공하지 않습니다. 다만, 다음의
              경우에는 예외로 합니다:<br />
              • 회원이 사전에 동의한 경우<br />
              • 법령의 규정에 의한 경우<br />
              • 배송 서비스 제공을 위해 배송업체에 최소한의 정보 제공
            </p>

            <h2 className="text-xl font-semibold text-gray-900 mb-4">5. 회원의 권리</h2>
            <p className="text-gray-600 mb-6">
              회원은 언제든지 자신의 개인정보를 조회, 수정, 삭제할 수 있습니다. 개인정보
              열람, 정정, 삭제 요청은 마이페이지 또는 고객센터를 통해 가능합니다.
            </p>

            <h2 className="text-xl font-semibold text-gray-900 mb-4">6. 개인정보 보호책임자</h2>
            <p className="text-gray-600 mb-6">
              개인정보 보호책임자: 홍길동<br />
              이메일: privacy@typed.com<br />
              연락처: 02-1234-5678
            </p>

            <div className="mt-8 pt-6 border-t border-gray-200">
              <p className="text-sm text-gray-500">
                본 개인정보처리방침은 2024년 1월 1일부터 시행됩니다.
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
