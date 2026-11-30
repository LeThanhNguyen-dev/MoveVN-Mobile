import { money, type OwnerBookingFinancials, type OwnerTrendPoint, type OwnerTripRevenue, type ReceivedMetrics } from "./types";

// Missing cancellation income in an older response is unknown, never an inferred zero.
export function ownerIncome(metrics: Pick<ReceivedMetrics, "revenue" | "cancellationIncome">) {
  return metrics.revenue && Number.isFinite(metrics.revenue.afterFee) && metrics.cancellationIncome != null && Number.isFinite(metrics.cancellationIncome)
    ? metrics.revenue.afterFee + metrics.cancellationIncome : undefined;
}

// Keep completed-trip revenue separate from wallet ledger activity, as on Web.
export function revenueChannels(revenue: OwnerTripRevenue) {
  const walletRental = revenue.rental - revenue.directRental - revenue.platformFee;
  return { walletRental, wallet: walletRental + revenue.walletSurcharge };
}

export const amountText = (amount: number | null | undefined) =>
  amount == null || !Number.isFinite(amount) ? "—" : money(amount);

export function bookingRevenue(booking: OwnerBookingFinancials) {
  if (booking.revenue) return booking.revenue;
  const surcharge = booking.walletSurcharge + booking.externalSurcharge;
  const beforeFee = booking.tripRevenue ?? booking.totalAmount + surcharge;
  return {
    rental: booking.totalAmount, directRental: booking.directPlanned,
    walletSurcharge: booking.walletSurcharge, externalSurcharge: booking.externalSurcharge,
    surcharge, direct: booking.directPlanned + booking.externalSurcharge, beforeFee,
    platformFee: booking.platformFee ?? null,
    afterFee: booking.platformFee == null ? null : beforeFee - booking.platformFee,
  };
}

export type TrendMetric = "revenue" | "confirmedBookings" | "completedTrips" | "walletIncome";
export function trendValue(point: OwnerTrendPoint, metric: TrendMetric): number | null {
  return metric === "revenue" ? point.revenue?.afterFee ?? null : point[metric];
}

export function chartDomain(values: number[]) {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  return { min, max: max === min ? min + 1 : max };
}

export type BookingReportFilters = { page: number; keyword: string; status: string; promotionId?: number; requestedId?: number };
export const emptyBookingFilters = (): BookingReportFilters => ({ page: 1, keyword: "", status: "" });
