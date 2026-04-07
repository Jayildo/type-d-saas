import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: "KRW" | "CNY" = "KRW"): string {
  return new Intl.NumberFormat("ko-KR", {
    style: "currency",
    currency,
    minimumFractionDigits: currency === "CNY" ? 2 : 0,
  }).format(amount);
}

export function formatDate(date: Date | string, format: "short" | "long" | "relative" = "short"): string {
  const d = typeof date === "string" ? new Date(date) : date;

  if (format === "relative") {
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "방금 전";
    if (minutes < 60) return `${minutes}분 전`;
    if (hours < 24) return `${hours}시간 전`;
    if (days < 7) return `${days}일 전`;
  }

  if (format === "long") {
    return d.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return d.toLocaleDateString("ko-KR", {
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  });
}

export function generateOrderNumber(warehouseCode: string = "W"): string {
  const now = new Date();
  const datePart = now.toISOString().slice(2, 10).replace(/-/g, "").slice(0, 6);
  const randomPart = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `${datePart}-${warehouseCode}-D-${randomPart}`;
}

export function generateOutboundNumber(): string {
  const now = new Date();
  const datePart = now.toISOString().slice(2, 10).replace(/-/g, "").slice(0, 6);
  const randomPart = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `OB-${datePart}-${randomPart}`;
}

export function validateCustomsCode(code: string): boolean {
  return /^P\d{12}$/.test(code);
}

export function validatePhone(phone: string): boolean {
  return /^01[0-9]-?\d{3,4}-?\d{4}$/.test(phone.replace(/-/g, ""));
}

export function calculateVolumeWeight(width: number, height: number, depth: number): number {
  return (width * height * depth) / 6000;
}

export function calculateCBM(width: number, height: number, depth: number): number {
  return (width * height * depth) / 1000000;
}

export function getChargeableWeight(actualWeight: number, volumeWeight: number): number {
  return Math.max(actualWeight, volumeWeight);
}

export function generateInvoiceNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `INV-${yy}${mm}${dd}-${rand}`;
}

export function generatePurchaseOrderNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
  return `PO-${yy}${mm}${dd}-${rand}`;
}

export function generateCSV(rows: Record<string, unknown>[], headers: { key: string; label: string }[]): string {
  const headerRow = headers.map(h => h.label).join(",");
  const dataRows = rows.map(row =>
    headers.map(h => {
      const val = row[h.key];
      const str = val == null ? "" : String(val);
      // Escape quotes and wrap in quotes if contains comma/quote/newline
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    }).join(",")
  );
  return [headerRow, ...dataRows].join("\n");
}

export function safeParseInt(value: string | null, defaultValue: number, max?: number): number {
  const parsed = parseInt(value || String(defaultValue));
  if (isNaN(parsed) || parsed < 1) return defaultValue;
  return max ? Math.min(parsed, max) : parsed;
}

export function downloadCSV(csv: string, filename: string): void {
  const BOM = "\uFEFF";
  const blob = new Blob([BOM + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
