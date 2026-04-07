export interface SiteConfig {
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

export const DEFAULTS: SiteConfig = {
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
