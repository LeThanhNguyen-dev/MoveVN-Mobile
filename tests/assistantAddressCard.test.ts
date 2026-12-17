import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";
import { setAssistantLocale } from "@/features/assistant/assistantLanguage";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const mocks = vi.hoisted(() => ({ autocomplete: vi.fn(), detail: vi.fn(), patch: vi.fn(), continue: vi.fn(), changed: vi.fn() }));
vi.mock("react-native", () => ({ View: "View", Text: "Text", TextInput: "TextInput", Pressable: "Pressable", ActivityIndicator: "ActivityIndicator", Linking: { openURL: vi.fn() } }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.light }) }));
vi.mock("expo-secure-store", () => ({ getItemAsync: vi.fn(async () => null), setItemAsync: vi.fn(async () => {}) }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (_error: unknown, fallback: string) => fallback }));
vi.mock("@/features/locations/services/locationService", () => ({ autocompleteGoongPlaces: mocks.autocomplete, getGoongPlaceDetail: mocks.detail }));
vi.mock("@/features/assistant/assistantService", () => ({ patchDraft: mocks.patch, assistantFailure: (_error: unknown, fallback: string) => fallback }));
import { AssistantAddressCard } from "@/features/assistant/components/AssistantAddressCard";

let tree: ReactTestRenderer;
const data = { draftId: "draft", version: 3, vehicleId: 24, field: "pickup", query: "72 Núi Thành" };
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers(); setAssistantLocale("vi");
  mocks.autocomplete.mockResolvedValue([{ placeId: "place-1", description: "72 Núi Thành, Đà Nẵng" }]);
  mocks.detail.mockResolvedValue({ placeId: "place-1", formattedAddress: "72 Núi Thành, Đà Nẵng", latitude: 16.1, longitude: 108.2 });
  mocks.patch.mockResolvedValue({ version: 4 }); mocks.continue.mockResolvedValue(undefined);
});
afterEach(async () => { if (tree) await act(async () => tree.unmount()); vi.useRealTimers(); });
async function render(disabled = false) {
  await act(async () => { tree = create(React.createElement(AssistantAddressCard, { data, conversationId: "conversation", disabled, onChanged: mocks.changed, onContinue: mocks.continue })); });
  await act(async () => { await vi.advanceTimersByTimeAsync(400); });
}
async function press(label: string) {
  const node = tree.root.findAllByType("Pressable" as never).find(button => button.findAllByType("Text" as never).some(text => React.Children.toArray(text.props.children).join("") === label));
  expect(node).toBeDefined();
  await act(async () => { await node!.props.onPress(); });
}
it("reuses the typed address and requires an actual suggestion before saving coordinates and continuing", async () => {
  await render();
  expect(mocks.autocomplete).toHaveBeenCalledWith("72 Núi Thành", 5);
  expect(mocks.patch).not.toHaveBeenCalled();
  await press("72 Núi Thành, Đà Nẵng");
  await press("Xác nhận vị trí và tiếp tục");
  expect(mocks.patch).toHaveBeenCalledWith("conversation", 3, { pickupAddress: "72 Núi Thành, Đà Nẵng", pickupLatitude: 16.1, pickupLongitude: 108.2 });
  expect(mocks.changed).toHaveBeenCalledOnce();
  expect(mocks.continue).toHaveBeenCalledWith("Tiếp tục đặt xe với địa chỉ vừa xác nhận");
});
it("keeps a failed or stale address update from continuing the booking", async () => {
  await render(); await press("72 Núi Thành, Đà Nẵng");
  mocks.patch.mockRejectedValueOnce(new Error("stale draft"));
  await press("Xác nhận vị trí và tiếp tục");
  expect(mocks.continue).not.toHaveBeenCalled();
});
it("does not resubmit the address when a continuation message has to be retried", async () => {
  await render(); await press("72 Núi Thành, Đà Nẵng");
  mocks.continue.mockRejectedValueOnce(new Error("network"));
  await press("Xác nhận vị trí và tiếp tục");
  await press("Tiếp tục đặt xe");
  expect(mocks.patch).toHaveBeenCalledOnce();
  expect(mocks.continue).toHaveBeenCalledTimes(2);
});
it("a stale card does not request or change an address", async () => {
  await render(true);
  expect(mocks.autocomplete).not.toHaveBeenCalled();
  expect(mocks.patch).not.toHaveBeenCalled();
});
