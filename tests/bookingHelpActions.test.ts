import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ support: vi.fn() }));
vi.mock("react-native", () => ({ View: "View" }));
vi.mock("lucide-react-native", () => ({ Headphones: "Headphones", Scale: "Scale" }));
vi.mock("@/features/supportTickets/ticketNavigation", () => ({ openSupportTickets: mocks.support }));
vi.mock("@/features/booking/components/detail/BookingDetailUI", () => ({ DetailButton: (props: object) => React.createElement("Button", props) }));
import BookingHelpActions from "@/features/booking/components/BookingHelpActions";
let tree: ReactTestRenderer;
afterEach(async () => { if (tree) await act(async () => tree.unmount()); vi.clearAllMocks(); });
it("opens support for the current booking and keeps the dispute action available", async () => {
  const dispute = vi.fn();
  await act(async () => { tree = create(React.createElement(BookingHelpActions, { bookingId: 88, onDispute: dispute })); });
  const buttons = tree.root.findAllByType("Button" as never);
  expect(buttons.map(node => node.props.label)).toEqual(["Yêu cầu hỗ trợ", "Tranh chấp"]);
  await act(async () => buttons[0]!.props.onPress());
  expect(mocks.support).toHaveBeenCalledWith({ bookingId: 88 });
  await act(async () => buttons[1]!.props.onPress());
  expect(dispute).toHaveBeenCalledOnce();
});
it("disables both actions during a booking operation", async () => {
  await act(async () => { tree = create(React.createElement(BookingHelpActions, { bookingId: 88, onDispute: vi.fn(), disabled: true })); });
  expect(tree.root.findAllByType("Button" as never).every(node => node.props.disabled)).toBe(true);
});
