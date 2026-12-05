import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const state = vi.hoisted(() => ({ mode: "light" as "light" | "dark" }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", StyleSheet: { create: (styles: unknown) => styles } }));
vi.mock("lucide-react-native", () => ({ Wallet: "Wallet", ArrowLeft: "ArrowLeft" }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ mode: state.mode, theme: themes[state.mode] }) }));

import BookingPaymentSummary from "@/features/booking/components/BookingPaymentSummary";
import { bookingPaymentState } from "@/features/booking/bookingDisplay";
import type { BookingResponse } from "@/features/booking/types";
import i18n from "@/i18n";

const booking = {
  status: "Cancelled", escrowStatus: "Refunded", escrowAmount: 18518, totalAmount: 92590,
  remainingAmount: 74072, depositAmount: 18518, platformFee: 10000,
  cancellationRefundAmount: 18518, cancellationForfeitedAmount: 0,
  cancellationOwnerCompensation: 0, cancellationPlatformFee: 0,
} as BookingResponse;
let tree: ReactTestRenderer | undefined;
const text = () => tree!.root.findAll(node => node.type as unknown === "Text")
  .map(node => node.children.filter(child => typeof child === "string" || typeof child === "number").join("")).join("\n");
async function render(overrides: Partial<BookingResponse> = {}, owner = true) {
  await act(async () => { tree = create(React.createElement(BookingPaymentSummary, { booking: { ...booking, ...overrides }, owner })); });
  return text();
}
beforeEach(async () => { state.mode = "light"; await i18n.changeLanguage("vi"); });
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; });

it.each([true, false])("shows the actual wallet refund without asking for another payment (owner=%s)", async owner => {
  const content = await render({}, owner);
  expect(content).toContain("Đã hoàn vào ví khách hàng\n18.518 đ");
  expect(content).toContain("Đã hoàn tiền");
  for (const obsolete of ["Số tiền cần chuyển cọc", "Còn lại thanh toán trực tiếp", "Sàn đang giữ an toàn", "Tiền bạn sẽ nhận", "8.518 đ"]) {
    expect(content.split("\n")).not.toContain(obsolete);
  }
});

it("shows partial refund and actual compensation and fee rather than a predicted payout", async () => {
  const content = await render({ escrowStatus: "PartiallyForfeited", cancellationRefundAmount: 9259,
    cancellationForfeitedAmount: 9259, cancellationOwnerCompensation: 8000, cancellationPlatformFee: 1259 });
  for (const value of ["Đã hoàn một phần", "9.259 đ", "8.000 đ", "1.259 đ"]) expect(content).toContain(value);
  expect(content).not.toContain("Tiền bạn sẽ nhận");
});

it("does not invent a refund when the deposit is forfeited", async () => {
  const content = await render({ escrowStatus: "Forfeited", cancellationRefundAmount: 0,
    cancellationForfeitedAmount: 18518, cancellationOwnerCompensation: 15000, cancellationPlatformFee: 3518 });
  expect(content).toContain("Tiền cọc bị khấu trừ");
  expect(content).not.toContain("Đã hoàn vào ví khách hàng");
  expect(content).not.toContain("Sàn đang giữ an toàn");
});

it.each(["Cancelled", "Rejected"])("shows no payment due or refund for unpaid %s bookings", async status => {
  const content = await render({ status, escrowStatus: "None", escrowAmount: 0, cancellationRefundAmount: 0 });
  expect(content).toContain("chưa thanh toán cọc");
  expect(content).not.toContain("Đã hoàn vào ví khách hàng");
  expect(content).not.toContain("Chờ thanh toán cọc");
});

it("does not claim a completed refund while a cancellation still holds funds", async () => {
  const content = await render({ escrowStatus: "Held", cancellationRefundAmount: 0 });
  expect(content).toContain("chờ xử lý theo chính sách hủy");
  expect(content).not.toContain("Đã hoàn tiền");
});

it.each(["Pending", "Approved"])("shows a deposit due and no held money for %s", async status => {
  const content = await render({ status, escrowStatus: "None", escrowAmount: 0 });
  expect(content).toContain("Chờ thanh toán cọc");
  expect(content).toContain("Số tiền cần chuyển cọc");
  expect(content).not.toContain("Sàn đang giữ an toàn");
  expect(content).not.toContain("thanh toán trực tuyến sau khi đặt cọc");
});

it.each(["DepositPaid", "Confirmed", "InProgress", "Returning", "Returned", "Completed"])("retains paid deposit and held escrow for %s", async status => {
  const content = await render({ status, escrowStatus: "Held" });
  expect(content).toContain("Đã đặt cọc");
  expect(content).toContain("Số tiền đã chuyển cọc");
  expect(content).toContain("Sàn đang giữ an toàn");
  expect(content).not.toContain("Chờ thanh toán cọc");
  const afterPickup = ["InProgress", "Returning", "Returned", "Completed"].includes(status);
  expect(content).toContain(afterPickup ? "Phần thanh toán trực tiếp" : "Còn lại thanh toán trực tiếp");
  if (afterPickup) expect(content).not.toContain("Còn lại thanh toán trực tiếp");
});

it("shows past settlement after release without requesting another pickup payment", async () => {
  const content = await render({ status: "Completed", escrowStatus: "Released" });
  for (const value of ["Tiền cọc đã giải ngân", "Đã ghi có vào ví từ cọc", "8.518 đ"]) expect(content).toContain(value);
  for (const obsolete of ["Sàn đang giữ an toàn", "Tiền bạn sẽ nhận", "Còn lại thanh toán trực tiếp"]) expect(content).not.toContain(obsolete);
});

it("does not expose the owner payout card to the customer", async () => {
  const content = await render({ status: "DepositPaid", escrowStatus: "Held" }, false);
  expect(content).toContain("Đã đặt cọc");
  expect(content).not.toContain("Tiền bạn sẽ nhận");
});

it("does not say fully paid and released money is still held", async () => {
  const content = await render({ status: "Completed", escrowStatus: "Released", escrowAmount: 92590, remainingAmount: 0 }, false);
  expect(content).toContain("Đã thanh toán đủ");
  expect(content).toContain("đã được giải ngân theo quyết toán");
  expect(content).not.toContain("Phần thanh toán trực tiếp");
  expect(content).not.toContain("giữ an toàn");
});

it("renders the refund in English and dark mode without untranslated keys", async () => {
  state.mode = "dark";
  await i18n.changeLanguage("en");
  const content = await render();
  expect(content).toContain("Refunded to the renter's wallet");
  expect(content).not.toContain("booking:");
});

it("uses actual collections for older API responses without a remaining amount", () => {
  expect(bookingPaymentState({ ...booking, status: "Approved", escrowStatus: "None", remainingAmount: undefined }).remaining).toBe(92590);
  expect(bookingPaymentState({ ...booking, status: "DepositPaid", escrowStatus: "Held", remainingAmount: undefined }).remaining).toBe(74072);
  expect(bookingPaymentState(booking).remaining).toBe(0);
});
