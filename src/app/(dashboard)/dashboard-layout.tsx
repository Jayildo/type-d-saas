"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Menu } from "lucide-react";
import { Sidebar, Header } from "@/components/layout";
import { UserRole } from "@/types";
import { useSiteConfig } from "@/hooks/useSiteConfig";

interface DashboardLayoutProps {
  children: React.ReactNode;
  user: {
    name: string;
    email: string;
    role: string;
  };
}

export function DashboardLayout({ children, user }: DashboardLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { siteConfig } = useSiteConfig();
  const handleLogout = async () => {
    await signOut({ callbackUrl: "/login" });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      <Sidebar
        userRole={user.role as UserRole}
        isSidebarOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <div className="lg:ml-64">
        {/* Mobile header with hamburger */}
        <div className="sticky top-0 z-30 flex items-center h-14 px-4 bg-white border-b border-gray-200 lg:hidden">
          <button
            className="text-gray-600 hover:text-gray-900"
            onClick={() => setIsSidebarOpen(true)}
          >
            <Menu className="w-6 h-6" />
          </button>
          <span className="ml-3 font-semibold text-gray-900">{siteConfig.siteName}</span>
        </div>
        <Header title="" user={user} onLogout={handleLogout} />
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
