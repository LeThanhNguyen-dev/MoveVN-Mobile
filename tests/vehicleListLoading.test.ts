import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { favoriteDeferred, favoritePage, favoriteVehicle } from "./favoriteFixtures";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ list: vi.fn(), ai: vi.fn(), navigate: vi.fn() }));
vi.mock("@/features/vehicles/services/publicVehicleService", () => ({ getPublicVehicles: mocks.list, aiFilterSearchPublicVehicles: mocks.ai }));
vi.mock("@/components/ScooterLoading", () => ({ default: () => React.createElement("ScooterLoading") }));
vi.mock("@/features/vehicles/components/VehicleSearchMap", () => ({ default: () => null }));
vi.mock("@/features/vehicles/components/VehicleListCard", () => ({ default: (props: unknown) => React.createElement("VehicleCard", props as object), formatVehicleCurrency: String }));
vi.mock("@/features/vehicles/components/VehicleFilterSheet", () => ({
  default: (props: unknown) => React.createElement("FilterSheet", props as object),
  EMPTY_FILTERS: { type: "", brandId: "", brandName: "", modelId: "", modelName: "", seatCount: "", minPrice: "", maxPrice: "", fuelType: "", transmission: "", bodyType: "", bikeType: "", pickupAddress: "", customerLat: "", customerLng: "", radiusKm: "10" },
  getFuelLabel: String, getTransmissionLabel: String,
}));
vi.mock("@/features/vehicles/components/AreaPickerSheet", () => ({ default: () => null }));
vi.mock("@/features/vehicles/components/RentalPeriodSheet", () => ({ default: () => null }));
vi.mock("@/features/vehicles/utils/searchPrefs", () => ({ saveSearchPrefs: vi.fn() }));
vi.mock("@/features/favorites/useFavoriteSession", () => ({ useRefreshFavoritesOnFocus: vi.fn() }));
vi.mock("@/features/onboarding/components/TourOverlay", () => ({ default: () => null }));
vi.mock("@/features/onboarding/bookingTour", () => ({ useBookingTour: Object.assign(() => "done", { getState: () => ({ step: "done" }) }) }));
vi.mock("@/features/notifications/toastStore", () => ({ showToast: vi.fn() }));
vi.mock("@/theme/useTheme", async () => { const { themes } = await import("@/theme/tokens"); return { useTheme: () => ({ theme: themes.light }) }; });
vi.mock("expo-image", () => ({ Image: { prefetch: vi.fn().mockResolvedValue(undefined) } }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock("lucide-react-native", () => Object.fromEntries(["ArrowLeft", "CalendarDays", "Check", "ChevronDown", "List", "Map", "MapPin", "SlidersHorizontal", "X"].map((name) => [name, name])));
vi.mock("react-native", () => ({
  View: "View", Text: "Text", Pressable: "Pressable", ActivityIndicator: "ActivityIndicator",
  StyleSheet: { create: (value: unknown) => value },
  Modal: () => null,
  FlatList: ({ data, renderItem, ListHeaderComponent, ListEmptyComponent, ListFooterComponent, onEndReached }: {
    data: unknown[]; renderItem: (value: { item: unknown }) => React.ReactNode; ListHeaderComponent: React.ReactNode; ListEmptyComponent: React.ReactNode; ListFooterComponent: React.ReactNode; onEndReached: () => void;
  }) => React.createElement("FlatList", { onEndReached }, ListHeaderComponent, data.length ? data.map((item, index) => React.createElement(React.Fragment, { key: index }, renderItem({ item }))) : ListEmptyComponent, ListFooterComponent),
}));
import VehicleListScreen from "@/features/vehicles/screens/VehicleListScreen";

let tree: ReactTestRenderer | undefined;
const text = () => JSON.stringify(tree!.toJSON());
async function mount() {
  const props = { route: { params: { type: "", province: "", district: "", startDate: "", endDate: "" } }, navigation: { navigate: mocks.navigate } } as unknown as React.ComponentProps<typeof VehicleListScreen>;
  await act(async () => { tree = create(React.createElement(VehicleListScreen, props)); });
}
async function apply(values: object, query = "") {
  const filter = tree!.root.findByType("FilterSheet" as never);
  await act(async () => filter.props.onApply({ ...filter.props.initial, ...values }, query));
}
async function retry() {
  const button = tree!.root.findAllByType("Pressable" as never).find((node) => node.findAllByType("Text" as never).some((child) => child.children.includes(i18n.t("common:retry"))));
  expect(button).toBeDefined();
  await act(async () => button!.props.onPress());
}
beforeEach(() => { vi.clearAllMocks(); });
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; });

it("shows the scooter at the bottom while fetching the next page and keeps existing vehicles", async () => {
  const next = favoriteDeferred<ReturnType<typeof favoritePage>>();
  mocks.list.mockResolvedValueOnce(favoritePage([favoriteVehicle(1)], 1, 13)).mockReturnValueOnce(next.promise);
  await mount();
  await act(async () => tree!.root.findByType("FlatList" as never).props.onEndReached());
  expect(mocks.list.mock.calls[1]![0].page).toBe(2);
  expect(tree!.root.findAllByType("VehicleCard" as never)).toHaveLength(1);
  expect(text()).toContain("ScooterLoading");
  expect(text()).not.toContain("ActivityIndicator");
  await act(async () => next.resolve(favoritePage([favoriteVehicle(2)], 2, 13)));
  expect(tree!.root.findAllByType("VehicleCard" as never)).toHaveLength(2);
  expect(text()).not.toContain("ScooterLoading");
});

it("uses the scooter for first loading and a retryable error without a false empty message", async () => {
  const pending = favoriteDeferred<ReturnType<typeof favoritePage>>();
  mocks.list.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(favoritePage());
  await mount(); expect(text()).toContain("ScooterLoading");
  await act(async () => pending.reject(new Error("offline")));
  expect(text()).toContain(i18n.t("mobile:vehicleList.list.loadError"));
  expect(text()).not.toContain(i18n.t("vehicleList:results.emptyTitle"));
  await retry(); expect(tree!.root.findAllByType("VehicleCard" as never)).toHaveLength(1);
});

it("retains results during refetch, blocks navigation and ignores a stale response", async () => {
  mocks.list.mockResolvedValueOnce(favoritePage()); await mount();
  const old = favoriteDeferred<ReturnType<typeof favoritePage>>(); const latest = favoriteDeferred<ReturnType<typeof favoritePage>>();
  mocks.list.mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise);
  await apply({ minPrice: "100000" });
  expect(tree!.root.findAllByType("VehicleCard" as never)).toHaveLength(1);
  await act(async () => tree!.root.findByType("VehicleCard" as never).props.onOpen(1));
  expect(mocks.navigate).not.toHaveBeenCalled();
  await apply({ minPrice: "200000" });
  await act(async () => latest.resolve(favoritePage([])));
  await act(async () => old.resolve(favoritePage()));
  expect(tree!.root.findAllByType("VehicleCard" as never)).toHaveLength(0);
  expect(text()).toContain(i18n.t("vehicleList:results.emptyTitle"));
});

it("retries failed AI search with the same query instead of falling back to normal search", async () => {
  mocks.list.mockResolvedValue(favoritePage());
  mocks.ai.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ appliedFilters: {}, result: favoritePage(), semanticQuery: "xe máy", aiMatched: true });
  await mount(); await apply({}, "xe máy rẻ");
  expect(text()).toContain(i18n.t("mobile:vehicleList.ai.searchError"));
  await retry();
  expect(mocks.ai).toHaveBeenCalledTimes(2);
  expect(mocks.ai.mock.calls[1]![0].query).toBe("xe máy rẻ");
  expect(mocks.list).toHaveBeenCalledTimes(1);
});
