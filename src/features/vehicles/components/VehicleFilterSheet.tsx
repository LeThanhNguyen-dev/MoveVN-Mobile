import {
  ArrowLeft,
  Bike,
  Car,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Layers,
  LayoutGrid,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import AppText from "@/components/AppText";
import { useTranslation } from "react-i18next";
import { localizedOption } from "@/i18n/liveLabels";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import type { CatalogBrand, CatalogModel } from "@/features/vehicles/types";
import {
  getCatalogBrands,
  getCatalogModels,
  normalizeSearchText,
} from "@/features/vehicles/services/catalogService";
import AddressAutocomplete from "@/features/locations/components/AddressAutocomplete";
import {
  DualRangeSlider,
  SingleSlider,
  SliderCaption,
} from "@/features/vehicles/components/FilterSlider";

export type VehicleListFilters = {
  type: "" | "Car" | "Motorbike";
  brandId: string;
  brandName: string;
  modelId: string;
  modelName: string;
  seatCount: string;
  minPrice: string;
  maxPrice: string;
  fuelType: string;
  transmission: string;
  bodyType: string;
  bikeType: string;
  pickupAddress: string;
  customerLat: string;
  customerLng: string;
  radiusKm: string;
};

export const EMPTY_FILTERS: VehicleListFilters = {
  type: "",
  brandId: "",
  brandName: "",
  modelId: "",
  modelName: "",
  seatCount: "",
  minPrice: "",
  maxPrice: "",
  fuelType: "",
  transmission: "",
  bodyType: "",
  bikeType: "",
  pickupAddress: "",
  customerLat: "",
  customerLng: "",
  radiusKm: "10",
};

export const SEAT_OPTIONS = ["2", "4", "5", "7", "8", "9", "16", "29", "30"];

export const FUEL_OPTIONS = [
  localizedOption("Gasoline", "common", "fuel.Gasoline"),
  localizedOption("Diesel", "common", "fuel.Diesel"),
  localizedOption("Electric", "common", "fuel.Electric"),
  localizedOption("Hybrid", "common", "fuel.Hybrid"),
  localizedOption("Plug-in Hybrid", "common", "fuel.Plug-in Hybrid"),
];

export const TRANSMISSION_OPTIONS = [
  localizedOption("Automatic", "vehicleList", "options.transmission.automatic"),
  localizedOption("Manual", "vehicleList", "options.transmission.manual"),
  localizedOption("CVT", "vehicleList", "options.transmission.cvt"),
  localizedOption("DCT", "vehicleList", "options.transmission.dct"),
];

export const CAR_BODY_TYPES = [
  localizedOption("Sedan", "vehicleList", "options.bodyTypes.sedan"),
  localizedOption("SUV", "vehicleList", "options.bodyTypes.suv"),
  localizedOption("Hatchback", "vehicleList", "options.bodyTypes.hatchback"),
  localizedOption("Coupe", "vehicleList", "options.bodyTypes.coupe"),
  localizedOption(
    "Convertible",
    "vehicleList",
    "options.bodyTypes.convertible",
  ),
  localizedOption("Pickup", "vehicleList", "options.bodyTypes.pickup"),
  localizedOption("MPV/Minivan", "vehicleList", "options.bodyTypes.mpv"),
  localizedOption("Wagon", "vehicleList", "options.bodyTypes.wagon"),
];

export const BIKE_TYPE_OPTIONS = [
  localizedOption("Scooter", "common", "bikeType.Scooter"),
  localizedOption("Manual", "common", "bikeType.Manual"),
  localizedOption("Clutch", "common", "bikeType.Clutch"),
  localizedOption("Sport", "common", "bikeType.Sport"),
  localizedOption("Cruiser", "common", "bikeType.Cruiser"),
  localizedOption("Adventure", "common", "bikeType.Adventure"),
];

export const MIN_PRICE_LIMIT = 0;
export const MAX_PRICE_LIMIT = 2_000_000;
export const PRICE_STEP = 50_000;
export const MIN_RADIUS_KM = 1;
export const MAX_RADIUS_KM = 200;

export function getFuelLabel(value: string): string {
  return FUEL_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function getTransmissionLabel(value: string): string {
  return TRANSMISSION_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

type VehicleFilterSheetProps = {
  visible: boolean;
  initial: VehicleListFilters;
  initialAiQuery: string;
  searching: boolean;
  resultCount?: number;
  onApply: (filters: VehicleListFilters, aiQuery: string) => void;
  onClose: () => void;
};

type Picker = "brand" | "model";
const COMMON_SEATS = ["4", "5", "7"];
const BIKE_MAX_PRICE = 300_000;
const BIKE_FUELS = new Set(["Gasoline", "Electric"]);

function clampRadius(value: string): number {
  const radius = value ? Number(value) : 10;
  return Math.min(
    MAX_RADIUS_KM,
    Math.max(MIN_RADIUS_KM, Number.isFinite(radius) ? radius : 10),
  );
}

function compatibleFilters(filters: VehicleListFilters): VehicleListFilters {
  if (filters.type === "Motorbike") {
    return {
      ...filters,
      seatCount: "",
      transmission: "",
      bodyType: "",
      fuelType: BIKE_FUELS.has(filters.fuelType) ? filters.fuelType : "",
    };
  }
  return filters.type === "Car" ? { ...filters, bikeType: "" } : { ...filters };
}

function normalizedFilters(filters: VehicleListFilters): VehicleListFilters {
  const low = Math.min(
    MAX_PRICE_LIMIT,
    Math.max(0, Number(filters.minPrice) || 0),
  );
  const high = filters.maxPrice
    ? Math.min(MAX_PRICE_LIMIT, Math.max(low, Number(filters.maxPrice) || 0))
    : MAX_PRICE_LIMIT;
  return compatibleFilters({
    ...filters,
    minPrice: filters.minPrice ? String(low) : "",
    maxPrice: filters.maxPrice ? String(high) : "",
    radiusKm: String(clampRadius(filters.radiusKm)),
  });
}

export default function VehicleFilterSheet({
  visible,
  initial,
  initialAiQuery,
  searching,
  onApply,
  onClose,
}: VehicleFilterSheetProps) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const locationY = useRef(0);
  const [draft, setDraft] = useState(() => compatibleFilters(initial));
  const [draftAiQuery, setDraftAiQuery] = useState(initialAiQuery);
  const [brands, setBrands] = useState<CatalogBrand[]>([]);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [loadingBrands, setLoadingBrands] = useState(false);
  const [loadingModels, setLoadingModels] = useState(false);
  const [brandError, setBrandError] = useState(false);
  const [modelError, setModelError] = useState(false);
  const [catalogRetry, setCatalogRetry] = useState(0);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [moreSeats, setMoreSeats] = useState(false);
  const [moreBikes, setMoreBikes] = useState(false);
  const [sliding, setSliding] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const next = compatibleFilters(initial);
    closing.current = false;
    setDraft(next);
    setDraftAiQuery(initialAiQuery);
    setPicker(null);
    setSliding(false);
    setMoreSeats(
      Boolean(next.seatCount && !COMMON_SEATS.includes(next.seatCount)),
    );
    setMoreBikes(
      BIKE_TYPE_OPTIONS.slice(3).some((o) => o.value === next.bikeType),
    );
    setAdvancedOpen(
      Boolean(next.fuelType || next.transmission || next.bodyType),
    );
    setLocationOpen(
      Boolean(next.pickupAddress || (next.customerLat && next.customerLng)),
    );
    slideAnim.setValue(0);
    const animation = Animated.timing(slideAnim, {
      toValue: 1,
      duration: 230,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
    // Reopening starts a fresh draft; parent updates while open must not replace edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setBrands([]);
    setLoadingBrands(true);
    setBrandError(false);
    getCatalogBrands(draft.type || undefined)
      .then((data) => {
        if (!cancelled)
          setBrands(
            data.filter((b) => !draft.type || b.vehicleType === draft.type),
          );
      })
      .catch(() => {
        if (!cancelled) setBrandError(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingBrands(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, draft.type, catalogRetry]);

  useEffect(() => {
    setModels([]);
    setModelError(false);
    if (!visible || !draft.brandId) {
      setLoadingModels(false);
      return;
    }
    let cancelled = false;
    setLoadingModels(true);
    getCatalogModels(Number(draft.brandId))
      .then((data) => {
        if (!cancelled)
          setModels(data.filter((m) => String(m.brandId) === draft.brandId));
      })
      .catch(() => {
        if (!cancelled) setModelError(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingModels(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, draft.brandId, catalogRetry]);

  function handleClose() {
    if (closing.current) return;
    closing.current = true;
    Keyboard.dismiss();
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onClose();
    });
  }

  function handleBack() {
    if (picker) {
      Keyboard.dismiss();
      setPicker(null);
    } else handleClose();
  }

  function set<K extends keyof VehicleListFilters>(
    key: K,
    value: VehicleListFilters[K],
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function changeType(type: VehicleListFilters["type"]) {
    if (type === draft.type) return;
    setDraft((prev) =>
      compatibleFilters({
        ...prev,
        type,
        brandId: "",
        brandName: "",
        modelId: "",
        modelName: "",
        seatCount: "",
        bodyType: "",
        bikeType: "",
        transmission: "",
        minPrice: "",
        maxPrice: "",
      }),
    );
    setMoreSeats(false);
    setMoreBikes(false);
    setSliding(false);
  }

  function handleClear() {
    Keyboard.dismiss();
    setDraft((prev) => ({ ...EMPTY_FILTERS, type: prev.type }));
    setDraftAiQuery("");
    setMoreSeats(false);
    setMoreBikes(false);
    setAdvancedOpen(false);
    setLocationOpen(false);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }

  function openPicker(next: Picker) {
    Keyboard.dismiss();
    setPickerQuery("");
    setPicker(next);
  }

  function selectCatalog(value: string, label: string) {
    setDraft((prev) =>
      picker === "brand"
        ? {
            ...prev,
            brandId: value,
            brandName: value ? label : "",
            modelId: "",
            modelName: "",
          }
        : { ...prev, modelId: value, modelName: value ? label : "" },
    );
    Keyboard.dismiss();
    setPicker(null);
  }

  const priceLimit = Math.min(
    MAX_PRICE_LIMIT,
    Math.max(
      draft.type === "Motorbike" ? BIKE_MAX_PRICE : MAX_PRICE_LIMIT,
      Number(draft.minPrice) || 0,
      Number(draft.maxPrice) || 0,
    ),
  );
  const priceLow = Math.min(
    priceLimit,
    Number(draft.minPrice) || MIN_PRICE_LIMIT,
  );
  const priceHigh = Math.max(
    priceLow,
    Math.min(priceLimit, draft.maxPrice ? Number(draft.maxPrice) : priceLimit),
  );
  const hasCoordinates = Boolean(draft.customerLat && draft.customerLng);
  const radiusValue = clampRadius(draft.radiusKm);
  const formatNumber = (value: string | number) =>
    value === ""
      ? ""
      : Number(value).toLocaleString(
          i18n.language === "en" ? "en-US" : "vi-VN",
        );
  const fuelOptions =
    draft.type === "Motorbike"
      ? FUEL_OPTIONS.filter((o) => BIKE_FUELS.has(o.value))
      : FUEL_OPTIONS;
  const advancedSummary = [
    draft.fuelType && getFuelLabel(draft.fuelType),
    draft.type === "Car" &&
      draft.transmission &&
      getTransmissionLabel(draft.transmission),
    draft.type === "Car" &&
      draft.bodyType &&
      (CAR_BODY_TYPES.find((option) => option.value === draft.bodyType)
        ?.label ??
        draft.bodyType),
  ]
    .filter(Boolean)
    .join(" · ");
  const pickerLoading = picker === "brand" ? loadingBrands : loadingModels;
  const pickerError = picker === "brand" ? brandError : modelError;
  const selectedId = picker === "brand" ? draft.brandId : draft.modelId;
  const catalogOptions = (picker === "brand" ? brands : models).map((item) => ({
    value: String(item.id),
    label: item.name,
  }));
  const pickerOptions = [
    { value: "", label: t("vehicleList:options.all") },
    ...catalogOptions,
  ].filter((o) =>
    normalizeSearchText(o.label).includes(normalizeSearchText(pickerQuery)),
  );

  function renderChips(
    options: { value: string; label: string }[],
    current: string,
    onPick: (value: string) => void,
  ) {
    return (
      <View style={styles.chipWrap}>
        {options.map((o) => (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: current === o.value }}
            onPress={() => onPick(current === o.value ? "" : o.value)}
            style={[styles.chip, current === o.value && styles.chipActive]}
          >
            <AppText
              style={[
                styles.chipText,
                current === o.value && styles.chipTextActive,
              ]}
            >
              {o.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={handleBack}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={styles.backdrop}
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel={t("mobile:vehicleList.filters.closeAria")}
        />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              paddingBottom: Math.max(insets.bottom, 16),
              transform: [
                {
                  translateY: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [600, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            {picker ? (
              <Pressable
                onPress={handleBack}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel={t(
                  "mobile:vehicleList.filters.backToFilters",
                )}
              >
                <ArrowLeft color={theme.text} size={21} />
              </Pressable>
            ) : null}
            <AppText accessibilityRole="header" style={styles.headerTitle}>
              {picker === "brand"
                ? t("mobile:vehicleList.filters.chooseBrand")
                : picker === "model"
                  ? t("mobile:vehicleList.filters.chooseModel")
                  : t("mobile:vehicleList.filters.title")}
            </AppText>
            <Pressable
              onPress={handleClose}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={t("mobile:vehicleList.filters.closeAria")}
            >
              <X color={theme.muted} size={20} />
            </Pressable>
          </View>

          {picker ? (
            <View style={styles.pickerBody}>
              <View style={styles.pickerSearch}>
                <Search size={18} color={theme.muted} />
                <TextInput
                  testID="filter-catalog-search"
                  value={pickerQuery}
                  onChangeText={setPickerQuery}
                  placeholder={
                    picker === "brand"
                      ? t("mobile:vehicleList.filters.searchBrand")
                      : t("mobile:vehicleList.filters.searchModel")
                  }
                  accessibilityLabel={
                    picker === "brand"
                      ? t("mobile:vehicleList.filters.searchBrand")
                      : t("mobile:vehicleList.filters.searchModel")
                  }
                  placeholderTextColor={theme.placeholder}
                  style={styles.searchInput}
                  autoCorrect={false}
                />
                {pickerQuery ? (
                  <Pressable
                    onPress={() => setPickerQuery("")}
                    style={styles.smallIconButton}
                    accessibilityRole="button"
                    accessibilityLabel={t(
                      "mobile:vehicleList.filters.clearCatalogSearch",
                    )}
                  >
                    <X size={17} color={theme.muted} />
                  </Pressable>
                ) : null}
              </View>
              {pickerLoading ? (
                <View style={styles.pickerState}>
                  <ActivityIndicator color={theme.brand} />
                  <AppText style={styles.hint}>
                    {t("mobile:vehicleList.filters.loadingOptions")}
                  </AppText>
                </View>
              ) : pickerError ? (
                <View style={styles.pickerState}>
                  <AppText style={styles.hint}>
                    {t("mobile:vehicleList.filters.optionsError")}
                  </AppText>
                  <Pressable
                    onPress={() => setCatalogRetry((v) => v + 1)}
                    style={styles.retryButton}
                    accessibilityRole="button"
                  >
                    <AppText style={styles.linkText}>
                      {t("common:retry")}
                    </AppText>
                  </Pressable>
                </View>
              ) : (
                <FlatList
                  data={pickerOptions}
                  keyExtractor={(item) => item.value || "all"}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode="on-drag"
                  renderItem={({ item }) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: selectedId === item.value,
                      }}
                      onPress={() => selectCatalog(item.value, item.label)}
                      style={styles.pickerOption}
                    >
                      <AppText
                        style={[
                          styles.pickerOptionText,
                          selectedId === item.value && styles.selectedText,
                        ]}
                      >
                        {item.label}
                      </AppText>
                      {selectedId === item.value ? (
                        <Check size={20} color={theme.brand} />
                      ) : null}
                    </Pressable>
                  )}
                  ListEmptyComponent={
                    <AppText style={styles.emptyText}>
                      {t("mobile:vehicleList.filters.noOptions")}
                    </AppText>
                  }
                />
              )}
            </View>
          ) : (
            <>
              <ScrollView
                ref={scrollRef}
                style={styles.body}
                contentContainerStyle={styles.bodyContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                scrollEnabled={!sliding}
              >
                <View style={styles.typeSwitch}>
                  {(
                    [
                      {
                        value: "",
                        label: t("vehicleList:options.all"),
                        Icon: LayoutGrid,
                      },
                      { value: "Car", label: t("common:car"), Icon: Car },
                      {
                        value: "Motorbike",
                        label: t("common:motorbike"),
                        Icon: Bike,
                      },
                    ] as const
                  ).map(({ value, label, Icon }) => (
                    <Pressable
                      key={value}
                      testID={`filter-type-${value || "all"}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: draft.type === value }}
                      onPress={() => changeType(value)}
                      style={[
                        styles.typeOption,
                        draft.type === value && styles.typeOptionActive,
                      ]}
                    >
                      <Icon
                        size={18}
                        color={draft.type === value ? theme.brand : theme.muted}
                      />
                      <AppText
                        numberOfLines={1}
                        style={[
                          styles.typeText,
                          draft.type === value && styles.selectedText,
                        ]}
                      >
                        {label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.section}>
                  <View style={styles.aiHeading}>
                    <AppText style={styles.sectionLabel}>
                      {t("mobile:vehicleList.filters.smartSearch")}
                    </AppText>
                    <View style={styles.aiBadge}>
                      <AppText style={styles.aiBadgeText}>AI</AppText>
                    </View>
                  </View>
                  <View style={styles.searchBox}>
                    <Sparkles color={theme.brand} size={18} />
                    <TextInput
                      testID="filter-ai-query"
                      value={draftAiQuery}
                      onChangeText={setDraftAiQuery}
                      accessibilityLabel={t(
                        "mobile:vehicleList.filters.smartSearch",
                      )}
                      placeholder={
                        draft.type === "Motorbike"
                          ? t(
                              "mobile:vehicleList.filters.smartSearchBikePlaceholder",
                            )
                          : t(
                              "mobile:vehicleList.filters.smartSearchPlaceholder",
                            )
                      }
                      placeholderTextColor={theme.placeholder}
                      style={styles.searchInput}
                      returnKeyType="done"
                    />
                    {draftAiQuery ? (
                      <Pressable
                        onPress={() => setDraftAiQuery("")}
                        style={styles.smallIconButton}
                        accessibilityRole="button"
                        accessibilityLabel={t(
                          "mobile:vehicleList.filters.clearSmartSearchAria",
                        )}
                      >
                        <X color={theme.muted} size={17} />
                      </Pressable>
                    ) : null}
                  </View>
                </View>

                <View style={styles.section}>
                  <View style={styles.sectionHead}>
                    <AppText style={styles.sectionLabel}>
                      {t("mobile:vehicleList.filters.rentalPrice")}
                    </AppText>
                    <AppText style={styles.sectionUnit}>
                      {t("mobile:vehicleList.map.perDaySuffix")}
                    </AppText>
                  </View>
                  <View style={styles.priceInputs}>
                    <View style={styles.priceField}>
                      <AppText style={styles.miniLabel}>
                        {t("vehicleList:price.from")}
                      </AppText>
                      <View style={styles.priceValue}>
                        <TextInput
                          testID="filter-min-price"
                          value={formatNumber(draft.minPrice)}
                          onChangeText={(v) =>
                            set("minPrice", v.replace(/[^0-9]/g, ""))
                          }
                          onBlur={() =>
                            setDraft((prev) => normalizedFilters(prev))
                          }
                          placeholder="0"
                          accessibilityLabel={t("vehicleList:price.minAria")}
                          placeholderTextColor={theme.placeholder}
                          keyboardType="number-pad"
                          style={styles.priceInput}
                        />
                        <AppText style={styles.currency}>đ</AppText>
                      </View>
                    </View>
                    <AppText style={styles.priceDash}>–</AppText>
                    <View style={styles.priceField}>
                      <AppText style={styles.miniLabel}>
                        {t("vehicleList:price.to")}
                      </AppText>
                      <View style={styles.priceValue}>
                        <TextInput
                          testID="filter-max-price"
                          value={formatNumber(draft.maxPrice)}
                          onChangeText={(v) =>
                            set("maxPrice", v.replace(/[^0-9]/g, ""))
                          }
                          onBlur={() =>
                            setDraft((prev) => normalizedFilters(prev))
                          }
                          placeholder={t(
                            "mobile:vehicleList.filters.noPriceLimit",
                          )}
                          accessibilityLabel={t("vehicleList:price.maxAria")}
                          placeholderTextColor={theme.placeholder}
                          keyboardType="number-pad"
                          style={styles.priceInput}
                        />
                        <AppText style={styles.currency}>đ</AppText>
                      </View>
                    </View>
                  </View>
                  <DualRangeSlider
                    min={MIN_PRICE_LIMIT}
                    max={priceLimit}
                    step={draft.type === "Motorbike" ? 10_000 : PRICE_STEP}
                    low={priceLow}
                    high={priceHigh}
                    onLowChange={(v) =>
                      set("minPrice", v <= MIN_PRICE_LIMIT ? "" : String(v))
                    }
                    onHighChange={(v) =>
                      set("maxPrice", v >= priceLimit ? "" : String(v))
                    }
                    onDragStateChange={setSliding}
                  />
                  <SliderCaption
                    left="0đ"
                    right={`${formatNumber(priceLimit)}đ+`}
                  />
                </View>

                <View
                  onLayout={(event) => {
                    locationY.current = event.nativeEvent.layout.y;
                  }}
                  style={[styles.accordion, styles.locationSection]}
                >
                  <Pressable
                    testID="filter-location-toggle"
                    onPress={() => setLocationOpen((v) => !v)}
                    style={styles.disclosure}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: locationOpen }}
                  >
                    <MapPin size={18} color={theme.muted} />
                    <AppText style={styles.rowLabel}>
                      {t("mobile:vehicleList.filters.location")}
                    </AppText>
                    <AppText numberOfLines={1} style={styles.rowValue}>
                      {hasCoordinates
                        ? `${draft.radiusKm || "10"} km`
                        : t("mobile:vehicleList.filters.addAddress")}
                    </AppText>
                    {locationOpen ? (
                      <ChevronUp size={16} color={theme.placeholder} />
                    ) : (
                      <ChevronDown size={16} color={theme.placeholder} />
                    )}
                  </Pressable>
                  {locationOpen ? (
                    <View style={styles.accordionBody}>
                      <AddressAutocomplete
                        value={draft.pickupAddress}
                        locale={i18n.language === "en" ? "en" : "vi"}
                        onChange={(value) =>
                          setDraft((prev) => ({
                            ...prev,
                            pickupAddress: value,
                            customerLat: "",
                            customerLng: "",
                          }))
                        }
                        onSelect={(selected) =>
                          setDraft((prev) => ({
                            ...prev,
                            pickupAddress: selected.address,
                            customerLat:
                              selected.latitude != null
                                ? String(selected.latitude)
                                : "",
                            customerLng:
                              selected.longitude != null
                                ? String(selected.longitude)
                                : "",
                            radiusKm: prev.radiusKm || "10",
                          }))
                        }
                        onManualChange={() =>
                          setDraft((prev) => ({
                            ...prev,
                            customerLat: "",
                            customerLng: "",
                          }))
                        }
                        onFocusInput={() =>
                          scrollRef.current?.scrollTo({
                            y: locationY.current,
                            animated: true,
                          })
                        }
                        label={t("vehicleList:filters.pickupAddress")}
                        placeholder={t(
                          "mobile:vehicleList.filters.pickupPlaceholder",
                        )}
                      />
                      {hasCoordinates ? (
                        <View style={styles.radiusSection}>
                          <View style={styles.sectionHead}>
                            <AppText style={styles.radiusLabel}>
                              {t("vehicleList:radius.label")}
                            </AppText>
                            <View style={styles.kmBox}>
                              <TextInput
                                testID="filter-radius"
                                value={draft.radiusKm}
                                onChangeText={(v) =>
                                  set("radiusKm", v.replace(/[^0-9]/g, ""))
                                }
                                onBlur={() =>
                                  setDraft((prev) => normalizedFilters(prev))
                                }
                                accessibilityLabel={t(
                                  "vehicleList:radius.aria",
                                )}
                                keyboardType="number-pad"
                                style={styles.kmInput}
                              />
                              <AppText style={styles.sectionUnit}>km</AppText>
                            </View>
                          </View>
                          <SingleSlider
                            min={MIN_RADIUS_KM}
                            max={MAX_RADIUS_KM}
                            step={1}
                            value={radiusValue}
                            onChange={(v) => set("radiusKm", String(v))}
                            onDragStateChange={setSliding}
                          />
                          <SliderCaption left="1 km" right="200 km" />
                        </View>
                      ) : (
                        <AppText style={styles.hint}>
                          {t("mobile:vehicleList.filters.radiusHint")}
                        </AppText>
                      )}
                    </View>
                  ) : null}
                </View>

                {draft.type === "Car" ? (
                  <View style={styles.section}>
                    <AppText style={styles.sectionTitle}>
                      {t("vehicleList:filters.seats")}
                    </AppText>
                    {renderChips(
                      (moreSeats ? SEAT_OPTIONS : COMMON_SEATS).map(
                        (value) => ({
                          value,
                          label: t("vehicleList:options.seats", {
                            seats: value,
                          }),
                        }),
                      ),
                      draft.seatCount,
                      (v) => set("seatCount", v),
                    )}
                    <Pressable
                      testID="filter-more-seats"
                      onPress={() => setMoreSeats((v) => !v)}
                      style={styles.moreButton}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: moreSeats }}
                    >
                      <AppText style={styles.moreText}>
                        {moreSeats
                          ? t("mobile:vehicleList.filters.showLess")
                          : t("mobile:vehicleList.filters.moreSeats")}
                      </AppText>
                      {moreSeats ? (
                        <ChevronUp size={14} color={theme.muted} />
                      ) : (
                        <ChevronDown size={14} color={theme.muted} />
                      )}
                    </Pressable>
                  </View>
                ) : draft.type === "Motorbike" ? (
                  <View style={styles.section}>
                    <AppText style={styles.sectionTitle}>
                      {t("vehicleList:filters.bikeType")}
                    </AppText>
                    {renderChips(
                      moreBikes
                        ? BIKE_TYPE_OPTIONS
                        : BIKE_TYPE_OPTIONS.slice(0, 3),
                      draft.bikeType,
                      (v) => set("bikeType", v),
                    )}
                    <Pressable
                      testID="filter-more-bikes"
                      onPress={() => setMoreBikes((v) => !v)}
                      style={styles.moreButton}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: moreBikes }}
                    >
                      <AppText style={styles.moreText}>
                        {moreBikes
                          ? t("mobile:vehicleList.filters.showLess")
                          : t("mobile:vehicleList.filters.moreBikeTypes")}
                      </AppText>
                      {moreBikes ? (
                        <ChevronUp size={14} color={theme.muted} />
                      ) : (
                        <ChevronDown size={14} color={theme.muted} />
                      )}
                    </Pressable>
                  </View>
                ) : null}

                <View style={styles.rows}>
                  <Pressable
                    testID="filter-brand"
                    onPress={() => openPicker("brand")}
                    style={styles.disclosure}
                    accessibilityRole="button"
                  >
                    <ShieldCheck size={18} color={theme.muted} />
                    <AppText style={styles.rowLabel}>
                      {t("vehicleList:filters.brand")}
                    </AppText>
                    <AppText
                      numberOfLines={1}
                      style={[
                        styles.rowValue,
                        Boolean(draft.brandId) && styles.selectedText,
                      ]}
                    >
                      {draft.brandName || t("vehicleList:options.all")}
                    </AppText>
                    <ChevronRight size={16} color={theme.placeholder} />
                  </Pressable>
                  <Pressable
                    testID="filter-model"
                    disabled={!draft.brandId}
                    accessibilityState={{ disabled: !draft.brandId }}
                    onPress={() => openPicker("model")}
                    style={[
                      styles.disclosure,
                      styles.rowBorder,
                      !draft.brandId && styles.disabledRow,
                    ]}
                    accessibilityRole="button"
                  >
                    <Layers size={18} color={theme.muted} />
                    <AppText style={styles.rowLabel}>
                      {t("vehicleList:filters.model")}
                    </AppText>
                    <AppText
                      numberOfLines={1}
                      style={[
                        styles.rowValue,
                        Boolean(draft.modelId) && styles.selectedText,
                      ]}
                    >
                      {draft.modelName ||
                        (draft.brandId
                          ? t("vehicleList:options.all")
                          : t("vehicleList:filters.chooseBrandFirst"))}
                    </AppText>
                    <ChevronRight size={16} color={theme.placeholder} />
                  </Pressable>
                </View>

                <View style={styles.accordion}>
                  <Pressable
                    testID="filter-advanced-toggle"
                    onPress={() => setAdvancedOpen((v) => !v)}
                    style={styles.disclosure}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: advancedOpen }}
                  >
                    <SlidersHorizontal size={18} color={theme.muted} />
                    <AppText style={styles.rowLabel}>
                      {t("mobile:vehicleList.filters.advanced")}
                    </AppText>
                    <AppText numberOfLines={1} style={styles.rowValue}>
                      {advancedSummary ||
                        t("mobile:vehicleList.filters.optional")}
                    </AppText>
                    {advancedOpen ? (
                      <ChevronUp size={16} color={theme.placeholder} />
                    ) : (
                      <ChevronDown size={16} color={theme.placeholder} />
                    )}
                  </Pressable>
                  {advancedOpen ? (
                    <View style={styles.accordionBody}>
                      <AppText style={styles.sectionTitle}>
                        {t("vehicleList:filters.fuel")}
                      </AppText>
                      {renderChips(fuelOptions, draft.fuelType, (v) =>
                        set("fuelType", v),
                      )}
                      {draft.type === "Car" ? (
                        <>
                          <AppText style={styles.advancedTitle}>
                            {t("vehicleList:filters.transmission")}
                          </AppText>
                          {renderChips(
                            TRANSMISSION_OPTIONS,
                            draft.transmission,
                            (v) => set("transmission", v),
                          )}
                          <AppText style={styles.advancedTitle}>
                            {t("mobile:vehicleList.filters.bodyTypeLabel")}
                          </AppText>
                          {renderChips(CAR_BODY_TYPES, draft.bodyType, (v) =>
                            set("bodyType", v),
                          )}
                        </>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </ScrollView>
              <View style={styles.footer}>
                <Pressable
                  testID="filter-reset"
                  onPress={handleClear}
                  style={styles.resetButton}
                  accessibilityRole="button"
                >
                  <AppText style={styles.clearText}>
                    {t("mobile:vehicleList.filters.reset")}
                  </AppText>
                </Pressable>
                <Pressable
                  testID="filter-apply"
                  disabled={searching}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: searching, busy: searching }}
                  onPress={() => {
                    if (searching || closing.current) return;
                    onApply(normalizedFilters(draft), draftAiQuery.trim());
                    handleClose();
                  }}
                  style={[
                    styles.doneButton,
                    searching && styles.doneButtonDisabled,
                  ]}
                >
                  {searching ? (
                    <ActivityIndicator size="small" color={theme.onBrand} />
                  ) : (
                    <AppText style={styles.doneText}>
                      {t("mobile:vehicleList.filters.viewResults")}
                    </AppText>
                  )}
                </Pressable>
              </View>
            </>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: theme.overlay,
    },
    backdrop: { ...StyleSheet.absoluteFill },
    sheet: {
      width: "100%",
      height: "87%",
      backgroundColor: theme.surface,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      paddingTop: 9,
      overflow: "hidden",
    },
    handle: {
      alignSelf: "center",
      width: 36,
      height: 4,
      borderRadius: 3,
      backgroundColor: theme.border,
      marginBottom: 3,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 20,
      paddingRight: 10,
      minHeight: 54,
      gap: 5,
    },
    headerTitle: {
      flex: 1,
      color: theme.text,
      fontSize: 20,
      fontWeight: "700",
      letterSpacing: -0.5,
      paddingVertical: 9,
    },
    iconButton: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    smallIconButton: {
      minWidth: 32,
      minHeight: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    body: { flex: 1 },
    bodyContent: { paddingHorizontal: 20, paddingTop: 5, paddingBottom: 16 },
    typeSwitch: {
      flexDirection: "row",
      backgroundColor: theme.surfaceAlt,
      padding: 4,
      borderRadius: 14,
      gap: 3,
    },
    typeOption: {
      flex: 1,
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderRadius: 10,
      paddingHorizontal: 4,
    },
    typeOptionActive: { backgroundColor: theme.surface },
    typeText: {
      color: theme.muted,
      fontSize: 13,
      fontWeight: "600",
      flexShrink: 1,
    },
    selectedText: { color: theme.brand },
    section: { marginTop: 20 },
    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      marginBottom: 12,
    },
    sectionLabel: { color: theme.text, fontSize: 14, fontWeight: "700" },
    sectionTitle: {
      color: theme.text,
      fontSize: 14,
      fontWeight: "700",
      marginBottom: 11,
    },
    sectionUnit: { color: theme.muted, fontSize: 12 },
    aiHeading: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
      marginBottom: 10,
    },
    aiBadge: {
      borderRadius: 4,
      paddingHorizontal: 5,
      paddingVertical: 2,
      backgroundColor: theme.brandSoft,
    },
    aiBadgeText: { color: theme.brand, fontSize: 10, fontWeight: "700" },
    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      borderWidth: 1,
      borderColor: theme.brandBorder,
      borderRadius: 13,
      backgroundColor: theme.input,
      paddingLeft: 12,
      paddingRight: 6,
      minHeight: 48,
    },
    searchInput: {
      flex: 1,
      minWidth: 0,
      color: theme.text,
      fontSize: 14,
      paddingVertical: 12,
    },
    priceInputs: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 12,
    },
    priceField: {
      flex: 1,
      minWidth: 0,
      paddingHorizontal: 12,
      paddingTop: 8,
      paddingBottom: 7,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
    },
    miniLabel: { color: theme.muted, fontSize: 11 },
    priceValue: { flexDirection: "row", alignItems: "center", gap: 3 },
    priceInput: {
      flex: 1,
      minWidth: 0,
      paddingVertical: 4,
      color: theme.text,
      fontSize: 16,
      fontWeight: "600",
    },
    currency: { color: theme.muted, fontSize: 12 },
    priceDash: { color: theme.placeholder, fontSize: 15 },
    chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: {
      minHeight: 42,
      paddingVertical: 10,
      paddingHorizontal: 13,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.border,
      justifyContent: "center",
      alignItems: "center",
    },
    chipActive: {
      backgroundColor: theme.brandSoft,
      borderColor: theme.brandBorder,
    },
    chipText: { color: theme.muted, fontSize: 13, fontWeight: "500" },
    chipTextActive: { color: theme.brand, fontWeight: "700" },
    moreButton: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      minHeight: 36,
      gap: 5,
      paddingTop: 2,
    },
    moreText: { color: theme.muted, fontSize: 12 },
    rows: {
      marginTop: 18,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    disclosure: {
      minHeight: 56,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
    },
    rowLabel: { color: theme.text, fontSize: 14, flexShrink: 1 },
    rowValue: {
      marginLeft: "auto",
      maxWidth: "43%",
      flexShrink: 1,
      color: theme.muted,
      fontSize: 12,
      textAlign: "right",
    },
    rowBorder: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: theme.divider,
    },
    disabledRow: { opacity: 0.5 },
    accordion: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
    },
    locationSection: {
      marginTop: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    accordionBody: { paddingTop: 2, paddingBottom: 18 },
    advancedTitle: {
      color: theme.text,
      fontSize: 14,
      fontWeight: "700",
      marginTop: 18,
      marginBottom: 11,
    },
    radiusSection: { marginTop: 16 },
    radiusLabel: {
      color: theme.text,
      flex: 1,
      fontSize: 13,
      fontWeight: "600",
    },
    kmBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      width: 85,
      minHeight: 42,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
    },
    kmInput: {
      flex: 1,
      paddingVertical: 7,
      color: theme.text,
      fontSize: 15,
      fontWeight: "600",
    },
    hint: { color: theme.muted, fontSize: 12, lineHeight: 19, marginTop: 10 },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 18,
      paddingHorizontal: 20,
      paddingTop: 13,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border,
    },
    resetButton: {
      minHeight: 48,
      justifyContent: "center",
      paddingHorizontal: 4,
    },
    clearText: { color: theme.muted, fontSize: 13, fontWeight: "600" },
    doneButton: {
      flex: 1,
      minHeight: 48,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: 13,
      backgroundColor: theme.brand,
      alignItems: "center",
      justifyContent: "center",
    },
    doneButtonDisabled: { opacity: 0.55 },
    doneText: {
      color: theme.onBrand,
      fontSize: 14,
      fontWeight: "700",
      textAlign: "center",
    },
    pickerBody: { flex: 1, paddingHorizontal: 20 },
    pickerSearch: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      paddingLeft: 12,
      paddingRight: 6,
      backgroundColor: theme.input,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      marginTop: 5,
      marginBottom: 10,
    },
    pickerOption: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: 55,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.divider,
    },
    pickerOptionText: { flex: 1, color: theme.text, fontSize: 15 },
    pickerState: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    retryButton: { minHeight: 44, padding: 12, marginTop: 6 },
    linkText: { color: theme.brand, fontSize: 14, fontWeight: "600" },
    emptyText: {
      color: theme.muted,
      fontSize: 14,
      lineHeight: 22,
      textAlign: "center",
      paddingVertical: 30,
    },
  });
