import { prisma } from "@/lib/prisma";
import { cache } from "@/lib/cache";
import { DEFAULTS, type SiteConfig } from "@/lib/site-config-types";

export type { SiteConfig } from "@/lib/site-config-types";
export { DEFAULTS } from "@/lib/site-config-types";

const SITE_CONFIG_CACHE_KEY = "site-config";
const SITE_CONFIG_TTL = 300; // 5 minutes

const KEY_MAP: Record<string, keyof SiteConfig> = {
  site_name: "siteName",
  site_description: "siteDescription",
  site_tagline: "siteTagline",
  site_logo_url: "siteLogoUrl",
  site_logo_initial: "siteLogoInitial",
  site_contact_email: "siteContactEmail",
  site_contact_phone: "siteContactPhone",
  site_copyright: "siteCopyright",
  site_theme_preset: "siteThemePreset",
};

export async function getSiteConfig(): Promise<SiteConfig> {
  // Try cache first
  const cached = await cache.get<SiteConfig>(SITE_CONFIG_CACHE_KEY);
  if (cached) return cached;

  // Read from DB
  const settings = await prisma.systemSetting.findMany({
    where: { key: { startsWith: "site_" } },
  });

  const config = { ...DEFAULTS };
  for (const setting of settings) {
    const field = KEY_MAP[setting.key];
    if (field) {
      config[field] = setting.value;
    }
  }

  // Cache result
  await cache.set(SITE_CONFIG_CACHE_KEY, config, SITE_CONFIG_TTL);
  return config;
}

export async function updateSiteConfig(updates: Partial<SiteConfig>): Promise<SiteConfig> {
  const REVERSE_KEY_MAP: Record<string, string> = {};
  for (const [dbKey, configKey] of Object.entries(KEY_MAP)) {
    REVERSE_KEY_MAP[configKey] = dbKey;
  }

  for (const [configKey, value] of Object.entries(updates)) {
    const dbKey = REVERSE_KEY_MAP[configKey];
    if (dbKey && value !== undefined) {
      await prisma.systemSetting.upsert({
        where: { key: dbKey },
        update: { value: String(value) },
        create: { key: dbKey, value: String(value) },
      });
    }
  }

  // Invalidate cache
  await cache.del(SITE_CONFIG_CACHE_KEY);
  return getSiteConfig();
}
