"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, getSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@/lib/validations";
import { Button, Input, Alert, ThemeToggle } from "@/components/ui";
import { useSiteConfig } from "@/hooks/useSiteConfig";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/orders";
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const ERROR_MESSAGES: Record<string, string> = {
    Configuration: "이메일 또는 비밀번호가 올바르지 않습니다.",
    CredentialsSignin: "이메일 또는 비밀번호가 올바르지 않습니다.",
    AccessDenied: "접근이 거부되었습니다.",
  };

  const onSubmit = async (data: LoginInput) => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (result?.error) {
        setError(ERROR_MESSAGES[result.error] || "로그인 중 오류가 발생했습니다.");
        setIsLoading(false);
      } else {
        // callbackUrl이 명시적으로 지정된 경우 해당 URL로 이동
        if (searchParams.get("callbackUrl")) {
          router.push(callbackUrl);
        } else {
          // 역할별 기본 대시보드로 이동
          const session = await getSession();
          const role = session?.user?.role;
          if (role === "ADMIN") {
            router.push("/admin");
          } else if (role === "WAREHOUSE") {
            router.push("/warehouse/inbound");
          } else {
            router.push("/dashboard");
          }
        }
        router.refresh();
      }
    } catch {
      setError("로그인 중 오류가 발생했습니다.");
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white py-8 px-6 shadow-lg rounded-xl">
      <h3 className="text-xl font-semibold text-gray-900 mb-6">로그인</h3>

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
          error={errors.email?.message}
          {...register("email")}
        />

        <Input
          label="비밀번호"
          type="password"
          placeholder="••••••••"
          error={errors.password?.message}
          {...register("password")}
        />

        <div className="flex items-center justify-end">
          <Link href="/forgot-password" className="text-sm text-blue-600 hover:text-blue-500">
            비밀번호 찾기
          </Link>
        </div>

        <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
          로그인
        </Button>
      </form>

      <div className="mt-6 text-center">
        <p className="text-sm text-gray-600">
          계정이 없으신가요?{" "}
          <Link href="/register" className="font-medium text-blue-600 hover:text-blue-500">
            회원가입
          </Link>
        </p>
      </div>
    </div>
  );
}

function LoginFormFallback() {
  return (
    <div className="bg-white py-8 px-6 shadow-lg rounded-xl">
      <h3 className="text-xl font-semibold text-gray-900 mb-6">로그인</h3>
      <div className="animate-pulse space-y-4">
        <div className="h-10 bg-gray-200 rounded"></div>
        <div className="h-10 bg-gray-200 rounded"></div>
        <div className="h-10 bg-gray-200 rounded"></div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { siteConfig } = useSiteConfig();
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
        <Suspense fallback={<LoginFormFallback />}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
