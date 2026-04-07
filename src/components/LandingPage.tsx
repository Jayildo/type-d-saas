"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Package,
  ShoppingCart,
  BarChart3,
  ClipboardCheck,
  Search,
  Truck,
  CheckCircle,
  MapPin,
  Shield,
  Receipt,
  ChevronDown,
  Star,
} from "lucide-react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useSiteConfig } from "@/hooks/useSiteConfig";

const faqs = [
  {
    q: "배송비는 얼마인가요?",
    a: "무게와 배송 방식(항공/해상)에 따라 다릅니다. 가입 후 실시간 견적을 확인할 수 있으며, 숨겨진 추가 비용은 일절 없습니다.",
  },
  {
    q: "물건이 파손되면 어떻게 되나요?",
    a: "전문 포장으로 파손율 0.8% 미만을 유지하고 있습니다. 만약 파손이 발생하면, 검수 사진을 기반으로 빠르게 보상 처리해드립니다.",
  },
  {
    q: "배송은 얼마나 걸리나요?",
    a: "항공편 평균 3~5영업일, 해상편 평균 7~14영업일 소요됩니다. 주문 등록 후 실시간으로 배송 현황을 확인할 수 있습니다.",
  },
  {
    q: "중국어를 못해도 이용할 수 있나요?",
    a: "네, 모든 서비스는 한국어로 제공됩니다. 구매대행의 경우 전담 매니저가 중국 판매자와의 소통을 대신 처리합니다.",
  },
  {
    q: "최소 주문 수량이 있나요?",
    a: "배송대행은 1건부터 가능합니다. 구매대행도 소량 주문을 환영합니다.",
  },
];

const reviews = [
  {
    text: "처음엔 반신반의했는데, 검수 사진까지 보내주니까 안심이 돼요. 이전에 쓰던 배대지보다 훨씬 꼼꼼합니다.",
    name: "김지영",
    desc: "타오바오 직구 3년차",
  },
  {
    text: "1688에서 대량 구매할 때 항상 이용합니다. 가격 협상도 잘 해주시고, 불량품 교환도 빠르게 처리돼요.",
    name: "이민수",
    desc: "스마트스토어 운영",
  },
  {
    text: "재고 보관 서비스가 정말 편해요. 중국 창고에 물건 쌓아두고 필요할 때마다 빼서 보내니까 배송비도 절약됩니다.",
    name: "박서연",
    desc: "의류 소호몰 대표",
  },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState(-1);
  const { siteConfig } = useSiteConfig();

  return (
    <div className="min-h-screen bg-page">
      {/* Header */}
      <header className="fixed top-0 w-full bg-surface/80 backdrop-blur-sm border-b border-[var(--border-default)] z-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm font-heading">{siteConfig.siteLogoInitial}</span>
            </div>
            <span className="font-heading font-bold text-xl text-[var(--text-primary)]">
              {siteConfig.siteName}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link
              href="/login"
              className="px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <span className="hidden sm:inline">로그인</span>
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 text-sm bg-accent hover:bg-accent-hover text-white rounded-lg transition-colors"
            >
              시작하기
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-4 sm:px-6 overflow-hidden">
        {/* Gradient background */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 50% 0%, var(--primary-light) 0%, transparent 70%)",
          }}
        />
        <div className="relative max-w-4xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-bold text-[var(--text-primary)] leading-tight mb-6">
            중국 직구, 배송비 40% 절약하세요
          </h1>
          <p className="text-lg sm:text-xl text-[var(--text-secondary)] mb-10 max-w-2xl mx-auto leading-relaxed">
            타오바오·1688 상품을 검수부터 한국 배송까지 평균 5일 만에.
            <br className="hidden sm:block" />
            사진 검수로 불량품 걱정은 끝.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-4">
            <Link
              href="/register"
              className="px-10 py-4 text-base font-semibold bg-accent hover:bg-accent-hover text-white rounded-xl transition-colors w-full sm:w-auto text-center"
            >
              지금 시작하기
            </Link>
            <Link
              href="#how-it-works"
              className="px-8 py-4 text-base font-medium border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-surface rounded-xl transition-colors w-full sm:w-auto text-center"
            >
              3분 만에 알아보기 ↓
            </Link>
          </div>
          <p className="text-sm text-[var(--text-tertiary)]">
            간편 가입 · 1분 만에 완료
          </p>

          {/* Trust Bar */}
          <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-6">
            {[
              { value: "3,000+", label: "누적 배송 건수" },
              { value: "4.8/5", label: "고객 만족도" },
              { value: "평균 5일", label: "배송 소요 기간" },
              { value: "99.2%", label: "안전 배송률" },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-2xl sm:text-3xl font-heading font-bold text-accent mb-1">
                  {stat.value}
                </div>
                <div className="text-sm text-[var(--text-tertiary)]">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)] mb-4">
            당신의 중국 직구, 이렇게 달라집니다
          </h2>
          <p className="text-[var(--text-secondary)] text-lg">
            복잡한 해외 배송, {siteConfig.siteName}이(가) 대신 해결해드립니다
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Feature 1 */}
          <div className="bg-surface p-6 rounded-2xl border border-[var(--border-default)]">
            <div className="w-12 h-12 bg-accent-light rounded-xl flex items-center justify-center mb-4">
              <Package className="w-6 h-6 text-accent" />
            </div>
            <h3 className="text-xl font-heading font-semibold text-[var(--text-primary)] mb-3">
              배송대행
            </h3>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              내가 산 물건, 안전하게 받으세요. 타오바오, 알리에서 구매한 상품을 전문 검수원이 사진으로 확인 후 안전하게 포장. 파손율 0.8% 미만.
            </p>
          </div>
          {/* Feature 2 */}
          <div className="bg-surface p-6 rounded-2xl border border-[var(--border-default)]">
            <div className="w-12 h-12 bg-accent-light rounded-xl flex items-center justify-center mb-4">
              <ShoppingCart className="w-6 h-6 text-accent" />
            </div>
            <h3 className="text-xl font-heading font-semibold text-[var(--text-primary)] mb-3">
              구매대행
            </h3>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              중국어 몰라도 구매 가능. 1688, 타오바오 상품을 대신 구매해드립니다. 가격 협상부터 결제까지 전담 매니저가 처리.
            </p>
          </div>
          {/* Feature 3 */}
          <div className="bg-surface p-6 rounded-2xl border border-[var(--border-default)]">
            <div className="w-12 h-12 bg-accent-light rounded-xl flex items-center justify-center mb-4">
              <BarChart3 className="w-6 h-6 text-accent" />
            </div>
            <h3 className="text-xl font-heading font-semibold text-[var(--text-primary)] mb-3">
              재고 · 보관
            </h3>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              내 창고처럼 편하게 관리. 중국 창고에 물건을 보관하고, 필요할 때 한국으로 출고. 실시간 재고 현황 확인.
            </p>
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section id="how-it-works" className="bg-surface-alt py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)] mb-4">
              이렇게 진행돼요
            </h2>
            <p className="text-[var(--text-secondary)] text-lg">
              4단계로 간단하게 시작하세요
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Step 1 */}
            <div className="bg-surface p-6 rounded-2xl border border-[var(--border-default)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-sm font-bold">1</span>
                </div>
                <ClipboardCheck className="w-5 h-5 text-accent" />
              </div>
              <h3 className="font-heading font-semibold text-[var(--text-primary)] mb-2">
                주문 등록
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                트래킹 번호만 입력하면 끝. 1분이면 등록 완료
              </p>
            </div>
            {/* Step 2 */}
            <div className="bg-surface p-6 rounded-2xl border border-[var(--border-default)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-sm font-bold">2</span>
                </div>
                <Search className="w-5 h-5 text-accent" />
              </div>
              <h3 className="font-heading font-semibold text-[var(--text-primary)] mb-2">
                검수 · 포장
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                전문 검수원이 실물 사진 촬영 후 꼼꼼히 확인
              </p>
            </div>
            {/* Step 3 */}
            <div className="bg-surface p-6 rounded-2xl border border-[var(--border-default)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-sm font-bold">3</span>
                </div>
                <Truck className="w-5 h-5 text-accent" />
              </div>
              <h3 className="font-heading font-semibold text-[var(--text-primary)] mb-2">
                한국 배송
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                항공편 평균 3~5일, 해상편 평균 7~14일 소요
              </p>
            </div>
            {/* Step 4 */}
            <div className="bg-surface p-6 rounded-2xl border border-[var(--border-default)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-sm font-bold">4</span>
                </div>
                <CheckCircle className="w-5 h-5 text-accent" />
              </div>
              <h3 className="font-heading font-semibold text-[var(--text-primary)] mb-2">
                수령 완료
              </h3>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                실시간 배송 추적으로 언제 도착하는지 바로 확인
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)] mb-4">
            {siteConfig.siteName}의 장점
          </h2>
          <p className="text-[var(--text-secondary)] text-lg">
            믿을 수 있는 서비스를 경험하세요
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Benefit 1 */}
          <div className="text-center p-6">
            <div className="w-14 h-14 bg-accent-light rounded-2xl flex items-center justify-center mx-auto mb-4">
              <MapPin className="w-7 h-7 text-accent" />
            </div>
            <h3 className="text-lg font-heading font-semibold text-[var(--text-primary)] mb-3">
              실시간 추적
            </h3>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              주문 등록부터 수령까지 12단계 상태를 실시간으로 확인. 카카오톡 알림도 지원.
            </p>
          </div>
          {/* Benefit 2 */}
          <div className="text-center p-6">
            <div className="w-14 h-14 bg-accent-light rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Shield className="w-7 h-7 text-accent" />
            </div>
            <h3 className="text-lg font-heading font-semibold text-[var(--text-primary)] mb-3">
              사진 검수
            </h3>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              입고된 상품을 사진으로 촬영해 보내드립니다. 불량/오배송을 사전에 차단.
            </p>
          </div>
          {/* Benefit 3 */}
          <div className="text-center p-6">
            <div className="w-14 h-14 bg-accent-light rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Receipt className="w-7 h-7 text-accent" />
            </div>
            <h3 className="text-lg font-heading font-semibold text-[var(--text-primary)] mb-3">
              투명한 요금
            </h3>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              추가 비용 0원. 무게 기반 명확한 요금표로 배송 전 정확한 금액을 미리 확인.
            </p>
          </div>
        </div>
      </section>

      {/* Social Proof Section */}
      <section className="bg-surface-alt py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)] mb-4">
              실제 고객의 이야기
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {reviews.map((review) => (
              <div
                key={review.name}
                className="bg-surface p-6 rounded-2xl border border-[var(--border-default)]"
              >
                <div className="flex gap-0.5 mb-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                  ))}
                </div>
                <p className="text-[var(--text-secondary)] leading-relaxed italic mb-5">
                  &ldquo;{review.text}&rdquo;
                </p>
                <div className="border-t border-[var(--border-default)] pt-4">
                  <p className="font-medium text-[var(--text-primary)]">{review.name}</p>
                  <p className="text-sm text-[var(--text-tertiary)]">{review.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-heading font-bold text-[var(--text-primary)] mb-4">
            자주 묻는 질문
          </h2>
        </div>
        <div>
          {faqs.map((faq, i) => (
            <div key={i} className="border-b border-[var(--border-default)]">
              <button
                onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
                className="w-full flex items-center justify-between py-5 text-left"
              >
                <span className="font-medium text-[var(--text-primary)]">{faq.q}</span>
                <ChevronDown
                  className={`w-5 h-5 text-[var(--text-tertiary)] transition-transform flex-shrink-0 ml-4 ${
                    openFaq === i ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openFaq === i && (
                <p className="pb-5 text-[var(--text-secondary)] leading-relaxed">{faq.a}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA Section */}
      <section className="px-4 sm:px-6 py-20">
        <div
          className="max-w-4xl mx-auto rounded-3xl p-12 text-center"
          style={{
            background:
              "linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%)",
          }}
        >
          <h2 className="text-3xl sm:text-4xl font-heading font-bold text-white mb-4">
            배송비 40% 절약, 지금 시작하세요
          </h2>
          <p className="text-white/80 text-lg mb-8">
            가입은 1분, 첫 배송부터 전담 매니저가 도와드립니다
          </p>
          <Link
            href="/register"
            className="inline-block px-10 py-4 text-base font-semibold bg-white rounded-xl transition-colors mb-4"
            style={{ color: "var(--primary)" }}
          >
            회원가입
          </Link>
          <p className="text-white/60 text-sm mt-4">
            이미 3,000건 이상의 배송을 안전하게 처리했습니다
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border-default)] py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Left: Logo + Copyright */}
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-accent rounded flex items-center justify-center">
              <span className="text-white font-bold text-xs font-heading">{siteConfig.siteLogoInitial}</span>
            </div>
            <span className="text-sm text-[var(--text-secondary)]">
              &copy; {siteConfig.siteCopyright}. All rights reserved.
            </span>
          </div>
          {/* Center: Contact */}
          <div className="flex items-center gap-6 text-sm text-[var(--text-secondary)]">
            <span>문의: {siteConfig.siteContactEmail}</span>
          </div>
          {/* Right: Legal */}
          <div className="flex items-center gap-6">
            <Link
              href="/terms"
              className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              이용약관
            </Link>
            <Link
              href="/privacy"
              className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              개인정보처리방침
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
