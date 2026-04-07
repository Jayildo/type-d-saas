"use client";

import { createContext, useContext } from "react";
import useSWR from "swr";
import { DEFAULTS, type SiteConfig } from "@/lib/site-config-types";

interface SiteConfigContextValue {
  siteConfig: SiteConfig;
  isLoading: boolean;
}

const SiteConfigContext = createContext<SiteConfigContextValue>({
  siteConfig: DEFAULTS,
  isLoading: false,
});

function fetcher(url: string) {
  return fetch(url).then((res) => res.json());
}

export function SiteConfigProvider({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useSWR<{ success: boolean; data: SiteConfig }>(
    "/api/site-config",
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 300_000, // 5 min
    }
  );

  const siteConfig = data?.data ?? DEFAULTS;

  return (
    <SiteConfigContext.Provider value={{ siteConfig, isLoading }}>
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig(): SiteConfigContextValue {
  return useContext(SiteConfigContext);
}
