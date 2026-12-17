import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
import DisputeBookingDocuments from "@/features/disputes/components/DisputeBookingDocuments";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator", Pressable: "Pressable", Text: "Text", View: "View",
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: {} }) }));
vi.mock("@/features/booking/bookingService", () => ({ getBookingById: async () => ({ id: 42 }) }));
vi.mock("@/features/booking/components/InspectionComparison", () => ({ default: "Comparison" }));
vi.mock("@/features/booking/components/InspectionReportCard", () => ({ default: "Report" }));
vi.mock("@/features/contracts/components/ContractBlock", () => ({ default: "Contract" }));

let view: ReactTestRenderer;
afterEach(() => { act(() => { view?.unmount(); }); });
const reports = [
  { id: 1, type: "CheckIn", version: 1, images: ["old"] },
  { id: 2, type: "CheckOut", version: 1, images: ["after"] },
  { id: 3, type: "CheckIn", version: 2, images: ["before"] },
];
async function render(data: typeof reports) {
  await act(async () => {
    view = create(React.createElement(DisputeBookingDocuments, { bookingId: 42, userId: 9, reports: data as unknown as React.ComponentProps<typeof DisputeBookingDocuments>["reports"] }));
  });
}
const nodes = (name: string) => view.root.findAll(node => String(node.type) === name);

it("compares only the latest versions and keeps older photos accessible in reports", async () => {
  await render(reports);
  expect(nodes("Comparison")[0]!.props).toMatchObject({ before: ["before"], after: ["after"] });
  expect(nodes("Contract")[0]!.props).toMatchObject({ restricted: true, canManage: false, userId: 9 });
  expect(nodes("Report")).toHaveLength(0);
  act(() => { nodes("Pressable")[0]!.props.onPress(); });
  expect(nodes("Report").map(node => [node.props.report.id, node.props.hidePhotos]))
    .toEqual([[1, false], [2, true], [3, true]]);
});

it("shows available photos even if the other report is missing", async () => {
  await render([reports[1]!]);
  expect(nodes("Comparison")[0]!.props).toMatchObject({ before: [], after: ["after"] });
});

it("keeps contract access without any inspection photos", async () => {
  await render([]);
  expect(nodes("Comparison")).toHaveLength(0);
  expect(nodes("Contract")).toHaveLength(1);
  expect(nodes("Pressable")).toHaveLength(0);
});
