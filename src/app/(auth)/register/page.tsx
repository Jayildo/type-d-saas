"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@/lib/validations";
import { Button, Input, Alert, ThemeToggle, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { useSiteConfig } from "@/hooks/useSiteConfig";

export default function RegisterPage() {
  const router = useRouter();
  const { siteConfig } = useSiteConfig();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterInput) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!result.success) {
        setError(result.error.message);
        return;
      }

      router.push("/login?registered=true");
    } catch {
      setError("회원가입 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      {/* Theme Toggle */}
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="max-w-md w-full space-y-8">
        {/* Logo */}
        <div className="text-center">
          <div className="mx-auto w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
            <span className="text-white font-bold text-2xl">{siteConfig.siteLogoInitial}</span>
          </div>
          <h2 className="mt-4 text-3xl font-bold text-gray-900">{siteConfig.siteName}</h2>
          <p className="mt-2 text-sm text-gray-600">{siteConfig.siteDescription}</p>
        </div>

        {/* Form */}
        <div className="bg-white py-8 px-6 shadow-lg rounded-xl">
          <h3 className="text-xl font-semibold text-gray-900 mb-6">회원가입</h3>

          {error && (
            <Alert variant="error" className="mb-4">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="이메일"
              type="email"
              placeholder="example@email.com"
              required
              error={errors.email?.message}
              {...register("email")}
            />

            <Input
              label="이름"
              type="text"
              placeholder="홍길동"
              required
              error={errors.name?.message}
              {...register("name")}
            />

            <Input
              label="연락처"
              type="tel"
              placeholder="010-1234-5678"
              hint="'-' 포함하여 입력해주세요"
              error={errors.phone?.message}
              {...register("phone")}
            />

            <Input
              label="비밀번호"
              type="password"
              placeholder="••••••••"
              required
              hint="8자 이상, 영문과 숫자 포함"
              error={errors.password?.message}
              {...register("password")}
            />

            <Input
              label="비밀번호 확인"
              type="password"
              placeholder="••••••••"
              required
              error={errors.confirmPassword?.message}
              {...register("confirmPassword")}
            />

            <div className="pt-2">
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  required
                  className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <span className="text-sm text-gray-600">
                  <button type="button" onClick={() => setShowTermsModal(true)} className="text-blue-600 hover:underline">
                    이용약관
                  </button>{" "}
                  및{" "}
                  <button type="button" onClick={() => setShowPrivacyModal(true)} className="text-blue-600 hover:underline">
                    개인정보처리방침
                  </button>
                  에 동의합니다.
                </span>
              </label>
            </div>

            <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
              회원가입
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              이미 계정이 있으신가요?{" "}
              <Link href="/login" className="font-medium text-blue-600 hover:text-blue-500">
                로그인
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* 이용약관 모달 */}
      <Modal isOpen={showTermsModal} onClose={() => setShowTermsModal(false)} title="이용약관" size="xl">
        <ModalBody className="max-h-[70vh] overflow-y-auto">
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
              <p className="text-sm text-gray-500">본 약관은 2024년 1월 1일부터 시행됩니다.</p>
            </div>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={() => setShowTermsModal(false)}>닫기</Button>
        </ModalFooter>
      </Modal>

      {/* 개인정보처리방침 모달 */}
      <Modal isOpen={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} title="개인정보처리방침" size="xl">
        <ModalBody className="max-h-[70vh] overflow-y-auto">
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
              <p className="text-sm text-gray-500">본 개인정보처리방침은 2024년 1월 1일부터 시행됩니다.</p>
            </div>
          </div>
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" onClick={() => setShowPrivacyModal(false)}>닫기</Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
