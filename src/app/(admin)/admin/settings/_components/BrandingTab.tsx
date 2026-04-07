"use client";

import { Palette } from "lucide-react";
import { Card, CardBody } from "@/components/ui";
import { ThemePresetSelector } from "@/components/ui/ThemePresetSelector";

export interface BrandingSettings {
  siteName: string;
  siteDescription: string;
  siteTagline: string;
  siteLogoUrl: string;
  siteLogoInitial: string;
  siteContactEmail: string;
  siteContactPhone: string;
  siteCopyright: string;
  siteThemePreset: string;
}

interface BrandingTabProps {
  branding: BrandingSettings;
  setBranding: (value: BrandingSettings) => void;
}

export function BrandingTab({ branding, setBranding }: BrandingTabProps) {
  return (
    <Card>
      <CardBody>
        <h2 className="text-lg font-semibold text-gray-900 mb-6">
          <Palette className="w-5 h-5 inline mr-2" />
          브랜딩 설정
        </h2>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                사이트 이름
              </label>
              <input
                type="text"
                value={branding.siteName}
                onChange={(e) => setBranding({ ...branding, siteName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                로고 이니셜 (1~2자)
              </label>
              <input
                type="text"
                value={branding.siteLogoInitial}
                maxLength={2}
                onChange={(e) => setBranding({ ...branding, siteLogoInitial: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                사이트 설명 (짧은)
              </label>
              <input
                type="text"
                value={branding.siteDescription}
                onChange={(e) => setBranding({ ...branding, siteDescription: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                사이트 태그라인
              </label>
              <input
                type="text"
                value={branding.siteTagline}
                onChange={(e) => setBranding({ ...branding, siteTagline: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                로고 이미지 URL (선택)
              </label>
              <input
                type="url"
                value={branding.siteLogoUrl}
                onChange={(e) => setBranding({ ...branding, siteLogoUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                문의 이메일
              </label>
              <input
                type="email"
                value={branding.siteContactEmail}
                onChange={(e) => setBranding({ ...branding, siteContactEmail: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                문의 전화번호 (선택)
              </label>
              <input
                type="tel"
                value={branding.siteContactPhone}
                onChange={(e) => setBranding({ ...branding, siteContactPhone: e.target.value })}
                placeholder="02-1234-5678"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                저작권 표시 (예: 2026 Type D)
              </label>
              <input
                type="text"
                value={branding.siteCopyright}
                onChange={(e) => setBranding({ ...branding, siteCopyright: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                테마 프리셋
              </label>
              <ThemePresetSelector
                selectedId={branding.siteThemePreset}
                onSelect={(id) => setBranding({ ...branding, siteThemePreset: id })}
              />
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
