import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminLayout } from "./admin-layout";

// 개발 환경 테스트용 더미 관리자
const DEV_ADMIN_USER = {
  name: "관리자 테스트",
  email: "admin@example.com",
  role: "ADMIN" as const,
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  // 개발 환경에서는 인증 우회
  const isDev = process.env.NODE_ENV === "development";

  if (!session && !isDev) {
    redirect("/login");
  }

  const user = session?.user || DEV_ADMIN_USER;

  // 프로덕션에서만 권한 체크 (관리자만 접근 가능)
  if (!isDev && user.role !== "ADMIN") {
    redirect("/orders");
  }

  return (
    <AdminLayout
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
      }}
    >
      {children}
    </AdminLayout>
  );
}
