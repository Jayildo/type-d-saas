"use client";

import Link from "next/link";
import { Mail, CheckCircle } from "lucide-react";
import { useSiteConfig } from "@/hooks/useSiteConfig";
import { ThemeToggle } from "@/components/ui";

export default function VerifyEmailPage() {
  useSiteConfig();

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
            <Mail className="w-8 h-8 text-blue-600" />
          </div>
          <h2 className="mt-6 text-2xl font-bold text-gray-900">이메일 인증이 필요합니다</h2>
          <p className="mt-3 text-gray-600">
            가입하신 이메일로 인증 링크를 보내드렸습니다.
          </p>
          <p className="mt-1 text-gray-600">
            이메일을 확인하고 인증 링크를 클릭해주세요.
          </p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-lg">
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
              <CheckCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-gray-700">
                <p className="font-medium">인증 이메일을 찾을 수 없나요?</p>
                <ul className="mt-1 space-y-1 text-gray-600">
                  <li>스팸/정크 폴더를 확인해주세요</li>
                  <li>이메일이 도착하기까지 1~2분 소요될 수 있습니다</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="text-center">
          <Link
            href="/login"
            className="text-sm text-blue-600 hover:text-blue-500 font-medium"
          >
            로그인 페이지로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}
