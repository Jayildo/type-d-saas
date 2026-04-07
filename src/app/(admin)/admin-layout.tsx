"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
  BarChart3,
  Truck,
  Warehouse,
  FileText,
  Bell,
  CreditCard,
  Receipt,
  DollarSign,
  AlertCircle,
  ClipboardList,
  Boxes,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui";
import { useSiteConfig } from "@/hooks/useSiteConfig";

interface AdminLayoutProps {
  children: React.ReactNode;
  user: {
    name: string | null | undefined;
    email: string | null | undefined;
    role: string;
  };
}

const NAV_ITEMS = [
  {
    label: "대시보드",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    label: "주문 관리",
    href: "/admin/orders",
    icon: Package,
  },
  {
    label: "상품 관리",
    href: "/admin/products",
    icon: Boxes,
  },
  {
    label: "재고 관리",
    href: "/admin/inventory",
    icon: Warehouse,
  },
  {
    label: "이슈 관리",
    href: "/admin/issues",
    icon: AlertCircle,
  },
  {
    label: "사용자 관리",
    href: "/admin/users",
    icon: Users,
  },
  {
    label: "배송비 설정",
    href: "/admin/shipping",
    icon: Truck,
  },
  {
    label: "요금 설정",
    href: "/admin/pricing",
    icon: DollarSign,
  },
  {
    label: "정산 관리",
    href: "/admin/settlements",
    icon: CreditCard,
  },
  {
    label: "청구서 관리",
    href: "/admin/settlement",
    icon: Receipt,
  },
  {
    label: "보관 청구서",
    href: "/admin/storage-invoices",
    icon: ClipboardList,
  },
  {
    label: "통계",
    href: "/admin/stats",
    icon: BarChart3,
  },
  {
    label: "보고서",
    href: "/admin/reports",
    icon: FileText,
  },
  {
    label: "감사 로그",
    href: "/admin/audit-log",
    icon: FileText,
  },
  {
    label: "KPI 알림",
    href: "/admin/alerts",
    icon: Bell,
  },
  {
    label: "설정",
    href: "/admin/settings",
    icon: Settings,
  },
];

export function AdminLayout({ children, user }: AdminLayoutProps) {
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { siteConfig } = useSiteConfig();
  const siteName = siteConfig.siteName;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* 모바일 사이드바 오버레이 */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* 사이드바 */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-full w-64 bg-slate-900 text-white
          transform transition-transform duration-200 ease-in-out
          lg:translate-x-0
          ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* 로고 */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-700">
          <Link href="/admin" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-red-500 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">{siteName.slice(0, 2)}</span>
            </div>
            <span className="font-bold text-lg">{siteName} Admin</span>
          </Link>
          <button
            className="lg:hidden text-gray-400 hover:text-white"
            onClick={() => setIsSidebarOpen(false)}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* 네비게이션 */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href ||
              (item.href !== "/admin" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                  transition-colors
                  ${
                    isActive
                      ? "bg-red-600 text-white"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }
                `}
                onClick={() => setIsSidebarOpen(false)}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* 창고 페이지 바로가기 */}
        <div className="px-3 py-4 border-t border-slate-700">
          <Link
            href="/warehouse/inspection"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <Package className="w-5 h-5" />
            창고 작업 페이지
          </Link>
        </div>

        {/* 사용자 정보 */}
        <div className="p-4 border-t border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center">
              <span className="text-white font-medium">
                {user.name?.charAt(0) || "A"}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {user.name || "관리자"}
              </p>
              <p className="text-xs text-slate-400 truncate">{user.email}</p>
            </div>
          </div>
          <form action="/api/auth/signout" method="POST" className="mt-3">
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-slate-300 hover:text-white hover:bg-slate-800"
            >
              <LogOut className="w-4 h-4 mr-2" />
              로그아웃
            </Button>
          </form>
        </div>
      </aside>

      {/* 메인 콘텐츠 */}
      <div className="lg:pl-64">
        {/* 상단 헤더 */}
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200">
          <div className="flex items-center h-16 px-4 lg:px-6">
            <button
              className="lg:hidden text-gray-600 hover:text-gray-900"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>

            <div className="flex items-center gap-2 ml-4 lg:ml-0">
              <span className="px-2 py-1 text-xs font-medium bg-red-100 text-red-700 rounded">
                ADMIN
              </span>
              <h1 className="text-lg font-semibold text-gray-900">관리자</h1>
            </div>

            {/* Mode Toggle Tabs */}
            {user.role === "ADMIN" && (
              <div className="flex items-center gap-1 ml-6">
                <Link
                  href="/warehouse/inspection"
                  className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
                >
                  실무자 모드
                </Link>
                <span className="px-3 py-1.5 text-sm font-bold text-blue-600 border-b-2 border-blue-600">
                  관리자 모드
                </span>
              </div>
            )}

            <div className="ml-auto flex items-center gap-4">
              <span className="text-sm text-gray-600">{user.name}</span>
            </div>
          </div>
        </header>

        {/* 페이지 콘텐츠 */}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
