import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";

export type AnalyticsFilters = { fromDate: string; toDate: string; granularity: "day" | "week" | "month"; vehicleId?: number; sort: "income" | "bookings" | "utilization" | "disputes" | "platformRevenue"; bookingPage?: number; disputePage?: number; page: number; pageSize: number };
export type OwnerTripRevenue = {
  rental: number; platformFee: number; directRental: number; walletSurcharge: number;
  externalSurcharge: number; surcharge: number; direct: number; beforeFee: number; afterFee: number;
};
export type ReceivedMetrics = {
  walletSurchargeIncome?: number; directRentalIncome?: number; externalSurchargeIncome?: number;
  totalReceived?: number; revenue?: OwnerTripRevenue | null; cancellationIncome?: number; totalOwnerIncome?: number | null;
};
export type AnalyticsMetrics = ReceivedMetrics & { platformRevenue: number; disputesCreated: number; openDisputes: number; resolvedDisputes: number; lifetimeDisputes: number; disputedBookings: number; vehicles: number; bookingsCreated: number; confirmedBookings: number; cancelledBookings: number; rejectedBookings: number; completedTrips: number; completedTripValue: number; walletIncome: number; bookingEarnings: number; sponsorIncome: number; incomeReversals: number; bookedDays: number; fleetDays: number; vehiclesWithoutBookings: number; reviewCount: number; averageRating: number | null; cancellationRate: number; utilizationRate: number };
export type VehicleAnalytics = AnalyticsMetrics & { vehicleId: number; name: string; licensePlate: string; vehicleType: string; status: string; imageUrl: string | null };
export type OwnerTrendPoint = ReceivedMetrics & { period: string; label: string; bookingsCreated: number; confirmedBookings: number; completedTrips: number; completedTripValue: number; walletIncome: number };
export type AnalyticsPeriod = { fromDate: string; toDate: string; granularity: string; days: number };
export type OwnerAnalytics = { isSystemScope: boolean; recentBookings?: OwnerRecentBooking[]; bookingHistory: AnalyticsPage<VehicleAnalyticsBooking>; disputes: AnalyticsPage<VehicleAnalyticsDispute>; period: AnalyticsPeriod; comparisonPeriod: AnalyticsPeriod; generatedAt: string; timeZone: string; summary: AnalyticsMetrics; previousSummary: AnalyticsMetrics; completedWithoutDateCount: number; vehicleOptions: { vehicleId: number; name: string; licensePlate: string }[]; trend: OwnerTrendPoint[]; topBookedVehicles: VehicleAnalytics[]; topIncomeVehicles: VehicleAnalytics[]; vehicles: { items: VehicleAnalytics[]; totalCount: number; page: number; pageSize: number; totalPages: number }; definitions: { key: string; label: string; description: string }[] };
export type AnalyticsPreset = "7" | "30" | "90" | "month" | "previousMonth";
export const presetLabels: { key: AnalyticsPreset; label: string }[] = [
  { key: "7", get label() { return i18n.t("owner:analytics.presets.days7"); } },
  { key: "30", get label() { return i18n.t("owner:analytics.presets.days30"); } },
  { key: "90", get label() { return i18n.t("owner:analytics.presets.days90"); } },
  { key: "month", get label() { return i18n.t("owner:analytics.presets.month"); } },
  { key: "previousMonth", get label() { return i18n.t("owner:analytics.presets.previousMonth"); } },
];
export const money = (value: number) => new Intl.NumberFormat(getFormatLocale(), { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);
export const number = (value: number) => new Intl.NumberFormat(getFormatLocale(), { maximumFractionDigits: 2 }).format(value);
export const percent = (value: number) => number(value) + "%";
export const shortDate = (value: string) => value.split("-").reverse().join("/");
export const vietnamToday = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const iso = (date: Date) => date.toISOString().slice(0, 10);
export function datePreset(preset: AnalyticsPreset, today = vietnamToday()) {
  const end = new Date(today + "T00:00:00Z"); const start = new Date(end);
  if (preset === "month") start.setUTCDate(1);
  else if (preset === "previousMonth") { end.setUTCDate(0); start.setUTCDate(1); start.setUTCMonth(start.getUTCMonth() - 1); }
  else start.setUTCDate(start.getUTCDate() - Number(preset) + 1);
  return { fromDate: iso(start), toDate: iso(end) };
}
export function defaultFilters(): AnalyticsFilters { return { ...datePreset("30"), granularity: "week", sort: "income", page: 1, pageSize: 10 }; }
export function validateDates(from: string, to: string, today = vietnamToday()) {
  const valid = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && iso(new Date(s)) === s;
  if (!valid(from) || !valid(to)) return i18n.t("owner:analytics.validation.invalidFormat");
  if (from < "2000-01-01" || from > to) return i18n.t("owner:analytics.validation.range");
  if (to > today) return i18n.t("owner:analytics.validation.future");
  if ((Date.parse(to) - Date.parse(from)) / 86400000 + 1 > 366) return i18n.t("owner:analytics.validation.maxRange");
  return "";
}
export function comparison(current: number, previous: number) {
  if (current === previous) return i18n.t("owner:analytics.comparison.unchanged");
  if (previous === 0) return current > 0 ? i18n.t("owner:analytics.comparison.newInPeriod") : i18n.t("owner:analytics.comparison.negativeAdjustment");
  const change = (current - previous) / Math.abs(previous) * 100;
  return i18n.t("owner:analytics.comparison.change", { change: (change >= 0 ? "+" : "") + number(change) });
}

export type AnalyticsPage<T> = { items: T[]; totalCount: number; page: number; pageSize: number; totalPages: number };
export type VehicleAnalyticsBooking = { id: number; bookingCode: string; createdAt: string; startDate: string; endDate: string; status: string; totalAmount: number };
export type VehicleAnalyticsDispute = { id: number; bookingId: number; bookingCode: string; createdAt: string; status: string; resolvedAt: string | null; isTrafficFine: boolean };
export type OwnerRecentBooking = Omit<VehicleAnalyticsBooking, "startDate" | "endDate"> & { vehicleId: number; depositRequired: number; directPlanned: number };
export type OwnerAnalyticsSection = "cash" | "bookings" | "promotions" | "cancellations";
export type OwnerAnalyticsBreakdownFilters = Pick<AnalyticsFilters, "fromDate" | "toDate" | "vehicleId" | "granularity"> & {
  section: OwnerAnalyticsSection; bookingPage?: number; bookingKeyword?: string; bookingStatus?: string; promotionId?: number; pageSize?: number;
};
export type OwnerCashBreakdown = {
  baseRental: number; depositPaid: number; depositHeld: number;
  trend: { period: string; baseRental: number; depositPaid: number }[];
};
export type OwnerBookingFinancials = VehicleAnalyticsBooking & {
  vehicleId: number; basePrice: number; depositRequired: number; depositPaid: number; depositHeld: number;
  securityDeposit: number; directPlanned: number; directReceived: number | null; walletIncome: number;
  walletSurcharge: number; externalSurcharge: number; promotionCode: string | null; promotionDiscount: number;
  ownerShare: number | null; platformShare: number | null; sponsorIncome: number; platformFee?: number;
  revenue?: OwnerTripRevenue; tripRevenue?: number; directTotalReceived?: number; totalReceived: number;
};
export type OwnerPromotionFinancials = {
  promotionId: number; name: string; code: string; trips: number; discount: number; ownerShare: number; platformShare: number;
};
export type OwnerAnalyticsBreakdown = {
  cash?: OwnerCashBreakdown | null; bookings?: AnalyticsPage<OwnerBookingFinancials> | null; promotions?: OwnerPromotionFinancials[] | null;
  cancellations?: OwnerCancellationBreakdown | null;
};
export type OwnerCancellationBooking = {
  id: number; bookingCode: string; vehicleId: number; vehicleName: string; licensePlate: string;
  lastRecordedAt: string; compensation: number; walletSurcharge: number; externalSurcharge: number;
  adjustments: number; totalIncome: number;
  transactions: { recordedAt: string; type: string; amount: number }[];
};
export type OwnerCancellationBreakdown = { totalIncome: number; bookings: AnalyticsPage<OwnerCancellationBooking> };
