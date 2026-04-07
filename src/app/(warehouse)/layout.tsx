import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { WarehouseLayout } from "./warehouse-layout";

// 개발 환경 테스트용 더미 창고 직원
const DEV_WAREHOUSE_USER = {
  name: "창고 테스트",
  email: "warehouse@example.com",
  role: "WAREHOUSE" as const,
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  // 개발 환경에서는 인증 우회
  const isDev = process.env.NODE_ENV === "development";

  if (!session && !isDev) {
    redirect("/login");
  }

  const user = session?.user || DEV_WAREHOUSE_USER;

  // 프로덕션에서만 권한 체크
  if (!isDev && user.role !== "WAREHOUSE" && user.role !== "ADMIN") {
    redirect("/orders");
  }

  return (
    <WarehouseLayout
      user={{
        name: user.name,
        email: user.email,
        role: user.role,
      }}
    >
      {children}
    </WarehouseLayout>
  );
}
