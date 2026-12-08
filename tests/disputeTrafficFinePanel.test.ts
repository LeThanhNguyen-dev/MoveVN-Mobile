import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";
import type { DisputeDetailResponse } from "@/features/disputes/types";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ userId: 40, update: vi.fn(), get: vi.fn() }));
vi.mock("react-native", () => ({ ActivityIndicator: "ActivityIndicator", Pressable: "Pressable", Text: "Text", TextInput: "TextInput", View: "View", StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 } }));
vi.mock("expo-image-picker", () => ({}));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.dark, mode: "dark" }) }));
vi.mock("@/features/auth/hooks/useAuth", () => ({ useAuthStore: (select: (state: unknown) => unknown) => select({ user: { userId: mocks.userId } }) }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (error: Error) => error.message }));
vi.mock("@/components/PhotoPreview", () => ({ default: () => null }));
vi.mock("@/features/disputes/components/OwnerPaymentCard", () => ({ default: () => null }));
vi.mock("@/features/disputes/components/TrafficFineCreateFields", () => ({ validProofAssets: () => true, parseVietnamDateTime: () => "2026-12-08T01:00:00Z" }));
vi.mock("@/features/disputes/disputeService", () => ({ updateTrafficFine: mocks.update, getDisputeById: mocks.get, uploadDisputeEvidenceImages: vi.fn() }));
import TrafficFinePanel from "@/features/disputes/components/TrafficFinePanel";

const detail = { id: 77, customerId: 40, ownerId: 8, status: "Investigating", reportType: "TrafficFine", trafficFine: {
  id: 5, version: 3, status: "AwaitingCustomerResponse", paymentMode: "CustomerPaysAuthority", amount: 500000,
  paymentProofs: [], hasConfirmedRentalTimes: true, matchesRentalPeriod: true,
} } as unknown as DisputeDetailResponse;
let tree: ReactTestRenderer;
const button = (label: string) => tree.root.findAll(node => (node.type as unknown) === "Pressable"
  && node.findAll(child => (child.type as unknown) === "Text" && child.children.includes(label)).length > 0)[0]!;
beforeEach(() => { vi.clearAllMocks(); mocks.userId = 40; });
afterEach(async () => { if (tree) await act(async () => tree.unmount()); });

it("locks traffic fine actions while the parent screen is submitting another action", async () => {
  await act(async () => { tree = create(React.createElement(TrafficFinePanel, { dispute: detail, disabled: true, onChange: vi.fn() })); });
  expect(button("Đồng ý trách nhiệm").props.disabled).toBe(true);
  await act(async () => button("Đồng ý trách nhiệm").props.onPress());
  expect(mocks.update).not.toHaveBeenCalled();
});

it("blocks duplicate taps and shares busy state with the parent until the response arrives", async () => {
  const onBusy = vi.fn(), onChange = vi.fn();
  let release!: (detail: DisputeDetailResponse) => void;
  mocks.update.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  await act(async () => { tree = create(React.createElement(TrafficFinePanel, { dispute: detail, onBusyChange: onBusy, onChange })); });
  await act(async () => { const accept = button("Đồng ý trách nhiệm"); accept.props.onPress(); accept.props.onPress(); });
  expect(mocks.update).toHaveBeenCalledOnce();
  expect(onBusy).toHaveBeenLastCalledWith(true);
  await act(async () => release(detail));
  expect(onBusy).toHaveBeenLastCalledWith(false);
  expect(onChange).toHaveBeenCalledWith(detail);
});

it("keeps the owner's reimbursement receipt action consistent with web", async () => {
  mocks.userId = 8;
  const reimbursement = { ...detail, trafficFine: { ...detail.trafficFine!, status: "PaymentProofSubmitted", paymentMode: "ReimburseOwner",
    paymentProofs: [{ id: 10, status: "Pending", amount: 500000, paidAt: "2026-12-08T01:00:00Z", transactionReference: "RECEIPT-77", evidenceUrls: "" }] } } as DisputeDetailResponse;
  mocks.update.mockResolvedValueOnce(reimbursement);
  await act(async () => { tree = create(React.createElement(TrafficFinePanel, { dispute: reimbursement, onChange: vi.fn() })); });
  await act(async () => button("Tôi xác nhận đã nhận đủ 500.000đ").props.onPress());
  expect(mocks.update).toHaveBeenCalledWith(77, "confirm-owner-receipt", { expectedVersion: 3, note: "" });
});
