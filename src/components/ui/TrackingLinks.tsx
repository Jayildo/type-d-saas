"use client";

import { ExternalLink, Truck } from "lucide-react";
import { getTrackingUrl, getCarrierName } from "@/lib/tracking";

interface TrackingLinksProps {
  intlCarrier?: string | null;
  intlTrackingNumber?: string | null;
  domesticCarrier?: string | null;
  domesticTrackingNo?: string | null;
}

export function TrackingLinks({
  intlCarrier,
  intlTrackingNumber,
  domesticCarrier,
  domesticTrackingNo,
}: TrackingLinksProps) {
  const links: { label: string; carrier: string; trackingNo: string; url: string | null }[] = [];

  if (intlCarrier && intlTrackingNumber) {
    links.push({
      label: "국제배송",
      carrier: intlCarrier,
      trackingNo: intlTrackingNumber,
      url: getTrackingUrl(intlCarrier, intlTrackingNumber),
    });
  }

  if (domesticCarrier && domesticTrackingNo) {
    links.push({
      label: "국내배송",
      carrier: domesticCarrier,
      trackingNo: domesticTrackingNo,
      url: getTrackingUrl(domesticCarrier, domesticTrackingNo),
    });
  }

  if (links.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-1">
        <Truck className="w-4 h-4" />
        배송 추적
      </p>
      {links.map((link) => (
        <div
          key={link.label}
          className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 rounded-lg p-3"
        >
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">{link.label}</p>
            <p className="text-sm font-medium text-gray-900 dark:text-white">
              {getCarrierName(link.carrier)} - {link.trackingNo}
            </p>
          </div>
          {link.url ? (
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              추적하기
            </a>
          ) : (
            <span className="text-xs text-gray-400">추적 URL 미지원</span>
          )}
        </div>
      ))}
    </div>
  );
}
