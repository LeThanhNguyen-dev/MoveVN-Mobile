import i18n from "@/i18n";
import { rentalTimestamp } from "./rentalAvailability";

export const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export const MONTHS_VI = [
  "Thg 1",
  "Thg 2",
  "Thg 3",
  "Thg 4",
  "Thg 5",
  "Thg 6",
  "Thg 7",
  "Thg 8",
  "Thg 9",
  "Thg 10",
  "Thg 11",
  "Thg 12",
];

export const DAYS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export const DEFAULT_HOUR = "08:00";

export const HOUR_OPTIONS: string[] = Array.from(
  { length: 24 },
  (_, hour) => `${String(hour).padStart(2, "0")}:00`,
);

export function formatDateValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateValue(value: string): Date | null {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function getHour(value: string): string {
  return value.slice(11, 16) || DEFAULT_HOUR;
}

export function withDateAndHour(date: Date, hour: string): string {
  return `${formatDateValue(date)}T${hour}`;
}

export function formatPeriodPart(value: string): string {
  const date = parseDateValue(value);
  if (!date) return "...";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const weekday = DAYS_VI[date.getDay()] ?? "";
  return `${getHour(value)} ${weekday}, ${day}/${month}`;
}

export function formatPeriodSummary(startDate: string, endDate: string): string {
  if (!startDate && !endDate) return i18n.t("common:rentalPicker.selectPrompt");
  return `${formatPeriodPart(startDate)} - ${formatPeriodPart(endDate)}`;
}

export function calculateRentalDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 0;
  const duration = rentalTimestamp(endDate) - rentalTimestamp(startDate);
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  return Math.ceil(duration / MILLISECONDS_PER_DAY);
}

export function isPastHour(dateValue: string, hour: string, now = Date.now()): boolean {
  return rentalTimestamp(`${dateValue.slice(0, 10)}T${hour}`) <= now;
}

export function getFirstAvailableHour(date: Date, preferredHour: string, isUnavailable: (hour: string) => boolean = () => false): string | null {
  const dateValue = formatDateValue(date);
  return [preferredHour, ...HOUR_OPTIONS].find((hour) => !isPastHour(dateValue, hour) && !isUnavailable(hour)) ?? null;
}

export function getRangeError(startDate: string, endDate: string): string {
  if (startDate && endDate && rentalTimestamp(endDate) <= rentalTimestamp(startDate)) {
    return i18n.t("common:rentalPicker.endBeforeStart");
  }
  return "";
}

export function getDefaultRentalPeriod(now = new Date()): { startDate: string; endDate: string } {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  const toLocal = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  return { startDate: toLocal(start), endDate: toLocal(end) };
}
