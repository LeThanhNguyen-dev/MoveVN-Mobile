import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import calendarFixture from "./fixtures/owner-calendar.json";
import type { AuthUser } from "@/features/auth/types";
vi.stubGlobal("React", React); vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ calendar: vi.fn(), reply: vi.fn(), reviews: vi.fn(), generation: 1, user: { userId: 10, roles: ["Owner"] }, mode: "light" as "light" | "dark" }));
vi.mock("@/features/ownerCalendar/service", () => ({ getFleetCalendar: mocks.calendar }));
vi.mock("@/features/review/reviewService", () => ({ replyReview: mocks.reply, getBookingReviews: mocks.reviews }));
vi.mock("@/features/auth/hooks/useAuth", () => ({ getAuthUser: () => mocks.user, getSessionGeneration: () => mocks.generation,
  getToken: () => "test", useAuthStore: Object.assign((selector: (state: unknown) => unknown) => selector({ user: mocks.user, activeRole: "Owner" }), { getState: () => ({ user: mocks.user, activeRole: "Owner" }) }) }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (_error: unknown, fallback: string) => fallback }));
vi.mock("@/theme/useTheme", async () => { const { themes } = await import("@/theme/tokens"); return { useTheme: () => ({ mode: mocks.mode, theme: themes[mocks.mode] }) }; });
vi.mock("react-native-safe-area-context", () => ({ SafeAreaView: "SafeAreaView", SafeAreaProvider: "SafeAreaProvider" }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", TextInput: "TextInput", Pressable: "Pressable", ScrollView: "ScrollView", ActivityIndicator: "ActivityIndicator", RefreshControl: "RefreshControl",
  BackHandler: { addEventListener: () => ({ remove: vi.fn() }) },
  Modal: ({ visible, children }: { visible: boolean; children: React.ReactNode }) => visible ? React.createElement("Modal", null, children) : null }));
vi.mock("lucide-react-native", () => Object.fromEntries(["ArrowLeft", "CalendarDays", "ChevronLeft", "ChevronRight", "RefreshCw", "SlidersHorizontal"].map(name => [name, name])));
import OwnerCalendarScreen from "@/features/ownerCalendar/OwnerCalendarScreen";
import ReviewReplyBox from "@/features/review/components/ReviewReplyBox";
import ReviewCenter from "@/features/review/components/ReviewCenter";
import { closeReviewPanel, openReviewPanel } from "@/features/review/reviewNavigation";
import i18n from "@/i18n";
let tree: ReactTestRenderer | undefined;
const text = () => tree!.root.findAll(node => node.type as unknown === "Text").map(node => node.children.filter(value => typeof value === "string" || typeof value === "number").join("")).join("\n");
const findButton = (label: string) => tree!.root.findAll(node => node.type as unknown === "Pressable" && node.props.accessibilityLabel === label)[0];
async function press(label: string) { const button = findButton(label); if (!button) throw new Error(`Missing button: ${label}`); await act(async () => { await button.props.onPress(); }); }
async function input(label: string, value: string) { const node = tree!.root.findAll(node => node.type as unknown === "TextInput" && node.props.accessibilityLabel === label)[0]; if (!node) throw new Error(`Missing input: ${label}`); await act(async () => node.props.onChangeText(value)); }
const reply = { id: 1, reviewId: 7, replierId: 10, replierName: "Owner", replierAvatar: null, comment: "Original", version: 2, createdAt: "2026-11-30T01:00:00Z", updatedAt: "2026-11-30T01:00:00Z" };
beforeEach(async () => {
  vi.clearAllMocks(); mocks.generation++; mocks.user = { userId: 10, roles: ["Owner"] }; mocks.mode = "light";
  closeReviewPanel();
  await i18n.changeLanguage("vi"); vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-30T05:00:00Z"));
  mocks.calendar.mockImplementation(async (filters: Record<string, unknown>) => ({ ...structuredClone(calendarFixture), fromDate: filters.fromDate, toDate: filters.toDate }));
  mocks.reply.mockResolvedValue({ id: 7, reply: { ...reply, comment: "Updated", version: 3 } });
  mocks.reviews.mockResolvedValue([{ id: 7, bookingId: 77, reviewerId: 20, revieweeId: 10, reviewerName: "Customer", rating: 5, comment: "Great car", createdAt: "2026-11-30T01:00:00Z", reply }]);
});
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; vi.restoreAllMocks(); });
async function mountReply(props = {}) { await act(async () => { tree = create(React.createElement(ReviewReplyBox, { reviewId: 7, revieweeId: 10, canReply: true, reply, ...props })); }); }
const calendarProps = { user: { userId: 10, roles: ["Owner"] } as AuthUser, onBack: vi.fn(), onOpenBooking: vi.fn(), onOpenVehicle: vi.fn() };
async function mountCalendar() { await act(async () => { tree = create(React.createElement(OwnerCalendarScreen, calendarProps)); }); }

it("renders public replies but only offers editing to the reviewed account", async () => {
  await mountReply({ revieweeId: 99 }); expect(text()).toContain("Original"); expect(findButton("Chỉnh sửa phản hồi")).toBeUndefined();
});
it("edits an owned reply with the original version and updates the visible reply", async () => {
  await mountReply(); await press("Chỉnh sửa phản hồi"); await input("Nội dung phản hồi", "Updated"); await press("Lưu chỉnh sửa");
  expect(mocks.reply).toHaveBeenCalledWith(7, "Updated", 2); expect(text()).toContain("Updated"); expect(text()).not.toContain("Original");
});
it("keeps the draft after a version conflict and requires reloading", async () => {
  const reload = vi.fn(); mocks.reply.mockRejectedValue({ response: { status: 409 } }); await mountReply({ onReload: reload });
  await press("Chỉnh sửa phản hồi"); await input("Nội dung phản hồi", "My draft"); await press("Lưu chỉnh sửa");
  expect(text()).toContain("phiên khác"); expect(findButton("Lưu chỉnh sửa")!.props.disabled).toBe(true);
  expect(tree!.root.findAll(node => node.type as unknown === "TextInput")[0]!.props.value).toBe("My draft");
  await press("Tải lại phản hồi"); expect(reload).toHaveBeenCalledOnce();
});
it("locks a pending save against duplicate taps", async () => {
  let resolve!: (value: unknown) => void; mocks.reply.mockReturnValue(new Promise(value => { resolve = value; }));
  await mountReply(); await press("Chỉnh sửa phản hồi"); await input("Nội dung phản hồi", "Pending");
  const button = findButton("Lưu chỉnh sửa")!; await act(async () => { button.props.onPress(); button.props.onPress(); });
  expect(mocks.reply).toHaveBeenCalledOnce(); await act(async () => resolve({ id: 7, reply }));
});
it("discards a completed save when the session changes", async () => {
  let resolve!: (value: unknown) => void; const saved = vi.fn(); mocks.reply.mockReturnValue(new Promise(value => { resolve = value; }));
  await mountReply({ onSaved: saved }); await press("Chỉnh sửa phản hồi"); await input("Nội dung phản hồi", "Pending"); await press("Lưu chỉnh sửa");
  mocks.generation++; mocks.user.userId = 99; await act(async () => resolve({ id: 7, reply })); expect(saved).not.toHaveBeenCalled();
});
it("renders the fleet calendar and opens a booking from a day cell", async () => {
  await mountCalendar(); expect(text()).toContain("Lịch đội xe"); expect(text()).toContain("43A-12345");
  await press("43A-12345, 2026-11-30, 1 mục lịch"); expect(text()).toContain("BK77");
  await press("Mở booking BK77"); expect(calendarProps.onOpenBooking).toHaveBeenCalledWith(77);
});

it("opens the review linked by a notification and hides its content after an account change", async () => {
  openReviewPanel({ bookingId: 77, reviewId: 7 });
  await act(async () => { tree = create(React.createElement(ReviewCenter, { userId: 10 })); });
  expect(mocks.reviews).toHaveBeenCalledWith(77, expect.any(AbortSignal)); expect(text()).toContain("Great car"); expect(text()).toContain("Original");
  mocks.generation++; mocks.user.userId = 99;
  await act(async () => tree!.update(React.createElement(ReviewCenter, { userId: 99 })));
  expect(text()).not.toContain("Great car"); expect(text()).not.toContain("Original");
});
it("applies search, date, type and state filters together and rejects invalid dates", async () => {
  await mountCalendar(); await press("Bộ lọc lịch"); await input("Từ ngày", "2026-02-30"); await press("Áp dụng");
  expect(text()).toContain("tối đa 62 ngày");
  await input("Từ ngày", "2026-11-30"); await input("Tìm xe", " Toyota "); await press("Ô tô"); await press("Đã bàn giao"); await press("Áp dụng");
  expect(mocks.calendar).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: "Toyota", vehicleType: "Car", state: "Rented", page: 1 }), expect.any(AbortSignal));
});
it("switches month and pages without losing filters", async () => {
  await mountCalendar(); await press("Tháng"); expect(mocks.calendar).toHaveBeenLastCalledWith(expect.objectContaining({ fromDate: "2026-11-01", toDate: "2026-11-30", page: 1 }), expect.any(AbortSignal));
  await press("Kỳ sau"); expect(mocks.calendar).toHaveBeenLastCalledWith(expect.objectContaining({ fromDate: "2026-12-01", toDate: "2026-12-31" }), expect.any(AbortSignal));
  await press("Trang xe sau"); expect(mocks.calendar).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), expect.any(AbortSignal));
});
it("shows recoverable failures and an empty fleet in English and dark mode", async () => {
  await i18n.changeLanguage("en"); mocks.mode = "dark"; mocks.calendar.mockRejectedValueOnce(new Error("Offline"));
  await mountCalendar(); expect(text()).toContain("Please try again");
  mocks.calendar.mockResolvedValue({ ...calendarFixture, vehicles: { ...calendarFixture.vehicles, totalCount: 0, totalPages: 0, items: [] } });
  await press(i18n.t("owner:calendar.actions.retry")); expect(text()).toContain(i18n.t("owner:calendar.grid.emptyTitle")); expect(text()).not.toContain("Lịch đội xe");
});
