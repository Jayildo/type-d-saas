"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { UserRole } from "@/types";
import {
  LayoutDashboard,
  Package,
  PlusCircle,
  MapPin,
  User,
  Truck,
  ClipboardCheck,
  PackageSearch,
  Settings,
  Users,
  Warehouse,
  BarChart3,
  CreditCard,
  AlertCircle,
  DollarSign,
  Boxes,
  ArrowRightFromLine,
  Receipt,
  X,
  FileText,
  Bell,
} from "lucide-react";
import { useSiteConfig } from "@/hooks/useSiteConfig";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const customerNav: NavSection[] = [
  {
    title: "홈",
    items: [
      { label: "대시보드", href: "/dashboard", icon: <LayoutDashboard className="w-5 h-5" /> },
    ],
  },
  {
    title: "주문관리",
    items: [
      { label: "새 주문 등록", href: "/orders/new", icon: <PlusCircle className="w-5 h-5" /> },
      { label: "주문내역조회", href: "/progress", icon: <BarChart3 className="w-5 h-5" /> },
    ],
  },
  {
    title: "재고/보관",
    items: [
      { label: "내 보관 물품", href: "/inventory", icon: <Boxes className="w-5 h-5" /> },
      { label: "출고 요청", href: "/outbound", icon: <ArrowRightFromLine className="w-5 h-5" /> },
      { label: "합포장 요청", href: "/outbound/consolidate", icon: <Package className="w-5 h-5" /> },
      { label: "보관료", href: "/storage-invoices", icon: <CreditCard className="w-5 h-5" /> },
    ],
  },
  {
    title: "설정",
    items: [
      { label: "배송지 관리", href: "/addresses", icon: <MapPin className="w-5 h-5" /> },
      { label: "내 정보", href: "/profile", icon: <User className="w-5 h-5" /> },
    ],
  },
];

const warehouseNav: NavSection[] = [
  {
    title: "홈",
    items: [
      { label: "대시보드", href: "/warehouse", icon: <LayoutDashboard className="w-5 h-5" /> },
    ],
  },
  {
    title: "창고 작업",
    items: [
      { label: "입고 대기", href: "/warehouse/inbound", icon: <Truck className="w-5 h-5" /> },
      { label: "검수 처리", href: "/warehouse/inspection", icon: <ClipboardCheck className="w-5 h-5" /> },
      { label: "포장/출고", href: "/warehouse/packing", icon: <PackageSearch className="w-5 h-5" /> },
      { label: "금액 설정", href: "/warehouse/pricing", icon: <DollarSign className="w-5 h-5" /> },
      { label: "구매대행 처리", href: "/warehouse/purchase-orders", icon: <Package className="w-5 h-5" /> },
    ],
  },
  {
    title: "재고 관리",
    items: [
      { label: "재고 현황", href: "/warehouse/inventory", icon: <Boxes className="w-5 h-5" /> },
      { label: "보관 위치", href: "/warehouse/locations", icon: <MapPin className="w-5 h-5" /> },
    ],
  },
];

const adminNav: NavSection[] = [
  {
    title: "대시보드",
    items: [
      { label: "대시보드", href: "/admin", icon: <LayoutDashboard className="w-5 h-5" /> },
    ],
  },
  {
    title: "주문 관리",
    items: [
      { label: "전체 주문", href: "/admin/orders", icon: <Package className="w-5 h-5" /> },
      { label: "이슈 관리", href: "/admin/issues", icon: <AlertCircle className="w-5 h-5" /> },
      { label: "재고 관리", href: "/admin/inventory", icon: <Boxes className="w-5 h-5" /> },
      { label: "상품 관리", href: "/admin/products", icon: <Package className="w-5 h-5" /> },
    ],
  },
  {
    title: "관리",
    items: [
      { label: "감사 로그", href: "/admin/audit-log", icon: <FileText className="w-5 h-5" /> },
      { label: "KPI 알림", href: "/admin/alerts", icon: <Bell className="w-5 h-5" /> },
    ],
  },
  {
    title: "정산/설정",
    items: [
      { label: "정산 관리", href: "/admin/settlements", icon: <CreditCard className="w-5 h-5" /> },
      { label: "청구서 관리", href: "/admin/settlement", icon: <Receipt className="w-5 h-5" /> },
      { label: "보관 청구서", href: "/admin/storage-invoices", icon: <FileText className="w-5 h-5" /> },
      { label: "요금 설정", href: "/admin/pricing", icon: <DollarSign className="w-5 h-5" /> },
      { label: "사용자 관리", href: "/admin/users", icon: <Users className="w-5 h-5" /> },
      { label: "창고 관리", href: "/admin/warehouses", icon: <Warehouse className="w-5 h-5" /> },
      { label: "보고서", href: "/admin/reports", icon: <BarChart3 className="w-5 h-5" /> },
    ],
  },
];

interface SidebarProps {
  userRole: UserRole;
  isSidebarOpen?: boolean;
  onClose?: () => void;
}

export function Sidebar({ userRole, isSidebarOpen = false, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { siteConfig } = useSiteConfig();

  const getNavSections = (): NavSection[] => {
    switch (userRole) {
      case UserRole.ADMIN:
        return adminNav;
      case UserRole.WAREHOUSE:
        return warehouseNav;
      default:
        return customerNav;
    }
  };

  const navSections = getNavSections();

  const logoHref = userRole === UserRole.ADMIN ? "/admin" : userRole === UserRole.WAREHOUSE ? "/warehouse" : "/dashboard";

  // Compute most specific active href to avoid multiple highlights
  const allItems = navSections.flatMap(s => s.items);
  const activeHref = allItems
    .filter(item => pathname === item.href || pathname.startsWith(item.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <aside className={`fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 flex flex-col z-50 transform transition-transform duration-200 ease-in-out lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      {/* Logo */}
      <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
        <Link href={logoHref} className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-lg">{siteConfig.siteLogoInitial}</span>
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">{siteConfig.siteName}</h1>
            <p className="text-xs text-gray-500">{siteConfig.siteDescription}</p>
          </div>
        </Link>
        {onClose && (
          <button className="lg:hidden text-gray-400 hover:text-gray-600" onClick={onClose}>
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4">
        {navSections.map((section) => (
          <div key={section.title} className="mb-4">
            <p className="px-6 mb-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
              {section.title}
            </p>
            <ul>
              {section.items.map((item) => {
                const isActive = item.href === activeHref;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => onClose?.()}
                      className={cn(
                        "flex items-center gap-3 px-6 py-2.5 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-blue-50 text-blue-600 border-r-2 border-blue-600"
                          : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                      )}
                    >
                      {item.icon}
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Settings */}
      <div className="border-t border-gray-100 p-4">
        <Link
          href={userRole === UserRole.ADMIN ? "/admin/settings" : "/profile"}
          onClick={() => onClose?.()}
          className="flex items-center gap-3 px-2 py-2 text-sm text-gray-600 hover:text-gray-900 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <Settings className="w-5 h-5" />
          설정
        </Link>
      </div>
    </aside>
  );
}
