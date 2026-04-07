import { getSiteConfig } from "@/lib/site-config";

export async function generateMetadata() {
  const config = await getSiteConfig();
  return {
    title: { template: `%s | ${config.siteName}`, default: `인증 | ${config.siteName}` },
    description: `${config.siteName} 계정 로그인 및 회원가입`,
  };
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
