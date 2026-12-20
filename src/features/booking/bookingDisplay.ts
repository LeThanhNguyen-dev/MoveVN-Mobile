import i18n from "@/i18n";
import { translatedLabels } from "@/i18n/liveLabels";
import type { BookingResponse, InspectionReportResponse } from "./types";

export type BookingRole = "Owner" | "Customer";
export type InspectionType = "CheckIn" | "CheckOut";
export { MAX_INSPECTION_PHOTOS } from "./inspectionGuide";
import { MAX_INSPECTION_PHOTOS } from "./inspectionGuide";
export const MAX_INSPECTION_PHOTO_BYTES = 5 * 1024 * 1024;

// Three statuses read differently on this screen than in the shared booking labels,
// so they live in the mobile namespace. Both maps expose lazy getters; copying the
// property descriptors (not the values) keeps them resolving on each read.
const sharedStatusLabels = translatedLabels("booking", {
  Pending: "status.pending",
  DepositPaid: "status.depositPaid",
  Confirmed: "status.confirmed",
  Returning: "status.returning",
  Completed: "status.completed",
  Rejected: "status.rejected",
  Cancelled: "status.cancelled",
});
const mobileStatusLabels = translatedLabels("mobile", {
  Approved: "trip.status.approved",
  InProgress: "trip.status.inProgress",
  Returned: "trip.status.returned",
});

export const BOOKING_STATUS_LABELS: Record<string, string> = Object.defineProperties(
  sharedStatusLabels,
  Object.getOwnPropertyDescriptors(mobileStatusLabels),
) as Record<string, string>;

export function parseServerDate(value: string): Date {
  // PostgreSQL DateTime values can arrive without a zone; the API stores UTC.
  return new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`);
}

export function formatVietnamDateTime(value?: string | number | Date | null, fallback = "—"): string {
  if (value == null || value === "") return fallback;
  const date = typeof value === "string" ? parseServerDate(value) : new Date(value);
  if (!Number.isFinite(date.getTime())) return fallback;
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(vn.getUTCHours())}:${pad(vn.getUTCMinutes())}:${pad(vn.getUTCSeconds())} · ${pad(vn.getUTCDate())}/${pad(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()}`;
}

export function formatVietnamDate(value?: string | number | Date | null, fallback = "—"): string {
  if (value == null || value === "") return fallback;
  const date = typeof value === "string" ? parseServerDate(value) : new Date(value);
  if (!Number.isFinite(date.getTime())) return fallback;
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(vn.getUTCDate())}/${pad(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()}`;
}

export function formatMoney(value: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
}

export function getLatestInspectionReport(
  reports: InspectionReportResponse[],
  type: InspectionType,
): InspectionReportResponse | undefined {
  return reports
    .filter((report) => report.type === type)
    .sort((a, b) => (b.version ?? 1) - (a.version ?? 1) || +parseServerDate(b.createdAt) - +parseServerDate(a.createdAt))[0];
}

export function actualHandoverTimes(
  booking: Pick<BookingResponse, "pickupConfirmedAt" | "actualReturnAt" | "returnedAt">,
  reports: InspectionReportResponse[],
) {
  const checkIn = getLatestInspectionReport(reports, "CheckIn");
  const checkOut = getLatestInspectionReport(reports, "CheckOut");
  return {
    pickup: booking.pickupConfirmedAt ?? checkIn?.createdAt ?? null,
    returned: checkOut?.actualReturnAt ?? booking.actualReturnAt ?? checkOut?.createdAt ?? booking.returnedAt ?? null,
  };
}

export function ownerEscrowSettlement(
  booking: Pick<BookingResponse, "escrowAmount" | "platformFee" | "escrowStatus">,
) {
  const held = Math.max(booking.escrowAmount, 0);
  const feeFromEscrow = Math.max(0, Math.min(booking.platformFee, held));
  return {
    held,
    feeFromEscrow,
    netReceive: Math.max(held - feeFromEscrow, 0),
    status: booking.escrowStatus,
  };
}

export function bookingPaymentState(booking: Pick<BookingResponse, "status" | "escrowStatus" | "totalAmount" | "escrowAmount" | "remainingAmount">) {
  const closed = ["Cancelled", "Rejected"].includes(booking.status);
  return {
    closed,
    depositPaid: ["DepositPaid", "Confirmed", "InProgress", "Returning", "Returned", "Completed"].includes(booking.status),
    released: booking.escrowStatus === "Released",
    pickupCompleted: ["InProgress", "Returning", "Returned", "Completed"].includes(booking.status),
    showOwnerSettlement: !closed && ["Held", "Released"].includes(booking.escrowStatus) && booking.escrowAmount > 0,
    remaining: closed ? 0 : Math.max(booking.remainingAmount ?? (booking.totalAmount - (booking.escrowStatus === "None" ? 0 : booking.escrowAmount)), 0),
  };
}

export function escrowStatusPresentation(status: string): {
  labelKey: "booking:detail.escrowHeld" | "booking:detail.escrowReleased" | "booking:detail.escrowRefunded";
  tone: "brand" | "mint" | "danger";
} {
  if (status === "Released") return { labelKey: "booking:detail.escrowReleased", tone: "mint" };
  if (status === "Refunded") return { labelKey: "booking:detail.escrowRefunded", tone: "danger" };
  return { labelKey: "booking:detail.escrowHeld", tone: "brand" };
}

export function inspectionLabel(type: InspectionType): string {
  return i18n.t(type === "CheckIn" ? "mobile:trip.display.checkIn" : "mobile:trip.display.checkOut");
}

export function inspectionWatermark(bookingCode: string, type: InspectionType, capturedAt: string): string[] {
  return [
    `MoveVN | ${bookingCode} | ${type === "CheckIn" ? "CHECK-IN" : "CHECK-OUT"}`,
    `${formatVietnamDateTime(capturedAt)} (UTC+07:00)`,
  ];
}

export function inspectionAvailability(
  booking: BookingResponse, role: BookingRole, type: InspectionType,
  reports: InspectionReportResponse[], now = Date.now(),
) {
  const report = reports.find((item) => item.type === type);
  const statusAllowed = type === "CheckIn" ? booking.status === "DepositPaid" : ["InProgress", "Returning"].includes(booking.status);
  const pickupReached = parseServerDate(checkoutStartDate(booking)).getTime() <= now;
  const timeAllowed = type === "CheckIn" ? booking.canCheckInNow === true : pickupReached;
  return {
    report, pickupReached,
    canCreate: role === "Owner" && statusAllowed && timeAllowed && (!report || (type === "CheckIn" && report.requiresRevision === true)),
    canConfirm: role === "Customer" && statusAllowed && timeAllowed && !!report && !report.requiresRevision && !report.isCustomerConfirmed,
  };
}

export function validateInspectionFields(odometer: string, damageNoted: boolean, description: string, photoCount: number): string | null {
  if (photoCount < 1 || photoCount > MAX_INSPECTION_PHOTOS) return i18n.t("mobile:trip.display.photoCount");
  if (odometer.trim() && (!/^\d+$/.test(odometer.trim()) || Number(odometer) > 2147483647)) {
    return i18n.t("booking:detail.validationOdometerInvalid");
  }
  if (damageNoted && !description.trim()) return i18n.t("mobile:trip.display.damageDescription");
  return null;
}

export function canReportNoShow(booking: BookingResponse, reports: InspectionReportResponse[], now = Date.now()): boolean {
  return booking.status === "DepositPaid" && parseServerDate(booking.startDate).getTime() <= now && !reports.some(r => r.type === "CheckIn");
}

export function canOwnerCancel(booking: BookingResponse, now = Date.now()): boolean {
  return ["Approved", "DepositPaid"].includes(booking.status) && parseServerDate(booking.startDate).getTime() > now;
}

export function isDepositExpired(booking: BookingResponse, now = Date.now()): boolean {
  return !booking.paymentDueAt || parseServerDate(booking.paymentDueAt).getTime() <= now || parseServerDate(booking.startDate).getTime() <= now;
}

// Once InProgress, confirmed pickup time is the actual trip start; otherwise fallback to scheduled start.
export function checkoutStartDate(booking: Pick<BookingResponse, "startDate" | "pickupConfirmedAt" | "statusHistory">): string {
  const inProgress = [
    ...(booking.pickupConfirmedAt ? [booking.pickupConfirmedAt] : []),
    ...(booking.statusHistory ?? []).filter(h => h.toStatus === "InProgress").map(h => h.createdAt),
  ];
  const anchor = inProgress.length > 0
    ? inProgress.reduce((first, value) => parseServerDate(value).getTime() < parseServerDate(first).getTime() ? value : first)
    : booking.startDate;
  return new Date(Math.floor(parseServerDate(anchor).getTime() / 60000) * 60000).toISOString();
}
