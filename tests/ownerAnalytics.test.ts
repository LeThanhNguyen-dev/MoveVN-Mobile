import fixture from "./fixtures/owner-analytics.json";
import { beforeEach, expect, it, vi } from "vitest";
import { comparison, datePreset, validateDates, type AnalyticsFilters, type OwnerAnalyticsBreakdownFilters } from "@/features/ownerAnalytics/types";
import { amountText, bookingRevenue, chartDomain, ownerIncome, revenueChannels, trendValue } from "@/features/ownerAnalytics/financials";
import type { OwnerAnalytics, OwnerAnalyticsBreakdown, OwnerBookingFinancials, OwnerCancellationBreakdown, OwnerTripRevenue } from "@/features/ownerAnalytics/types";

function tripRevenue(rental = 6_000_000, platformFee = 600_000, directRental = 3_600_000, walletSurcharge = 150_000, externalSurcharge = 200_000): OwnerTripRevenue {
  return { rental, platformFee, directRental, walletSurcharge, externalSurcharge,
    surcharge: walletSurcharge + externalSurcharge, direct: directRental + externalSurcharge,
    beforeFee: rental + walletSurcharge + externalSurcharge, afterFee: rental + walletSurcharge + externalSurcharge - platformFee };
}
function analyticsReport(): OwnerAnalytics {
  const report: OwnerAnalytics = structuredClone(fixture);
  report.summary.revenue = tripRevenue(); report.summary.cancellationIncome = 180_000;
  report.previousSummary.cancellationIncome = 90_000;
  report.previousSummary.revenue = tripRevenue(4_000_000, 400_000, 2_400_000, 100_000, 100_000);
  for (const point of report.trend) {
    const fraction = point.completedTripValue / report.summary.completedTripValue;
    point.revenue = tripRevenue(6_000_000 * fraction, 600_000 * fraction, 3_600_000 * fraction, 150_000 * fraction, 200_000 * fraction);
    point.cancellationIncome = 180_000 * fraction;
  }
  for (const vehicle of [...report.topIncomeVehicles, ...report.topBookedVehicles, ...report.vehicles.items]) {
    vehicle.revenue = vehicle.vehicleId === 3 ? tripRevenue(0, 0, 0, 0, 0) : tripRevenue(3_000_000, 300_000, 1_800_000, 75_000, 100_000);
    vehicle.cancellationIncome = vehicle.vehicleId === 1 ? 180_000 : 0;
  }
  report.recentBookings = [{ id: 501, vehicleId: 1, bookingCode: "BK-DETAIL", createdAt: "2026-10-05T03:00:00Z", status: "Completed", totalAmount: 1_000_000, depositRequired: 400_000, directPlanned: 600_000 }];
  return report;
}
const booking: OwnerBookingFinancials = {
  id: 501, vehicleId: 1, bookingCode: "BK-DETAIL", createdAt: "2026-10-05T03:00:00Z", startDate: "2026-10-06T03:00:00Z", endDate: "2026-10-07T03:00:00Z",
  status: "Completed", basePrice: 1_100_000, totalAmount: 1_000_000, depositRequired: 400_000, depositPaid: 400_000, depositHeld: 0, securityDeposit: 2_000_000,
  directPlanned: 600_000, directReceived: null, walletIncome: 350_000, walletSurcharge: 50_000, externalSurcharge: 70_000,
  promotionCode: "MOVE100", promotionDiscount: 100_000, ownerShare: 20_000, platformShare: 80_000, sponsorIncome: 80_000,
  platformFee: 100_000, revenue: tripRevenue(1_000_000, 100_000, 600_000, 50_000, 70_000), tripRevenue: 1_120_000, totalReceived: 420_000,
};
function analyticsBreakdown(): OwnerAnalyticsBreakdown {
  return {
    cancellations: cancellationBreakdown(),
    cash: { baseRental: 6_500_000, depositPaid: 2_400_000, depositHeld: 400_000, trend: [] },
    bookings: { items: [structuredClone(booking)], page: 1, pageSize: 10, totalPages: 2, totalCount: 12 },
    promotions: [{ promotionId: 71, code: "MOVE100", name: "Ưu đãi mùa thu", trips: 3, discount: 300_000, ownerShare: 60_000, platformShare: 240_000 }],
  };
}
function cancellationBreakdown(): OwnerCancellationBreakdown {
  return { totalIncome: 180_000, bookings: { page: 1, pageSize: 5, totalPages: 1, totalCount: 1, items: [{
    id: 404, bookingCode: "BK-CANCEL-404", vehicleId: 1, vehicleName: "Toyota Vios", licensePlate: "43A-12345",
    lastRecordedAt: "2026-10-02T03:10:00Z", compensation: 150_000, walletSurcharge: 50_000, externalSurcharge: 10_000,
    adjustments: -30_000, totalIncome: 180_000,
    transactions: [
      { recordedAt: "2026-10-01T02:00:00Z", type: "BookingEarning", amount: 150_000 },
      { recordedAt: "2026-10-01T02:30:00Z", type: "Penalty", amount: 50_000 },
      { recordedAt: "2026-10-02T03:00:00Z", type: "ExternalSurcharge", amount: 10_000 },
      { recordedAt: "2026-10-02T03:10:00Z", type: "BookingEarningReversal", amount: -30_000 },
    ],
  }] } };
}

const mocks = vi.hoisted(() => ({ get: vi.fn(), share: vi.fn(), available: vi.fn(), write: vi.fn(), remove: vi.fn() }));
vi.mock("@/services/apiClient", () => ({ apiClient: { get: mocks.get } }));
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("expo-file-system", () => ({ Paths: { cache: "file:///cache" }, File: class {
  uri = "file:///cache/analytics.xlsx"; exists = true; write = mocks.write; delete = mocks.remove;
} }));
vi.mock("expo-sharing", () => ({ isAvailableAsync: mocks.available, shareAsync: mocks.share }));
import { getOwnerAnalytics, getOwnerAnalyticsBreakdown } from "@/features/ownerAnalytics/service";
import { downloadOwnerWorkbook } from "@/features/ownerAnalytics/downloadWorkbook";

const filters: AnalyticsFilters = { fromDate: "2026-10-01", toDate: "2026-10-07", granularity: "day", vehicleId: 2, sort: "income", page: 1, pageSize: 10 };
beforeEach(() => { vi.clearAllMocks(); mocks.available.mockResolvedValue(true); mocks.share.mockResolvedValue(undefined); });

it("builds calendar presets correctly across year and leap-month boundaries", () => {
  expect(datePreset("previousMonth", "2026-01-15")).toEqual({ fromDate: "2025-12-01", toDate: "2025-12-31" });
  expect(datePreset("previousMonth", "2024-03-31")).toEqual({ fromDate: "2024-02-01", toDate: "2024-02-29" });
  expect(datePreset("7", "2026-01-03")).toEqual({ fromDate: "2025-12-28", toDate: "2026-01-03" });
  expect(validateDates("2026-02-31", "2026-03-01", "2026-10-22")).toContain("hợp lệ");
  expect(validateDates("2026-10-08", "2026-10-01", "2026-10-22")).toContain("không được sau");
  expect(validateDates("2025-01-01", "2026-10-01", "2026-10-22")).toContain("366 ngày");
  expect(validateDates("2026-10-01", "2026-10-23", "2026-10-22")).toContain("tương lai");
});
it("does not invent percentage growth when the comparison period is zero", () => {
  expect(comparison(500, 0)).toBe("Mới phát sinh trong kỳ");
  expect(comparison(-50, 0)).toBe("Phát sinh điều chỉnh giảm");
  expect(comparison(0, 0)).toBe("Không đổi so với kỳ trước");
  expect(comparison(50, 100)).toBe("-50% so với kỳ trước");
  expect(comparison(-50, -100)).toBe("+50% so với kỳ trước");
});
it("sends vehicle and date filters through the authenticated API and supports cancellation", async () => {
  const data = structuredClone(fixture);
  const signal = new AbortController().signal;
  mocks.get.mockResolvedValue({ data: { status: true, data } });
  expect(await getOwnerAnalytics(filters, signal)).toEqual(data);
  expect(mocks.get).toHaveBeenCalledWith("/api/owner/analytics", { params: filters, signal });
});
it("does not pretend an unsuccessful API response is an empty fleet", async () => {
  mocks.get.mockResolvedValue({ data: { status: false, message: "Không có quyền", data: null } });
  await expect(getOwnerAnalytics(filters)).rejects.toThrow("Không có quyền");
});
it("requests booking reconciliation with existing date, vehicle, status, search and promotion filters", async () => {
  const params: OwnerAnalyticsBreakdownFilters = { fromDate: filters.fromDate, toDate: filters.toDate, granularity: "week", vehicleId: 2, section: "bookings", bookingPage: 2, bookingKeyword: "BK-DETAIL", bookingStatus: "Completed", promotionId: 71 };
  const data = analyticsBreakdown(); const signal = new AbortController().signal;
  mocks.get.mockResolvedValue({ data: { status: true, data } });
  expect(await getOwnerAnalyticsBreakdown(params, signal)).toEqual(data);
  expect(mocks.get).toHaveBeenCalledWith("/api/owner/analytics/breakdown", { params, signal });
});
it("accepts an empty promotion list and rejects a missing requested section", async () => {
  const params = { fromDate: filters.fromDate, toDate: filters.toDate, granularity: filters.granularity, section: "promotions" } as const;
  const signal = new AbortController().signal;
  mocks.get.mockResolvedValue({ data: { status: true, data: { promotions: [] } } });
  expect(await getOwnerAnalyticsBreakdown(params, signal)).toEqual({ promotions: [] });
  mocks.get.mockResolvedValue({ data: { status: true, data: { promotions: null } } });
  await expect(getOwnerAnalyticsBreakdown(params, signal)).rejects.toThrow();
  mocks.get.mockResolvedValue({ data: { status: false, message: "Không có quyền", data: null } });
  await expect(getOwnerAnalyticsBreakdown(params, signal)).rejects.toThrow("Không có quyền");
});
it("allocates completed-trip revenue once, independently of wallet transactions and sponsorship", () => {
  const report = analyticsReport(); const revenue = report.summary.revenue!;
  const channels = revenueChannels(revenue);
  expect(channels).toEqual({ walletRental: 1_800_000, wallet: 1_950_000 });
  expect(channels.wallet + revenue.direct).toBe(revenue.afterFee);
  expect(revenue.afterFee).toBe(5_750_000);
  expect(revenue.afterFee).not.toBe(report.summary.walletIncome + revenue.direct);
  expect(bookingRevenue(booking)).toBe(booking.revenue);
});
it("adds recorded cancellation income once and leaves missing data unknown", () => {
  const summary = analyticsReport().summary;
  expect(ownerIncome(summary)).toBe(5_930_000);
  expect(ownerIncome({ ...summary, cancellationIncome: -180_000 })).toBe(5_570_000);
  expect(ownerIncome({ ...summary, cancellationIncome: 0 })).toBe(5_750_000);
  expect(ownerIncome({ ...summary, cancellationIncome: undefined })).toBeUndefined();
  expect(ownerIncome({ ...summary, revenue: undefined })).toBeUndefined();
  expect(ownerIncome({ ...summary, cancellationIncome: Number.NaN })).toBeUndefined();
});
it("requests cancellation details with the selected scope and five bookings per page", async () => {
  const params: OwnerAnalyticsBreakdownFilters = { section: "cancellations", fromDate: filters.fromDate, toDate: filters.toDate, granularity: "day", vehicleId: 2, bookingPage: 2, pageSize: 5 };
  const data = analyticsBreakdown(); const signal = new AbortController().signal;
  mocks.get.mockResolvedValue({ data: { status: true, data } });
  expect(await getOwnerAnalyticsBreakdown(params, signal)).toEqual(data);
  expect(mocks.get).toHaveBeenCalledWith("/api/owner/analytics/breakdown", { params, signal });
  mocks.get.mockResolvedValue({ data: { status: true, data: { cancellations: null } } });
  await expect(getOwnerAnalyticsBreakdown(params, signal)).rejects.toThrow();
});
it("keeps unknown fees unknown in an older response instead of assuming zero fees", () => {
  const fallback = { ...booking, revenue: undefined, platformFee: undefined };
  const amounts = bookingRevenue(fallback);
  expect(amounts).toMatchObject({ direct: 670_000, beforeFee: 1_120_000, platformFee: null, afterFee: null });
  expect(amountText(amounts.afterFee)).toBe("—");
  expect(bookingRevenue({ ...fallback, platformFee: 100_000 }).afterFee).toBe(1_020_000);
  expect(bookingRevenue({ ...fallback, platformFee: 0 }).afterFee).toBe(1_120_000);
  expect(amountText(0)).not.toBe("—");
  expect(amountText(Number.NaN)).toBe("—");
});
it("plots signed adjustments about zero and distinguishes missing revenue from zero", () => {
  expect(chartDomain([-50, 100])).toEqual({ min: -50, max: 100 });
  expect(chartDomain([-50, -10])).toEqual({ min: -50, max: 0 });
  expect(chartDomain([])).toEqual({ min: 0, max: 1 });
  const point = analyticsReport().trend[0]!;
  expect(trendValue({ ...point, revenue: undefined }, "revenue")).toBeNull();
  expect(trendValue({ ...point, revenue: tripRevenue(0, 0, 0, 0, 0) }, "revenue")).toBe(0);
  expect(trendValue({ ...point, walletIncome: -50 }, "walletIncome")).toBe(-50);
});
it("downloads a filtered workbook and shares Excel with its proper native content type", async () => {
  const data = new Uint8Array([0x50, 0x4b, 3, 4]).buffer; mocks.get.mockResolvedValue({ data });
  await downloadOwnerWorkbook(filters);
  expect(mocks.get).toHaveBeenCalledWith("/api/owner/analytics/export", expect.objectContaining({ params: filters, responseType: "arraybuffer" }));
  expect(mocks.write).toHaveBeenCalledWith(new Uint8Array(data));
  expect(mocks.share).toHaveBeenCalledWith("file:///cache/analytics.xlsx", expect.objectContaining({ mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  expect(mocks.remove).toHaveBeenCalledTimes(1);
});
it("rejects disguised error files and cleans up when native sharing fails", async () => {
  mocks.get.mockResolvedValue({ data: new TextEncoder().encode('{"error":"unauthorized"}').buffer });
  await expect(downloadOwnerWorkbook(filters)).rejects.toThrow("Excel hợp lệ");
  expect(mocks.write).not.toHaveBeenCalled(); expect(mocks.share).not.toHaveBeenCalled();
  mocks.get.mockResolvedValue({ data: new Uint8Array([0x50, 0x4b, 3, 4]).buffer }); mocks.share.mockRejectedValue(new Error("share failed"));
  await expect(downloadOwnerWorkbook(filters)).rejects.toThrow("share failed"); expect(mocks.remove).toHaveBeenCalledTimes(1);
});
