import type { DriverLicenseExpiryState } from "./types";

export type LicenseExpiryInfo = {
  licenseExpiryDate?: string | null;
  licenseExpiryStatus?: string | null;
  expiryDate?: string | null;
  expiryStatus?: string | null;
  expiryState?: DriverLicenseExpiryState | null;
};

export type LicenseBookingExpiryCheck = {
  blocked: boolean;
  state: DriverLicenseExpiryState;
  expiryDate: string | null;
  rentalEndDate: string | null;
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
  if ((info.licenseExpiryStatus ?? info.expiryStatus)?.toLowerCase() === "unknown") return "Unknown";
  if (!date) return info.expiryState ?? "Unknown";
  const today = new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
  const days = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
  return days < 0 ? "Expired" : days <= 30 ? "ExpiringSoon" : "Valid";
}

function vietnamCalendarDate(value?: string | null): string | null {
  const text = value?.trim() ?? "";
  const dateOnly = calendarDate(text);
  if (dateOnly) return dateOnly;
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,7})?)?(Z|[+-]\d{2}:\d{2})?$/i.exec(text);
  const day = match?.[1];
  if (!match || !day || !calendarDate(day) || Number(match[2]) > 23 || Number(match[3]) > 59 || Number(match[4] ?? 0) > 59) return null;
  // Inputs without an offset use Vietnam wall time, just like the booking API.
  if (!match[5]) return day;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : new Date(parsed.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

export function getLicenseBookingExpiryCheck(
  info?: LicenseExpiryInfo | null,
  rentalEndDate?: string | null,
  now = new Date(),
): LicenseBookingExpiryCheck {
  const state = getLicenseExpiryState(info, now);
  const expiryDate = calendarDate(info?.licenseExpiryDate ?? info?.expiryDate);
  const rentalEnd = vietnamCalendarDate(rentalEndDate);
  if (state === "Unlimited" || state === "Unknown" || !expiryDate) {
    return { blocked: state === "Expired", state, expiryDate, rentalEndDate: rentalEnd };
  }
  const today = new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
  const requiredThrough = rentalEnd && rentalEnd > today ? rentalEnd : today;
  return { blocked: expiryDate < requiredThrough, state, expiryDate, rentalEndDate: rentalEnd };
}
