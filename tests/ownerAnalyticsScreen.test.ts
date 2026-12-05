import React from "react";
import fixture from "./fixtures/owner-analytics.json";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { OwnerAnalytics, OwnerAnalyticsBreakdown, OwnerBookingFinancials, OwnerCancellationBreakdown, OwnerTripRevenue } from "@/features/ownerAnalytics/types";
import type { AuthUser } from "@/features/auth/types";
import i18n from "@/i18n";

vi.stubGlobal("React", React); vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ get: vi.fn(), breakdown: vi.fn(), download: vi.fn() }));
vi.mock("@/features/ownerAnalytics/service", () => ({ getOwnerAnalytics: mocks.get, getOwnerAnalyticsBreakdown: mocks.breakdown }));
vi.mock("@/features/ownerAnalytics/downloadWorkbook", () => ({ downloadOwnerWorkbook: mocks.download }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (_e: unknown, fallback: string) => fallback }));
vi.mock("@/features/app/components/AppDashboardHeader", () => ({ default: () => null }));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaView: "SafeAreaView", useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock("@/features/disputes/screens/DisputeDetailScreen", () => ({ default: () => null }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", TextInput: "TextInput", Pressable: "Pressable", ScrollView: "ScrollView", ActivityIndicator: "ActivityIndicator", RefreshControl: "RefreshControl", StyleSheet: { create: (x: unknown) => x, hairlineWidth: 1, absoluteFill: {} },
  Animated: { Value: class { setValue() {} }, View: "AnimatedView", timing: () => ({ start() {}, stop() {} }) },
  AccessibilityInfo: { isReduceMotionEnabled: async () => true, addEventListener: () => ({ remove() {} }) },
  Modal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => visible ? React.createElement("Modal", null, children) : null,
}));
vi.mock("lucide-react-native", () => Object.fromEntries(["Activity", "ArrowLeft", "ArrowLeftRight", "ArrowUpRight", "ArrowDownRight", "CalendarDays", "CheckCheck", "XCircle", "ChevronLeft", "ChevronRight", "ChevronUp", "ReceiptText", "TicketPercent", "Wallet", "LayoutDashboard", "SlidersHorizontal", "BarChart3", "CalendarCheck", "CarFront", "ChevronDown", "CircleHelp", "Download", "RefreshCw", "Search", "ShieldCheck", "Star", "Trophy", "X"].map(n => [n, n])));
vi.mock("react-native-svg", () => ({ default: "Svg", Circle: "Circle", Rect: "Rect", Line: "Line", Polyline: "Polyline", Text: "SvgText" }));
vi.mock("expo-secure-store", () => ({ getItemAsync: vi.fn(async () => null), setItemAsync: vi.fn(), deleteItemAsync: vi.fn() }));
import OwnerAnalyticsScreen from "@/features/ownerAnalytics/OwnerAnalyticsScreen";
import { usePushNavigation } from "@/features/notifications/pushNavigation";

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
const seed = analyticsReport();
const user = { userId: 10, fullName: "Chủ xe kiểm thử", roles: ["Owner"] } as AuthUser;
let tree: ReactTestRenderer | undefined;
const text = () => tree!.root.findAll(n => n.type as unknown === "Text").map(n => n.children.filter(c => typeof c === "string" || typeof c === "number").join("")).join("\n");
beforeEach(async () => { vi.resetAllMocks(); await i18n.changeLanguage("vi"); usePushNavigation.getState().clear(); mocks.get.mockResolvedValue(structuredClone(seed)); mocks.breakdown.mockResolvedValue(analyticsBreakdown()); mocks.download.mockResolvedValue(undefined); });
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; });
async function mount() { await act(async () => { tree = create(React.createElement(OwnerAnalyticsScreen, { user })); }); }
async function refresh() {
  const scroll = tree!.root.find(n => n.type as unknown === "ScrollView" && Boolean(n.props.refreshControl));
  await act(async () => { scroll.props.refreshControl.props.onRefresh(); });
}
async function press(label: string) {
  const button = tree!.root.findAll(n => n.type as unknown === "Pressable" && n.props.accessibilityLabel === label)[0];
  expect(button, label).toBeDefined(); await act(async () => { await button!.props.onPress(); });
}

it("renders completed-trip revenue with mobile tabs, separate wallet ledger data and an idle vehicle", async () => {
  await mount(); expect(text()).toContain("Hiệu quả đội xe");
  expect(text()).toContain("5.750.000"); expect(text()).toContain("1.950.000"); expect(text()).toContain("3.800.000");
  expect(mocks.breakdown).not.toHaveBeenCalled();
  await press("Chi tiết theo kênh"); expect(text()).toContain("600.000");
  await press("Biểu đồ thu nhập qua ví"); expect(text()).toContain("675.000");
  await press("Theo đơn hợp lệ"); expect(text()).toContain("Xe được đặt nhiều nhất");
  await press("Theo doanh thu"); expect(text()).toContain("Xe có thu nhập cao nhất"); expect(text()).toContain("2.875.000");
  await press("Đội xe"); expect(text()).toContain("Yamaha Grande"); expect(text()).toContain("1/3 xe chưa có đơn hợp lệ");
});
it("selects a ranked vehicle, resets paging and allows returning to the full fleet", async () => {
  await mount(); await press("Theo đơn hợp lệ"); await press("Xe được đặt nhiều nhất: 43A-12345");
  expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ vehicleId: 1, page: 1 }), expect.any(AbortSignal));
  await press("Xem toàn bộ đội xe");
  expect(mocks.get.mock.calls.at(-1)![0].vehicleId).toBeUndefined();
});
it("shows the selected vehicle cases and paginates disputes independently of booking history", async () => {
  const detail = structuredClone(seed);
  detail.summary.disputesCreated = 2; detail.summary.openDisputes = 1;
  detail.disputes = { items: [{ id: 77, bookingId: 501, bookingCode: "BK-DETAIL", createdAt: "2026-10-05T03:00:00Z", status: "Open", resolvedAt: null, isTrafficFine: false }], totalCount: 2, page: 1, pageSize: 1, totalPages: 2 };
  detail.bookingHistory = { items: [{ id: 501, bookingCode: "BK-DETAIL", createdAt: "2026-10-05T03:00:00Z", startDate: "2026-10-06T03:00:00Z", endDate: "2026-10-07T03:00:00Z", status: "Completed", totalAmount: 100000 }], totalCount: 1, page: 1, pageSize: 1, totalPages: 1 };
  mocks.get.mockResolvedValue(detail);
  await mount(); await press("Theo đơn hợp lệ"); await press("Xe được đặt nhiều nhất: 43A-12345");
  expect(text()).toContain("Tranh chấp của xe"); expect(text()).toContain("BK-DETAIL");
  expect(text()).toContain("Đang xử lý"); expect(text()).toContain("Lịch sử đặt xe");
  await press("Tranh chấp: trang sau");
  expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ vehicleId: 1, disputePage: 2, bookingPage: 1 }), expect.any(AbortSignal));
  await press("7 ngày");
  expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ disputePage: 1, bookingPage: 1 }), expect.any(AbortSignal));
});
it("offers a direct per-vehicle detail action and sorting by dispute count", async () => {
  await mount(); await press("Đội xe"); await press("Xem thống kê chi tiết");
  expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ vehicleId: seed.vehicles.items[0]!.vehicleId, page: 1 }), expect.any(AbortSignal));
  await press("Sắp xếp theo tranh chấp");
  expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ sort: "disputes" }), expect.any(AbortSignal));
});
it("validates custom dates before fetching and applies a selected valid period", async () => {
  await mount(); await press("Tùy chỉnh kỳ thống kê"); const count = mocks.get.mock.calls.length;
  const field = (label: string) => tree!.root.find(n => n.type as unknown === "TextInput" && n.props.accessibilityLabel === label);
  await act(async () => { field("Từ ngày").props.onChangeText("2026-10-07"); field("Đến ngày").props.onChangeText("2026-10-01"); });
  await press("Áp dụng"); expect(text()).toContain("Ngày bắt đầu không được sau"); expect(mocks.get).toHaveBeenCalledTimes(count);
  await act(async () => { field("Từ ngày").props.onChangeText("2026-10-01"); field("Đến ngày").props.onChangeText("2026-10-07"); });
  await press("Áp dụng"); expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ fromDate: "2026-10-01", toDate: "2026-10-07" }), expect.any(AbortSignal));
});
it("shows an API failure with retry rather than inventing an empty result", async () => {
  mocks.get.mockRejectedValueOnce(new Error("offline")); await mount(); expect(text()).toContain("Không tải được thống kê");
  expect(text()).not.toContain("Xe có thu nhập cao nhất"); await press("Thử lại"); expect(text()).toContain("Xe có thu nhập cao nhất");
});
it("ignores a stale response after switching the filter", async () => {
  let resolveOld!: (value: OwnerAnalytics) => void; mocks.get.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
  await mount(); await press("7 ngày");
  expect(mocks.get.mock.calls[0]![1].aborted).toBe(true);
  await act(async () => { resolveOld({ ...seed, summary: { ...seed.summary, revenue: tripRevenue(999999999, 0, 0, 0, 0) } }); });
  expect(text()).toContain("5.750.000"); expect(text()).not.toContain("999.999.999");
});
it("opens metric definitions and reports export failure without closing the overview", async () => {
  await mount(); await press("Cách tính số liệu và lưu ý"); expect(text()).toContain("không phải lợi nhuận");
  mocks.download.mockRejectedValueOnce(new Error("Không tải được Excel")); await press("Xuất Excel");
  expect(text()).toContain("Không tải được Excel"); expect(text()).toContain("Xuất Excel");
  await press("Xuất Excel"); expect(mocks.download).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
});
it("loads cash details on demand while keeping deposit payments out of trip revenue", async () => {
  await mount(); await press("Dòng tiền");
  expect(mocks.breakdown).toHaveBeenLastCalledWith(expect.objectContaining({ section: "cash" }), expect.any(AbortSignal));
  expect(text()).toContain("Cơ cấu doanh thu sau phí"); expect(text()).toContain("2.400.000"); expect(text()).toContain("5.750.000");
  expect(text()).toContain("Không cộng thêm khoản này vào doanh thu");
});
it("filters booking reconciliation only on apply and paginates with the same filters", async () => {
  await mount(); await press("Đơn thuê");
  const field = tree!.root.find(n => n.type as unknown === "TextInput" && n.props.accessibilityLabel === "Tìm đơn hoặc xe");
  const count = mocks.breakdown.mock.calls.length;
  await act(async () => { field.props.onChangeText("  BK-DETAIL  "); }); await press("Hoàn tất");
  expect(mocks.breakdown).toHaveBeenCalledTimes(count);
  await press("Áp dụng");
  expect(mocks.breakdown).toHaveBeenLastCalledWith(expect.objectContaining({ section: "bookings", bookingKeyword: "BK-DETAIL", bookingStatus: "Completed", bookingPage: 1 }), expect.any(AbortSignal));
  await press("Đối soát theo đơn: trang sau");
  expect(mocks.breakdown).toHaveBeenLastCalledWith(expect.objectContaining({ bookingKeyword: "BK-DETAIL", bookingStatus: "Completed", bookingPage: 2 }), expect.any(AbortSignal));
});
it("opens recent booking reconciliation in a sheet and routes to the owner's booking record", async () => {
  await mount(); await press("Chi tiết đơn BK-DETAIL");
  expect(mocks.breakdown).toHaveBeenLastCalledWith(expect.objectContaining({ section: "bookings", bookingKeyword: "BK-DETAIL", bookingPage: 1 }), expect.any(AbortSignal));
  expect(text()).toContain("Đối soát đơn BK-DETAIL"); expect(text()).toContain("1.020.000");
  expect(text()).toContain("350.000"); expect(text()).toContain("670.000");
  await press("Mở hồ sơ đơn thuê");
  expect(usePushNavigation.getState().pending).toMatchObject({ bookingId: 501, userId: user.userId, roleTarget: "Owner" });
  expect(text()).not.toContain("Đối soát đơn BK-DETAIL");
});
it("drills into promotion bookings and clears promotion filters when the period changes", async () => {
  await mount(); await press("Khuyến mãi");
  expect(text()).toContain("Ưu đãi mùa thu"); expect(text()).toContain("240.000");
  await press("Xem đơn dùng MOVE100");
  expect(mocks.breakdown).toHaveBeenLastCalledWith(expect.objectContaining({ section: "bookings", promotionId: 71, bookingPage: 1 }), expect.any(AbortSignal));
  expect(text()).toContain("Chuyến hoàn tất trong kỳ dùng voucher đã chọn");
  await press("Bỏ lọc theo voucher"); expect(mocks.breakdown.mock.calls.at(-1)![0].promotionId).toBeUndefined();
  await press("Khuyến mãi"); await press("Xem đơn dùng MOVE100"); await press("7 ngày");
  expect(mocks.breakdown.mock.calls.at(-1)![0]).toMatchObject({ bookingPage: 1 });
  expect(mocks.breakdown.mock.calls.at(-1)![0].promotionId).toBeUndefined();
});
it("retries a failed detail request and ignores an aborted booking response", async () => {
  mocks.breakdown.mockRejectedValueOnce(new Error("offline"));
  await mount(); await press("Đơn thuê"); expect(text()).toContain("Không tải được thống kê");
  await press("Thử lại"); expect(text()).toContain("BK-DETAIL");
  let resolveOld!: (value: ReturnType<typeof analyticsBreakdown>) => void;
  mocks.breakdown.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
  await press("Đối soát theo đơn: trang sau"); const signal = mocks.breakdown.mock.calls.at(-1)![1] as AbortSignal;
  await press("Khuyến mãi"); expect(signal.aborted).toBe(true);
  await act(async () => { resolveOld({ bookings: { ...analyticsBreakdown().bookings!, items: [{ ...analyticsBreakdown().bookings!.items[0]!, bookingCode: "STALE-BOOKING" }] } }); });
  expect(text()).not.toContain("STALE-BOOKING"); expect(text()).toContain("Ưu đãi mùa thu");
});
it("shows a missing recent booking message and dismisses it without another request", async () => {
  mocks.breakdown.mockResolvedValue({ bookings: { items: [], page: 1, pageSize: 10, totalPages: 0, totalCount: 0 } });
  await mount(); await press("Chi tiết đơn BK-DETAIL"); expect(text()).toContain("Đơn này không nằm trong kết quả");
  const count = mocks.breakdown.mock.calls.length; await press("Đóng");
  expect(text()).not.toContain("Đơn này không nằm trong kết quả"); expect(mocks.breakdown).toHaveBeenCalledTimes(count);
});
it("resets report state across owner accounts and prevents a previous owner's response from leaking", async () => {
  await mount(); await press("Đơn thuê");
  let resolveOld!: (value: ReturnType<typeof analyticsBreakdown>) => void;
  mocks.breakdown.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
  await press("Đối soát theo đơn: trang sau"); const signal = mocks.breakdown.mock.calls.at(-1)![1] as AbortSignal;
  const empty = analyticsReport(); empty.summary.revenue = tripRevenue(0, 0, 0, 0, 0); empty.recentBookings = []; empty.topIncomeVehicles = [];
  mocks.get.mockResolvedValue(empty);
  await act(async () => { tree!.update(React.createElement(OwnerAnalyticsScreen, { user: { ...user, userId: 11 } })); });
  expect(signal.aborted).toBe(true); expect(text()).not.toContain("BK-DETAIL");
  await act(async () => { resolveOld(analyticsBreakdown()); }); expect(text()).not.toContain("BK-DETAIL");
});
it("keeps unknown revenue distinct from zero for older API responses", async () => {
  mocks.get.mockResolvedValue(structuredClone(fixture)); await mount();
  expect(text()).toContain("Chưa có dữ liệu doanh thu theo chuyến"); expect(text()).toContain("—");
  expect(text()).not.toContain("5.750.000");
});
it("keeps the report visible during refresh and after a temporary refresh failure", async () => {
  await mount(); let reject!: (reason: Error) => void;
  mocks.get.mockImplementationOnce(() => new Promise((_resolve, rejectRequest) => { reject = rejectRequest; }));
  const scroll = tree!.root.find(n => n.type as unknown === "ScrollView" && Boolean(n.props.refreshControl));
  await act(async () => { scroll.props.refreshControl.props.onRefresh(); });
  expect(text()).toContain("5.750.000");
  await act(async () => { reject(new Error("offline")); });
  expect(text()).toContain("5.750.000"); expect(text()).toContain("Không tải được thống kê");
});
it("highlights one quick period even when this month and thirty days are the same dates", async () => {
  await mount(); await press("Tháng này");
  const periods = ["7 ngày", "30 ngày", "90 ngày", "Tháng này", "Tháng trước"];
  const selected = tree!.root.findAll(n => n.type as unknown === "Pressable" && periods.includes(n.props.accessibilityLabel) && n.props.accessibilityState?.selected);
  expect(selected).toHaveLength(1); expect(selected[0]!.props.accessibilityLabel).toBe("Tháng này");
});
it("supports English finance labels and renders signed adjustments as amounts", async () => {
  await i18n.changeLanguage("en");
  const report = analyticsReport(); report.summary.revenue = tripRevenue(100, 200, 0, 0, 0); mocks.get.mockResolvedValue(report);
  await mount(); await press("Cash flow");
  expect(text()).toContain("Owner revenue after fees"); expect(text()).toContain("Negative adjustments are shown as recorded amounts");
  expect(text()).not.toContain("ownerAnalytics.finance"); expect(text()).not.toContain("ownerAnalytics.tabs");
});
it("keeps comparison color and overall line direction consistent for increases, decreases and no change", async () => {
  await mount();
  const line = () => tree!.root.find(n => n.type as unknown === "Polyline");
  const endpoints = () => (line().props.points as string).split(" ").map(point => Number(point.split(",")[1]));
  expect(endpoints().at(-1)).toBeLessThan(endpoints()[0]!);
  expect(line().props.stroke).toBe("#059669");
  const report = analyticsReport(); report.previousSummary.revenue = tripRevenue(10_000_000, 0, 0, 0, 0);
  mocks.get.mockResolvedValue(report); await refresh();
  expect(endpoints().at(-1)).toBeGreaterThan(endpoints()[0]!); expect(line().props.stroke).toBe("#DC2626");
  report.previousSummary = structuredClone(report.summary);
  mocks.get.mockResolvedValue(structuredClone(report)); await refresh();
  expect(endpoints()).toEqual([12, 12]); expect(text()).toContain("Không đổi so với kỳ trước");
});
it("loads cancellation income only when opened, expands transactions lazily and reuses the page", async () => {
  await mount(); expect(text()).toContain("5.930.000"); expect(text()).toContain("Doanh thu chuyến hoàn tất");
  expect(mocks.breakdown).not.toHaveBeenCalled();
  await press("Xem đơn hủy");
  expect(mocks.breakdown).toHaveBeenLastCalledWith(expect.objectContaining({ section: "cancellations", fromDate: seed.period.fromDate, toDate: seed.period.toDate, pageSize: 5, bookingPage: 1 }), expect.any(AbortSignal));
  expect(text()).toContain("BK-CANCEL-404"); expect(text()).toContain("-30.000");
  expect(text()).not.toContain("Hoàn / điều chỉnh bồi hoàn");
  await press("4 giao dịch · xem ngày ghi nhận"); expect(text()).toContain("Hoàn / điều chỉnh bồi hoàn"); expect(text()).toMatch(/0?2\/10\/20?26|0?2\/10\/26/);
  await press("Đóng"); const count = mocks.breakdown.mock.calls.length;
  await press("Xem đơn hủy"); expect(text()).toContain("BK-CANCEL-404"); expect(mocks.breakdown).toHaveBeenCalledTimes(count);
  await press("Mở hồ sơ đơn BK-CANCEL-404");
  expect(usePushNavigation.getState().pending).toMatchObject({ bookingId: 404, userId: user.userId, roleTarget: "Owner" });
  expect(text()).not.toContain("Chi tiết thu từ đơn hủy");
});
it("paginates cancellation bookings within the vehicle scope and preserves negative amounts", async () => {
  mocks.breakdown.mockImplementation(async (params: { bookingPage?: number }) => {
    const data = cancellationBreakdown(); data.bookings.totalPages = 2; data.bookings.totalCount = 6; data.bookings.page = params.bookingPage ?? 1;
    if (params.bookingPage === 2) { data.bookings.items[0]!.bookingCode = "BK-REFUND"; data.bookings.items[0]!.totalIncome = -30_000; }
    return { cancellations: data };
  });
  await mount(); await press("Theo đơn hợp lệ"); await press("Xe được đặt nhiều nhất: 43A-12345"); await press("Xem đơn hủy");
  expect(mocks.breakdown).toHaveBeenLastCalledWith(expect.objectContaining({ vehicleId: 1, bookingPage: 1 }), expect.any(AbortSignal));
  await press("Chi tiết thu từ đơn hủy: trang sau");
  expect(mocks.breakdown).toHaveBeenLastCalledWith(expect.objectContaining({ vehicleId: 1, bookingPage: 2, pageSize: 5 }), expect.any(AbortSignal));
  expect(text()).toContain("BK-REFUND"); expect(text()).toContain("-30.000");
});
it("retries cancellation failures, handles empty results and aborts a closed sheet", async () => {
  mocks.breakdown.mockRejectedValueOnce(new Error("offline"));
  await mount(); await press("Xem đơn hủy"); expect(text()).toContain("Không tải được thống kê");
  const empty = cancellationBreakdown(); empty.totalIncome = 0; empty.bookings = { items: [], page: 1, pageSize: 5, totalPages: 0, totalCount: 0 };
  mocks.breakdown.mockResolvedValueOnce({ cancellations: empty }); await press("Thử lại"); expect(text()).toContain("Chưa có giao dịch từ đơn hủy trong kỳ");
  await press("Đóng"); await press("7 ngày");
  let resolveOld!: (value: ReturnType<typeof analyticsBreakdown>) => void;
  mocks.breakdown.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
  await press("Xem đơn hủy"); const signal = mocks.breakdown.mock.calls.at(-1)![1] as AbortSignal;
  await press("Đóng"); expect(signal.aborted).toBe(true);
  await act(async () => { resolveOld(analyticsBreakdown()); }); expect(text()).not.toContain("BK-CANCEL-404");
});
it("does not infer zero cancellation income from an older response and resets cached data on refresh", async () => {
  const report = analyticsReport(); delete report.summary.cancellationIncome; mocks.get.mockResolvedValue(report);
  await mount(); expect(text()).toContain("Chưa đủ dữ liệu để tính tổng thu nhập"); expect(text()).not.toContain("5.930.000");
  await press("Xem đơn hủy"); await press("Đóng"); const count = mocks.breakdown.mock.calls.length;
  mocks.get.mockResolvedValue(analyticsReport()); await refresh(); await press("Xem đơn hủy");
  expect(mocks.breakdown).toHaveBeenCalledTimes(count + 1);
});
it("clears a cancellation sheet across accounts and never caches the previous owner's late response", async () => {
  let resolveOld!: (value: ReturnType<typeof analyticsBreakdown>) => void;
  mocks.breakdown.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }));
  await mount(); await press("Xem đơn hủy"); const signal = mocks.breakdown.mock.calls.at(-1)![1] as AbortSignal;
  await act(async () => { tree!.update(React.createElement(OwnerAnalyticsScreen, { user: { ...user, userId: 11 } })); });
  expect(signal.aborted).toBe(true); expect(text()).not.toContain("Chi tiết thu từ đơn hủy");
  await act(async () => { resolveOld(analyticsBreakdown()); }); expect(text()).not.toContain("BK-CANCEL-404");
  const empty = cancellationBreakdown(); empty.bookings.items = []; empty.bookings.totalCount = 0; empty.bookings.totalPages = 0; empty.totalIncome = 0;
  mocks.breakdown.mockResolvedValueOnce({ cancellations: empty }); await press("Xem đơn hủy");
  expect(text()).toContain("Chưa có giao dịch từ đơn hủy trong kỳ"); expect(text()).not.toContain("BK-CANCEL-404");
});
