import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
import type { BookingContractState } from "@/features/booking/bookingPhases";

vi.stubGlobal("React", React); vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
vi.mock("react-native", () => ({
  View: "View", Text: "Text", Pressable: "Pressable", StyleSheet: { create: (styles: unknown) => styles },
  AccessibilityInfo: { isReduceMotionEnabled: async () => true, addEventListener: () => ({ remove() {} }) },
  AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) },
  Animated: { Value: class { constructor(_value: number) {} setValue() {} }, View: "AnimatedView" },
}));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.dark }) }));
vi.mock("lucide-react-native", () => ({ ChevronRight: "ChevronRight", KeyRound: "KeyRound", PackageCheck: "PackageCheck" }));
vi.mock("@/features/booking/components/detail/BookingDetailUI", () => ({ DetailPill: ({ label }: { label: string }) => React.createElement("Text", null, label) }));
vi.mock("@/features/contracts/components/ContractBlock", () => ({ default: (props: unknown) => React.createElement("ContractBlock", props as React.Attributes) }));
import BookingHandoverPhases from "@/features/booking/components/BookingHandoverPhases";

let tree: ReactTestRenderer;
afterEach(async () => { if (tree) await act(async () => tree.unmount()); });
const booking = { id: 88, status: "DepositPaid", canCheckInNow: true } as BookingResponse;
const contract: BookingContractState = { id: 1, status: "Active", ownerSignStatus: "Signed", customerSignStatus: "Signed", createdAt: "2026-12-01T01:00:00Z" };

it.each([false, true])("updates the visible phase frames when contract signatures refresh, owner=%s", async owner => {
  const props = { booking, reports: [] as InspectionReportResponse[], owner, userId: owner ? 8 : 40, onChanged: vi.fn(), onOpen: vi.fn(), onPhaseChange: vi.fn() };
  await act(async () => { tree = create(React.createElement(BookingHandoverPhases, props)); });
  expect(JSON.stringify(tree.toJSON())).toContain("Đang kiểm tra hợp đồng");
  const block = tree.root.find(node => (node.type as unknown) === "ContractBlock");
  await act(async () => block.props.onContractsLoaded([{ ...contract, status: "PendingSigning", customerSignStatus: "Unsigned" }]));
  expect(JSON.stringify(tree.toJSON())).toContain("Chờ khách thuê ký");
  expect(JSON.stringify(tree.toJSON())).toContain("Chờ ký xong hợp đồng");
  expect(JSON.stringify(tree.toJSON())).toContain("Khách thuê và chủ xe cần ký đủ hợp đồng trước khi nhận xe.");
  expect(JSON.stringify(tree.toJSON())).not.toContain("Đã có thể nhận xe");
  await act(async () => block.props.onContractsLoaded([contract]));
  expect(props.onPhaseChange).toHaveBeenLastCalledWith("CheckIn");
  expect(JSON.stringify(tree.toJSON())).toContain("Đã ký đủ hai bên");
  expect(JSON.stringify(tree.toJSON())).toContain("Chờ chủ xe lập biên bản check-in");
  expect(JSON.stringify(tree.toJSON())).toContain("Đã có thể nhận xe");
  const confirmed = { type: "CheckIn", isCustomerConfirmed: true } as InspectionReportResponse;
  await act(async () => tree.update(React.createElement(BookingHandoverPhases, { ...props, booking: { ...booking, status: "InProgress" }, reports: [confirmed] })));
  expect(props.onPhaseChange).toHaveBeenLastCalledWith("CheckOut");
  expect(JSON.stringify(tree.toJSON())).toContain("Đã xác nhận nhận xe");
  expect(JSON.stringify(tree.toJSON())).toContain("Chờ chủ xe lập biên bản check-out");
});
