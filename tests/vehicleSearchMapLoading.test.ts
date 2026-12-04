import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { favoriteDeferred, favoriteVehicle } from "./favoriteFixtures";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ list: vi.fn(), ai: vi.fn(), open: vi.fn() }));
vi.mock("@/components/ScooterLoading", () => ({ default: () => React.createElement("ScooterLoading") }));
vi.mock("@/features/vehicles/services/publicVehicleService", () => ({ getPublicMapVehicles: mocks.list, aiFilterMapPublicVehicles: mocks.ai }));
vi.mock("@/features/vehicles/components/VehicleListCard", () => ({ formatVehicleCurrency: (value: number) => String(value) }));
vi.mock("@/features/vehicles/components/vehicleSearchMapHtml", () => ({ buildVehicleSearchMapHtml: () => "<html></html>" }));
vi.mock("@/theme/useTheme", async () => { const { themes } = await import("@/theme/tokens"); return { useTheme: () => ({ theme: themes.light }) }; });
vi.mock("expo-image", () => ({ Image: "Image" }));
vi.mock("react-native-webview", () => ({ default: "WebView" }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock("lucide-react-native", () => ({ Bike: "Bike", Car: "Car", ChevronUp: "ChevronUp", MapPin: "MapPin" }));
vi.mock("react-native", () => ({
  View: "View", Text: "Text", Pressable: "Pressable", ActivityIndicator: "ActivityIndicator",
  Linking: { openURL: vi.fn() }, PanResponder: { create: () => ({ panHandlers: {} }) },
  StyleSheet: { create: (value: unknown) => value, hairlineWidth: 1 },
  useWindowDimensions: () => ({ width: 390, height: 844 }),
  FlatList: ({ data, renderItem, ListEmptyComponent }: { data: unknown[]; renderItem: (value: { item: unknown }) => React.ReactNode; ListEmptyComponent: React.ReactNode }) =>
    React.createElement("FlatList", null, data.length ? data.map((item, index) => React.createElement(React.Fragment, { key: index }, renderItem({ item }))) : ListEmptyComponent),
}));
import VehicleSearchMap from "@/features/vehicles/components/VehicleSearchMap";

let tree: ReactTestRenderer | undefined;
let serial = 0;
let props: React.ComponentProps<typeof VehicleSearchMap>;
const result = (id: number) => ({ items: [{ ...favoriteVehicle(id), latitude: 16, longitude: 108 }], totalCount: 1 });
const text = () => JSON.stringify(tree!.toJSON());
async function mount() { await act(async () => { tree = create(React.createElement(VehicleSearchMap, props)); }); }
async function tick() { await act(async () => { await vi.advanceTimersByTimeAsync(250); }); }
async function expand() { await act(async () => { tree!.root.findByProps({ accessibilityLabel: i18n.t("mobile:vehicleList.map.expandAria") }).props.onPress(); }); }
beforeEach(() => {
  vi.resetAllMocks(); vi.useFakeTimers();
  props = { params: { test: ++serial }, aiQuery: "", aiFilters: {}, aiSearching: false, aiSearchVersion: 1, aiPreview: null, center: null, radiusKm: 10, onOpenVehicle: mocks.open };
});
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; vi.useRealTimers(); });

it("shows the scooter inside the expanded map list while waiting for the first result", async () => {
  const pending = favoriteDeferred<ReturnType<typeof result>>(); mocks.list.mockReturnValue(pending.promise);
  await mount(); await expand(); await tick();
  expect(text()).toContain("ScooterLoading");
  expect(text()).not.toContain(i18n.t("vehicleList:map.empty"));
  await act(async () => pending.resolve(result(1)));
  expect(text()).toContain("City 1"); expect(text()).not.toContain("ScooterLoading");
});

it("offers retry on API failure instead of reporting an empty list", async () => {
  mocks.list.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(result(2));
  await mount(); await expand(); await tick();
  expect(text()).toContain(i18n.t("mobile:vehicleList.map.vehiclesError"));
  expect(text()).not.toContain(i18n.t("vehicleList:map.empty"));
  const retry = tree!.root.findAllByType("Pressable" as never).find((node) => node.findAllByType("Text" as never).some((child) => child.children.includes(i18n.t("common:retry"))));
  await act(async () => retry!.props.onPress()); await tick();
  expect(mocks.list).toHaveBeenCalledTimes(2); expect(text()).toContain("City 2");
});

it("retains old cards during a filter request, blocks stale card actions and ignores old responses", async () => {
  mocks.list.mockResolvedValueOnce(result(3));
  await mount(); await expand(); await tick();
  const old = favoriteDeferred<ReturnType<typeof result>>(); const latest = favoriteDeferred<ReturnType<typeof result>>();
  mocks.list.mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
  props = { ...props, params: { test: ++serial } };
  await act(async () => tree!.update(React.createElement(VehicleSearchMap, props))); await tick();
  expect(text()).toContain("City 3");
  expect(tree!.root.findByType("FlatList" as never).findAllByType("ScooterLoading" as never)).toHaveLength(0);
  const card = tree!.root.findAllByType("Pressable" as never).find((node) => node.props.accessibilityLabel === i18n.t("mobile:vehicleList.viewVehicleAria", { title: "Honda City 3" }));
  expect(card!.props.disabled).toBe(true);
  props = { ...props, params: { test: ++serial } };
  await act(async () => tree!.update(React.createElement(VehicleSearchMap, props))); await tick();
  await act(async () => latest.resolve(result(5)));
  await act(async () => old.resolve(result(4)));
  expect(text()).toContain("City 5"); expect(text()).not.toContain("City 4");
});

it("shows the actual empty state after a successful empty response", async () => {
  mocks.list.mockResolvedValue({ items: [], totalCount: 0 });
  await mount(); await expand(); await tick();
  expect(text()).toContain(i18n.t("vehicleList:map.empty")); expect(text()).not.toContain("ScooterLoading");
});
