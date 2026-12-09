import type { DriverLicenseExpiryState } from "./types";

export type LicenseExpiryInfo = {
  licenseExpiryDate?: string | null;
  licenseExpiryStatus?: string | null;
  expiryDate?: string | null;
  expiryStatus?: string | null;
  expiryState?: DriverLicenseExpiryState | null;
};

function calendarDate(value?: string | null): string | null {
  const text = value?.trim() ?? "";
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
  const dayFirst = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(text);
  if (!iso && !dayFirst) return null;
  const [year, month, day] = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : [Number(dayFirst![3]), Number(dayFirst![2]), Number(dayFirst![1])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function formatLicenseDate(value?: string | null): string {
  const date = calendarDate(value);
  return date ? date.split("-").reverse().join("/") : "-";
}

export function getLicenseExpiryState(info?: LicenseExpiryInfo | null, now = new Date()): DriverLicenseExpiryState {
  if (!info) return "Unknown";
  if ((info.licenseExpiryStatus ?? info.expiryStatus)?.toLowerCase() === "unlimited") return "Unlimited";
  const date = calendarDate(info.licenseExpiryDate ?? info.expiryDate);
  if (!date) return info.expiryState ?? "Unknown";
  const today = new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  return days < 0 ? "Expired" : days <= 30 ? "ExpiringSoon" : "Valid";
}
