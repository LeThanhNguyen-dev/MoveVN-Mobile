import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";
import { returnTimeISO } from "@/features/booking/checkoutRules";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
vi.mock("react-native", () => ({ Modal: "Modal", Pressable: "Pressable", ScrollView: "ScrollView", Text: "Text", View: "View", StyleSheet: { create: (styles: unknown) => styles } }));
vi.mock("lucide-react-native", () => Object.fromEntries(["CalendarDays", "ChevronLeft", "ChevronRight", "Clock", "X"].map(name => [name, name])));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.light }) }));
import ReturnTimeField from "@/features/booking/components/ReturnTimeField";
import VietnamDateTimeField from "@/features/booking/components/VietnamDateTimeField";

let tree: ReactTestRenderer | undefined;
const change = vi.fn();
const start = "2026-12-01T08:15:00Z"; // 15:15 in Vietnam.
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-02T03:35:45Z")); change.mockClear(); });
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; vi.useRealTimers(); });
async function mount(disabled = false) {
  await act(async () => { tree = create(React.createElement(ReturnTimeField, { value: "2026-12-02 10:00", startDate: start, onChange: change, disabled })); });
}
function buttons() { return tree!.root.findAll(node => (node.type as unknown) === "Pressable"); }
function button(label: string) {
  return buttons().find(node => node.props.accessibilityLabel === label || node.findAll(child => (child.type as unknown) === "Text" && child.children.includes(label)).length > 0)!;
}
async function press(label: string) { await act(async () => button(label).props.onPress()); }
function modal() { return tree!.root.find(node => (node.type as unknown) === "Modal"); }

it("opens a calendar without changing the value and blocks dates outside the handover range", async () => {
  await mount(); await press("Chọn ngày trả xe");
  expect(modal().props.visible).toBe(true);
  expect(button("01/12/2026").props.disabled).toBe(false);
  expect(button("02/12/2026").props.disabled).toBe(false);
  expect(button("03/12/2026").props.disabled).toBe(true);
  expect(button("Tháng trước").props.disabled).toBe(true);
  expect(button("Tháng sau").props.disabled).toBe(true);
  expect(change).not.toHaveBeenCalled();
});

it("chooses hour and minute and preserves the existing Vietnam-to-UTC contract", async () => {
  await mount(); await press("Chọn giờ trả xe");
  await press("Giờ 09"); await press("Phút 55");
  expect(change).not.toHaveBeenCalled();
  await press("Áp dụng thời gian");
  expect(change).toHaveBeenCalledWith("2026-12-02 09:55");
  expect(returnTimeISO(change.mock.calls[0]![0], start)).toBe("2026-12-02T02:55:00.000Z");
  expect(modal().props.visible).toBe(false);
});

it("keeps the original value when the user cancels after choosing a different date", async () => {
  await mount(); await press("Chọn ngày trả xe"); await press("01/12/2026");
  await act(async () => modal().props.onRequestClose());
  expect(change).not.toHaveBeenCalled();
  expect(modal().props.visible).toBe(false);
});

it("limits the first day to pickup time and today to the current minute", async () => {
  await mount(); await press("Chọn giờ trả xe");
  expect(button("Giờ 11")).toBeUndefined();
  expect(button("Phút 36")).toBeUndefined();
  await press("02/12/2026"); // Switch to the date tab.
  await press("01/12/2026");
  expect(button("Giờ 14")).toBeUndefined();
  expect(button("Phút 14")).toBeUndefined();
  await press("Áp dụng thời gian");
  expect(change).toHaveBeenCalledWith("2026-12-01 15:15");
});

it("uses the current Vietnam time directly without typing", async () => {
  await mount(); await press("Lấy giờ hiện tại");
  expect(change).toHaveBeenCalledWith("2026-12-02 10:35");
});

it("accepts snapped wheel scrolling and disables edits while saving", async () => {
  await mount(); await press("Chọn giờ trả xe");
  const hour = tree!.root.find(node => (node.type as unknown) === "ScrollView" && node.props.accessibilityLabel === "Giờ");
  await act(async () => hour.props.onMomentumScrollEnd({ nativeEvent: { contentOffset: { y: 9 * 44 } } }));
  await press("Áp dụng thời gian");
  expect(change).toHaveBeenCalledWith("2026-12-02 09:00");
  await act(async () => tree!.unmount()); tree = undefined;
  change.mockClear(); await mount(true);
  expect(button("Chọn ngày trả xe").props.disabled).toBe(true);
  expect(button("Chọn giờ trả xe").props.disabled).toBe(true);
  await act(async () => button("Chọn ngày trả xe").props.onPress());
  expect(modal().props.visible).toBe(false);
  expect(change).not.toHaveBeenCalled();
});

it("selects a future notice deadline without asking for a time", async () => {
  await act(async () => {
    tree = create(React.createElement(VietnamDateTimeField, {
      label: "Hạn xử lý theo thông báo", value: "", onChange: change, dateOnly: true, allowFuture: true,
    }));
  });
  await press("Hạn xử lý theo thông báo, Chọn ngày");
  await press("Tháng sau");
  await press("10/01/2027");
  expect(button("Hạn xử lý theo thông báo, Chọn giờ")).toBeUndefined();
  expect(change).not.toHaveBeenCalled();
  await press("Áp dụng ngày");
  expect(change).toHaveBeenCalledWith("2027-01-10");
  expect(modal().props.visible).toBe(false);
});
