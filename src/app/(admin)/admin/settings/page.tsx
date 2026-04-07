"use client";

import { useState, useEffect } from "react";
import useSWR from "swr";
import { Building, Bell, Shield, Globe, CreditCard, Save, Palette } from "lucide-react";
import { Button } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { BrandingTab } from "./_components/BrandingTab";
import { GeneralTab } from "./_components/GeneralTab";
import { NotificationsTab } from "./_components/NotificationsTab";
import { SecurityTab } from "./_components/SecurityTab";
import { PaymentsTab } from "./_components/PaymentsTab";
import { IntegrationsTab } from "./_components/IntegrationsTab";

import type { BrandingSettings } from "./_components/BrandingTab";
import type { CompanySettings } from "./_components/GeneralTab";
import type { NotificationSettings } from "./_components/NotificationsTab";
import type { SecuritySettings } from "./_components/SecurityTab";
import type { PaymentSettings } from "./_components/PaymentsTab";

type SettingsTab = "branding" | "general" | "notifications" | "security" | "payments" | "integrations";

const TABS: { id: SettingsTab; label: string; icon: React.ElementType }[] = [
  { id: "branding", label: "브랜딩", icon: Palette },
  { id: "general", label: "일반", icon: Building },
  { id: "notifications", label: "알림", icon: Bell },
  { id: "security", label: "보안", icon: Shield },
  { id: "payments", label: "결제", icon: CreditCard },
  { id: "integrations", label: "연동", icon: Globe },
];

const DEFAULT_BRANDING: BrandingSettings = {
  siteName: "Type D",
  siteDescription: "중국 배송대행 플랫폼",
  siteTagline: "중국에서 한국으로 쉽고 빠른 배송대행 서비스",
  siteLogoUrl: "",
  siteLogoInitial: "T",
  siteContactEmail: "support@typed.com",
  siteContactPhone: "",
  siteCopyright: "2026 Type D",
  siteThemePreset: "blue",
};

const DEFAULT_COMPANY: CompanySettings = {
  name: "",
  businessNumber: "",
  email: "",
  phone: "",
  address: "",
  website: "",
  logo: null,
};

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  emailNewOrder: true,
  emailPaymentReceived: true,
  emailShipmentUpdate: true,
  emailDailyReport: false,
  slackEnabled: false,
  slackWebhook: "",
  telegramEnabled: false,
  telegramBotToken: "",
  telegramChatId: "",
};

const DEFAULT_SECURITY: SecuritySettings = {
  twoFactorRequired: false,
  sessionTimeout: 60,
  ipWhitelist: "",
  passwordMinLength: 8,
  passwordRequireSpecial: true,
};

const DEFAULT_PAYMENTS: PaymentSettings = {
  bankName: "",
  accountNumber: "",
  accountHolder: "",
  autoPaymentReminder: true,
  reminderDays: 3,
};

export default function AdminSettingsPage() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState<SettingsTab>("branding");
  const [isSaving, setIsSaving] = useState(false);

  const [branding, setBranding] = useState<BrandingSettings>(DEFAULT_BRANDING);
  const [company, setCompany] = useState<CompanySettings>(DEFAULT_COMPANY);
  const [notifications, setNotifications] = useState<NotificationSettings>(DEFAULT_NOTIFICATIONS);
  const [security, setSecurity] = useState<SecuritySettings>(DEFAULT_SECURITY);
  const [payments, setPayments] = useState<PaymentSettings>(DEFAULT_PAYMENTS);

  // 브랜딩 설정 로드
  const { data: brandingData, mutate: mutateBranding } = useSWR<{
    success: boolean;
    data: BrandingSettings;
  }>("/api/admin/settings/branding");

  useEffect(() => {
    if (brandingData?.data) {
      setBranding(brandingData.data);
    }
  }, [brandingData]);

  // 결제 계좌 정보 로드
  const { data: bankData } = useSWR<{
    success: boolean;
    data: { bankName: string; accountNumber: string; accountHolder: string };
  }>("/api/admin/settings/bank-info");

  useEffect(() => {
    if (bankData?.data) {
      setPayments((prev) => ({
        ...prev,
        bankName: bankData.data.bankName || "",
        accountNumber: bankData.data.accountNumber || "",
        accountHolder: bankData.data.accountHolder || "",
      }));
    }
  }, [bankData]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      if (activeTab === "branding") {
        const res = await fetch("/api/admin/settings/branding", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(branding),
        });
        const result = await res.json();
        if (!result.success) {
          throw new Error(result.error?.message || "저장 실패");
        }
        mutateBranding();
      } else if (activeTab === "payments") {
        const res = await fetch("/api/admin/settings/bank-info", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bankName: payments.bankName,
            accountNumber: payments.accountNumber,
            accountHolder: payments.accountHolder,
          }),
        });
        const result = await res.json();
        if (!result.success) {
          throw new Error(result.error?.message || "저장 실패");
        }
      }
      addToast("설정이 저장되었습니다.", "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "설정 저장에 실패했습니다.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">설정</h1>
        <p className="text-gray-600 mt-1">시스템 설정을 관리합니다</p>
      </div>

      <div className="flex gap-6">
        {/* 사이드바 탭 */}
        <div className="w-48 shrink-0">
          <nav className="space-y-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? "bg-blue-50 text-blue-700 font-medium"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* 설정 내용 */}
        <div className="flex-1">
          {activeTab === "branding" && (
            <BrandingTab branding={branding} setBranding={setBranding} />
          )}
          {activeTab === "general" && (
            <GeneralTab company={company} setCompany={setCompany} />
          )}
          {activeTab === "notifications" && (
            <NotificationsTab notifications={notifications} setNotifications={setNotifications} />
          )}
          {activeTab === "security" && (
            <SecurityTab security={security} setSecurity={setSecurity} />
          )}
          {activeTab === "payments" && (
            <PaymentsTab payments={payments} setPayments={setPayments} />
          )}
          {activeTab === "integrations" && <IntegrationsTab />}

          {/* 저장 버튼 */}
          <div className="flex justify-end mt-6">
            <Button onClick={handleSave} isLoading={isSaving}>
              <Save className="w-4 h-4 mr-2" />
              설정 저장
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
