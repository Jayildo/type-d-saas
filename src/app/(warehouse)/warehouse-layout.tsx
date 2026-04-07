"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Sidebar, Header } from "@/components/layout";
import { UserRole } from "@/types";
import { useSiteConfig } from "@/hooks/useSiteConfig";

interface WarehouseLayoutProps {
  children: React.ReactNode;
  user: {
    name: string;
    email: string;
    role: string;
  };
}

export function WarehouseLayout({ children, user }: WarehouseLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { siteConfig } = useSiteConfig();
  const handleLogout = async () => {
    await signOut({ callbackUrl: "/login" });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      <Sidebar
        userRole={UserRole.WAREHOUSE}
        isSidebarOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <div className="lg:ml-64">
        <div className="sticky top-0 z-30 flex items-center h-14 px-4 bg-white border-b border-gray-200 lg:hidden">
          <button
            className="text-gray-600 hover:text-gray-900"
            onClick={() => setIsSidebarOpen(true)}
          >
            <Menu className="w-6 h-6" />
          </button>
          <span className="ml-3 font-semibold text-gray-900">{siteConfig.siteName} 창고</span>
          {/* Mobile mode toggle for ADMIN */}
          {user.role === "ADMIN" && (
            <div className="flex items-center gap-1 ml-auto">
              <span className="px-2 py-1 text-xs font-bold text-blue-600 border-b-2 border-blue-600">
                실무자
              </span>
              <Link
                href="/admin"
                className="px-2 py-1 text-xs text-gray-500 hover:text-gray-700"
              >
                관리자
              </Link>
            </div>
          )}
        </div>
        <Header title="" user={user} onLogout={handleLogout} />
        {/* Desktop mode toggle for ADMIN */}
        {user.role === "ADMIN" && (
          <div className="hidden lg:flex items-center gap-1 px-6 py-2 bg-gray-50 border-b border-gray-200">
            <span className="px-3 py-1.5 text-sm font-bold text-blue-600 border-b-2 border-blue-600">
              실무자 모드
            </span>
            <Link
              href="/admin"
              className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              관리자 모드
            </Link>
          </div>
        )}
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
