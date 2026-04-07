import type { Metadata } from "next";
import Script from "next/script";
import { Noto_Sans_KR, Poppins } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import { ThemeProvider } from "@/hooks/useTheme";
import SWRProvider from "@/components/SWRProvider";
import { ToastProvider } from "@/components/ui/Toast";
import { SiteConfigProvider } from "@/hooks/useSiteConfig";
import "./globals.css";

const notoSansKR = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "900"],
  display: "swap",
  variable: "--font-noto-sans-kr",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: {
    default: "Type D - 중국 배송대행 플랫폼",
    template: "%s | Type D",
  },
  description: "중국에서 한국으로 쉽고 빠른 배송대행 서비스",
  keywords: ["배송대행", "중국배송", "해외직구", "물류", "창고"],
  authors: [{ name: "Type D" }],
  metadataBase: new URL("https://type-d-project.vercel.app"),
  openGraph: {
    title: "Type D - 중국 배송대행 플랫폼",
    description: "중국에서 한국으로 쉽고 빠른 배송대행 서비스",
    url: "https://type-d-project.vercel.app",
    siteName: "Type D",
    locale: "ko_KR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Type D - 중국 배송대행 플랫폼",
    description: "중국에서 한국으로 쉽고 빠른 배송대행 서비스",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/icon.svg",
    apple: "/apple-icon",
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning className={`${notoSansKR.variable} ${poppins.variable}`}>
      <head>
        <Script id="theme-init" strategy="beforeInteractive">
          {`(function(){try{var s=localStorage.getItem('theme');var d=window.matchMedia('(prefers-color-scheme:dark)').matches;if(s==='dark'||(!s&&d))document.documentElement.classList.add('dark')}catch(e){}})()`}
        </Script>
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <SessionProvider>
            <SWRProvider>
              <SiteConfigProvider>
                <ToastProvider>{children}</ToastProvider>
              </SiteConfigProvider>
            </SWRProvider>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
