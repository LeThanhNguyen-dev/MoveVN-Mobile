import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import i18n from "@/i18n";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({
  brands: vi.fn(),
  models: vi.fn(),
  apply: vi.fn(),
  close: vi.fn(),
}));
vi.mock("@/features/vehicles/services/catalogService", () => ({
  getCatalogBrands: mocks.brands,
  getCatalogModels: mocks.models,
  normalizeSearchText: (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim(),
}));
vi.mock("@/features/locations/components/AddressAutocomplete", () => ({
  default: (props: object) => React.createElement("AddressAutocomplete", props),
}));
vi.mock("@/features/vehicles/components/FilterSlider", () => ({
  DualRangeSlider: (props: object) =>
    React.createElement("DualRangeSlider", props),
  SingleSlider: (props: object) => React.createElement("SingleSlider", props),
  SliderCaption: () => null,
}));
vi.mock("@/theme/useTheme", async () => {
  const { themes } = await import("@/theme/tokens");
  return { useTheme: () => ({ theme: themes.light }) };
});
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 20 }),
}));
vi.mock("lucide-react-native", () =>
  Object.fromEntries(
    [
      "ArrowLeft",
      "Bike",
      "Car",
      "Check",
      "ChevronDown",
      "ChevronRight",
      "ChevronUp",
      "Layers",
      "LayoutGrid",
      "MapPin",
      "Search",
      "ShieldCheck",
      "SlidersHorizontal",
      "Sparkles",
      "X",
    ].map((name) => [name, name]),
  ),
);
vi.mock("react-native", () => ({
  View: "View",
  Text: "Text",
  TextInput: "TextInput",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  ActivityIndicator: "ActivityIndicator",
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Modal: ({
    visible,
    children,
    ...props
  }: {
    visible: boolean;
    children: React.ReactNode;
  }) => (visible ? React.createElement("Modal", props, children) : null),
  Platform: { OS: "android" },
  Keyboard: { dismiss: vi.fn() },
  StyleSheet: {
    create: (styles: object) => styles,
    hairlineWidth: 1,
    absoluteFill: {},
  },
  Animated: {
    View: "AnimatedView",
    Value: class {
      setValue() {}
      interpolate() {
        return 0;
      }
    },
    timing: () => ({
      start: (done?: (value: { finished: boolean }) => void) =>
        done?.({ finished: true }),
      stop() {},
    }),
  },
  FlatList: ({
    data,
    renderItem,
    ListEmptyComponent,
  }: {
    data: { value: string }[];
    renderItem: (value: { item: { value: string } }) => React.ReactNode;
    ListEmptyComponent: React.ReactNode;
  }) =>
    React.createElement(
      "FlatList",
      null,
      data.length
        ? data.map((item) =>
            React.createElement(
              React.Fragment,
              { key: item.value },
              renderItem({ item }),
            ),
          )
        : ListEmptyComponent,
    ),
}));

import VehicleFilterSheet, {
  BIKE_TYPE_OPTIONS,
  EMPTY_FILTERS,
  type VehicleListFilters,
} from "@/features/vehicles/components/VehicleFilterSheet";

const cars = [
  { id: 1, name: "Toyota", vehicleType: "Car" },
  { id: 2, name: "VinFast", vehicleType: "Car" },
];
const bikes = [
  { id: 3, name: "Honda", vehicleType: "Motorbike" },
  { id: 4, name: "Yamaha", vehicleType: "Motorbike" },
];
let tree: ReactTestRenderer | undefined;
let props: React.ComponentProps<typeof VehicleFilterSheet>;
const node = (id: string) => tree!.root.findByProps({ testID: id });
const snapshot = () => JSON.stringify(tree!.toJSON());
async function press(id: string) {
  await act(async () => node(id).props.onPress());
}
async function change(id: string, value: string) {
  await act(async () => node(id).props.onChangeText(value));
}
async function pressText(label: string) {
  const button = tree!.root
    .findAllByType("Pressable" as never)
    .find((n) =>
      n
        .findAllByType("Text" as never)
        .some((text) => text.children.includes(label)),
    );
  expect(button, `Expected button: ${label}`).toBeDefined();
  await act(async () => button!.props.onPress());
}
async function mount(initial: Partial<VehicleListFilters> = {}, query = "") {
  props = {
    visible: true,
    initial: { ...EMPTY_FILTERS, ...initial },
    initialAiQuery: query,
    searching: false,
    resultCount: 42,
    onApply: mocks.apply,
    onClose: mocks.close,
  };
  await act(async () => {
    tree = create(React.createElement(VehicleFilterSheet, props));
  });
}
async function update(overrides: Partial<typeof props>) {
  props = { ...props, ...overrides };
  await act(async () =>
    tree!.update(React.createElement(VehicleFilterSheet, props)),
  );
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.brands.mockImplementation((type: string) =>
    Promise.resolve(
      type === "Motorbike"
        ? bikes
        : type === "Car"
          ? cars
          : [...cars, ...bikes],
    ),
  );
  mocks.models.mockResolvedValue([]);
});
afterEach(async () => {
  if (tree) await act(async () => tree!.unmount());
  tree = undefined;
});

it("keeps AI and filter edits as drafts, discards on close, and submits together", async () => {
  await mount({ type: "Car" }, "xe gia đình");
  await change("filter-ai-query", "  xe điện  ");
  await pressText(i18n.t("vehicleList:options.seats", { seats: "7" }));
  expect(mocks.apply).not.toHaveBeenCalled();
  await act(async () =>
    tree!.root.findByType("Modal" as never).props.onRequestClose(),
  );
  expect(mocks.close).toHaveBeenCalledOnce();
  await update({ visible: false });
  await update({ visible: true });
  expect(node("filter-ai-query").props.value).toBe("xe gia đình");
  await change("filter-ai-query", "  xe điện  ");
  await pressText(i18n.t("vehicleList:options.seats", { seats: "7" }));
  await press("filter-apply");
  expect(mocks.apply).toHaveBeenCalledWith(
    expect.objectContaining({ type: "Car", seatCount: "7" }),
    "xe điện",
  );
});

it("switches vehicle types without retaining incompatible filters or car-only options", async () => {
  await mount(
    {
      type: "Car",
      seatCount: "7",
      transmission: "Automatic",
      bodyType: "SUV",
      fuelType: "Diesel",
      brandId: "1",
      brandName: "Toyota",
      modelId: "8",
      modelName: "Vios",
      maxPrice: "1500000",
    },
    "xe tiết kiệm",
  );
  await press("filter-type-Motorbike");
  expect(snapshot()).not.toContain(i18n.t("vehicleList:filters.seats"));
  expect(snapshot()).not.toContain(i18n.t("vehicleList:filters.transmission"));
  expect(snapshot()).not.toContain(i18n.t("common:fuel.Diesel"));
  expect(snapshot()).toContain(i18n.t("vehicleList:filters.bikeType"));
  expect(node("filter-ai-query").props.value).toBe("xe tiết kiệm");
  await pressText(BIKE_TYPE_OPTIONS[0]!.label);
  await press("filter-apply");
  expect(mocks.apply).toHaveBeenCalledWith(
    expect.objectContaining({
      type: "Motorbike",
      seatCount: "",
      transmission: "",
      bodyType: "",
      fuelType: "",
      bikeType: "Scooter",
      brandId: "",
      modelId: "",
      minPrice: "",
      maxPrice: "",
    }),
    "xe tiết kiệm",
  );
});

it("clears bike-specific filters when switching to cars or all vehicles", async () => {
  await mount({ type: "Motorbike", bikeType: "Sport" });
  await press("filter-type-Car");
  expect(snapshot()).not.toContain(i18n.t("vehicleList:filters.bikeType"));
  await press("filter-type-all");
  expect(snapshot()).not.toContain(i18n.t("vehicleList:filters.seats"));
  await press("filter-apply");
  expect(mocks.apply).toHaveBeenCalledWith(
    expect.objectContaining({ type: "", bikeType: "", seatCount: "" }),
    "",
  );
});

it("uses a searchable catalog, clears the model on brand change and handles Android back inside the picker", async () => {
  mocks.models.mockResolvedValue([{ id: 10, brandId: 1, name: "Vios" }]);
  await mount({ type: "Car" });
  expect(node("filter-model").props.disabled).toBe(true);
  await press("filter-brand");
  await change("filter-catalog-search", "TOYO");
  expect(snapshot()).toContain("Toyota");
  expect(snapshot()).not.toContain("VinFast");
  await pressText("Toyota");
  await press("filter-model");
  await pressText("Vios");
  await press("filter-brand");
  await act(async () =>
    tree!.root.findByType("Modal" as never).props.onRequestClose(),
  );
  expect(mocks.close).not.toHaveBeenCalled();
  expect(node("filter-ai-query")).toBeDefined();
  await press("filter-brand");
  await pressText("VinFast");
  await press("filter-apply");
  expect(mocks.apply).toHaveBeenCalledWith(
    expect.objectContaining({
      brandId: "2",
      brandName: "VinFast",
      modelId: "",
      modelName: "",
    }),
    "",
  );
});

it("ignores a catalog response from a previously selected vehicle type", async () => {
  const old = deferred<typeof cars>();
  const current = deferred<typeof bikes>();
  mocks.brands
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(current.promise);
  await mount({ type: "Car" });
  await press("filter-type-Motorbike");
  await act(async () => current.resolve(bikes));
  await act(async () => old.resolve(cars));
  await press("filter-brand");
  expect(snapshot()).toContain("Honda");
  expect(snapshot()).not.toContain("Toyota");
});

it("ignores stale models after changing the selected brand", async () => {
  const old = deferred<{ id: number; brandId: number; name: string }[]>();
  mocks.models
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce([{ id: 20, brandId: 2, name: "VF 3" }]);
  await mount({ type: "Car", brandId: "1", brandName: "Toyota" });
  await press("filter-brand");
  await pressText("VinFast");
  await act(async () => old.resolve([{ id: 10, brandId: 1, name: "Vios" }]));
  await press("filter-model");
  expect(snapshot()).toContain("VF 3");
  expect(snapshot()).not.toContain("Vios");
});

it("requires resolved coordinates for the distance slider and invalidates them when the address changes", async () => {
  await mount({ type: "Car" });
  await press("filter-location-toggle");
  expect(tree!.root.findAllByType("SingleSlider" as never)).toHaveLength(0);
  let address = tree!.root.findByType("AddressAutocomplete" as never);
  await act(async () =>
    address.props.onSelect({
      address: "Thảo Điền",
      latitude: 10.8,
      longitude: 106.7,
    }),
  );
  expect(tree!.root.findAllByType("SingleSlider" as never)).toHaveLength(1);
  await change("filter-radius", "500");
  await act(async () => node("filter-radius").props.onBlur());
  expect(node("filter-radius").props.value).toBe("200");
  await change("filter-radius", "0");
  await act(async () => node("filter-radius").props.onBlur());
  expect(node("filter-radius").props.value).toBe("1");
  address = tree!.root.findByType("AddressAutocomplete" as never);
  await act(async () => address.props.onChange("Địa chỉ mới"));
  expect(tree!.root.findAllByType("SingleSlider" as never)).toHaveLength(0);
  await press("filter-apply");
  expect(mocks.apply).toHaveBeenCalledWith(
    expect.objectContaining({
      pickupAddress: "Địa chỉ mới",
      customerLat: "",
      customerLng: "",
    }),
    "",
  );
});

it("preserves a coordinate-based search even when it has no address label", async () => {
  await mount({
    type: "Car",
    customerLat: "0",
    customerLng: "106.7",
    radiusKm: "15",
  });
  expect(tree!.root.findAllByType("SingleSlider" as never)).toHaveLength(1);
  await press("filter-apply");
  expect(mocks.apply).toHaveBeenCalledWith(
    expect.objectContaining({
      customerLat: "0",
      customerLng: "106.7",
      radiusKm: "15",
    }),
    "",
  );
});

it("normalizes formatted price inputs even when applying without a blur", async () => {
  await mount({ type: "Car" });
  await change("filter-min-price", "600.000");
  await change("filter-max-price", "100.000");
  await press("filter-apply");
  expect(mocks.apply).toHaveBeenCalledWith(
    expect.objectContaining({ minPrice: "600000", maxPrice: "600000" }),
    "",
  );
});

it("clears AI, catalog and location while keeping the selected vehicle type", async () => {
  await mount(
    {
      type: "Motorbike",
      brandId: "3",
      brandName: "Honda",
      bikeType: "Sport",
      pickupAddress: "Thảo Điền",
      customerLat: "10.8",
      customerLng: "106.7",
      maxPrice: "250000",
    },
    "xe máy điện",
  );
  await press("filter-reset");
  expect(node("filter-ai-query").props.value).toBe("");
  expect(node("filter-model").props.disabled).toBe(true);
  await press("filter-apply");
  expect(mocks.apply).toHaveBeenCalledWith(
    { ...EMPTY_FILTERS, type: "Motorbike" },
    "",
  );
});

it("retries a failed catalog request and blocks applying while AI search is running", async () => {
  mocks.brands
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(cars);
  await mount({ type: "Car" });
  await press("filter-brand");
  expect(snapshot()).toContain(
    i18n.t("mobile:vehicleList.filters.optionsError"),
  );
  await pressText(i18n.t("common:retry"));
  await pressText("Toyota");
  await update({ searching: true });
  expect(node("filter-apply").props.disabled).toBe(true);
  await press("filter-apply");
  expect(mocks.apply).not.toHaveBeenCalled();
});
