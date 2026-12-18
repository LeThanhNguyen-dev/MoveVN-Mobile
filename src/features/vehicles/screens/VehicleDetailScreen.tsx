import AvailabilityAlertPanel from "@/features/availabilityAlerts/AvailabilityAlertPanel";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ViewInstance } from "react-native";
import TourOverlay from "@/features/onboarding/components/TourOverlay";
import { useBookingTour } from "@/features/onboarding/bookingTour";
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { ImageOff, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppText from "@/components/AppText";
import type { RouteProp } from "@react-navigation/native";
import { CommonActions, useFocusEffect } from "@react-navigation/native";
import { goBackOrFallback } from "@/navigation/goBackOrFallback";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { ExploreStackParamList } from "@/navigation/types";
import { BookingButton } from "@/features/booking/components/BookingControls";
import { useRefreshFavoritesOnFocus } from "@/features/favorites/useFavoriteSession";
import { getVehicleReviews, type ReviewResponse } from "@/features/review/reviewService";
import ReportViolationButton from "@/features/violations/ReportViolationButton";
import {
  createPricingQuote,
  getDeliveryConfig,
  getPublicVehicleById,
  getVehicleAvailability,
} from "@/features/vehicles/services/publicVehicleService";
import RentalPeriodSheet from "@/features/vehicles/components/RentalPeriodSheet";
import { calculateRentalDays } from "@/features/vehicles/utils/rentalPeriod";
import { isPeriodUnavailable, isPickupTooSoon } from "@/features/vehicles/utils/rentalAvailability";
import { getMinPrice } from "@/features/vehicles/ownerDisplay";
import type {
  BusyPeriod,
  PricingQuoteResponse,
  VehicleResponse,
} from "@/features/vehicles/types";
import VehicleAboutSection from "@/features/vehicles/components/detail/VehicleAboutSection";
import VehicleAvailabilityBanner from "@/features/vehicles/components/detail/VehicleAvailabilityBanner";
import VehicleBookingDock from "@/features/vehicles/components/detail/VehicleBookingDock";
import VehicleDetailHero from "@/features/vehicles/components/detail/VehicleDetailHero";
import VehicleDetailSkeleton from "@/features/vehicles/components/detail/VehicleDetailSkeleton";
import VehicleFeaturesSection from "@/features/vehicles/components/detail/VehicleFeaturesSection";
import VehicleMapCard from "@/features/vehicles/components/detail/VehicleMapCard";
import VehicleOwnerRow from "@/features/vehicles/components/detail/VehicleOwnerRow";
import VehiclePoliciesCard from "@/features/vehicles/components/detail/VehiclePoliciesCard";
import VehicleRentalCard from "@/features/vehicles/components/detail/VehicleRentalCard";
import VehicleReviewsSection from "@/features/vehicles/components/detail/VehicleReviewsSection";
import VehicleSummaryCard from "@/features/vehicles/components/detail/VehicleSummaryCard";
import { detailFont, useDetailTheme } from "@/features/vehicles/components/detail/detailTheme";
import { buildRentalPricing } from "@/features/vehicles/components/detail/rentalPricing";

type DetailRoute = Pick<RouteProp<ExploreStackParamList, "VehicleDetail">, "params">;
type DetailNav = Pick<
  NativeStackNavigationProp<ExploreStackParamList, "VehicleDetail">,
  "goBack" | "canGoBack" | "getState" | "dispatch"
>;

export default function VehicleDetailScreen({
  route,
  navigation,
  onBookPress,
  onOpenUserProfile,
}: {
  route: DetailRoute;
  navigation: DetailNav;
  onBookPress?: (params: { vehicleId: number; startDate: string; endDate: string }) => void;
  onOpenUserProfile?: (userId: number) => void;
}) {
  const { t } = useTranslation();
  const { p } = useDetailTheme();
  const styles = useMemo(() => createStyles(p), [p]);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { vehicleId, startDate, endDate } = route.params;
  const [vehicle, setVehicle] = useState<VehicleResponse | null | undefined>(undefined);
  const [retry, setRetry] = useState(0);
  const [reviews, setReviews] = useState<ReviewResponse[]>([]);
  const [reviewState, setReviewState] = useState<"loading" | "ready" | "error">("loading");
  useRefreshFavoritesOnFocus();
  const [imageIndex, setImageIndex] = useState(0);
  const [viewer, setViewer] = useState(false);
  const [start, setStart] = useState(startDate ?? "");
  const [end, setEnd] = useState(endDate ?? "");
  const [periodOpen, setPeriodOpen] = useState(false);
  const [busyPeriods, setBusyPeriods] = useState<BusyPeriod[]>([]);
  const [availabilityReady, setAvailabilityReady] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [deliveryConfig, setDeliveryConfig] = useState({ freeKm: 5, perKm: 10000, maxKm: 50 });
  const [quote, setQuote] = useState<PricingQuoteResponse | null>(null);
  const [quoteState, setQuoteState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const tourStep = useBookingTour((state) => state.step);
  const dockRef = useRef<ViewInstance>(null);

  // Khách có thể bấm vào xe luôn mà chưa bấm Tiếp tục ở danh sách:
  // đã tới chi tiết thì tour tự sang bước của màn này.
  useEffect(() => {
    if (useBookingTour.getState().step === "vehicleList") useBookingTour.getState().next();
  }, []);
  const [quoteRetry, setQuoteRetry] = useState(0);

  useEffect(() => {
    let active = true;
    getDeliveryConfig().then(config => { if (active) setDeliveryConfig(config); }).catch(() => undefined);
    return () => { active = false; };
  }, [retry]);

  useEffect(() => {
    let active = true;
    setQuote(null);
    if (calculateRentalDays(start, end) <= 0) { setQuoteState("idle"); return; }
    setQuoteState("loading");
    const timer = setTimeout(() => {
      createPricingQuote(vehicleId, start, end).then(data => { if (active) { setQuote(data); setQuoteState("ready"); } })
        .catch(() => { if (active) setQuoteState("error"); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [vehicleId, start, end, quoteRetry]);

  useEffect(() => {
    let cancelled = false;
    setVehicle(undefined);
    setImageIndex(0);
    setReviewState("loading");
    setReviews([]);
    setBusyPeriods([]);
    getVehicleReviews(vehicleId).then(data => { if (!cancelled) { setReviews(data); setReviewState("ready"); } }).catch(() => { if (!cancelled) setReviewState("error"); });
    getPublicVehicleById(vehicleId)
      .then((data) => {
        if (!cancelled) setVehicle(data ?? null);
      })
      .catch(() => {
        if (!cancelled) setVehicle(null);
      });
    return () => {
      cancelled = true;
    };
  }, [vehicleId, retry]);

  const photos = useMemo(() => vehicle ? [...new Set([vehicle.featuredImage, ...[...(vehicle.images ?? [])].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder).map(item => item.imageUrl)].filter((url): url is string => Boolean(url)))] : [], [vehicle]);
  const title = vehicle
    ? [vehicle.brandName, vehicle.modelName, vehicle.year].filter(Boolean).join(" ")
    : t("mobile:vehicleDetail.screen.titleFallback");
  const days = calculateRentalDays(start, end);
  const pricing = useMemo(() => buildRentalPricing(quote, days), [quote, days]);
  const basePrice = vehicle ? getMinPrice(vehicle) : null;
  const dailyPrice =
    days > 0 && quoteState === "ready" && pricing ? pricing.averagePerDay : basePrice;
  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : null;
  const tooSoon = days > 0 && isPickupTooSoon(start);
  const overlapping = days > 0 && isPeriodUnavailable(start, end, busyPeriods);
  const canBook =
    days > 0 &&
    !tooSoon && !overlapping &&
    availabilityReady &&
    !availabilityLoading &&
    quoteState === "ready" &&
    !!onBookPress;

  const availabilityRequest = useRef(0);
  const refreshAvailability = useCallback(async () => {
    const request = ++availabilityRequest.current;
    setAvailabilityLoading(true);
    setAvailabilityError(false);
    setAvailabilityReady(false);
    try {
      const data = await getVehicleAvailability(vehicleId);
      if (!data) throw new Error("Không tải được lịch xe.");
      if (request !== availabilityRequest.current) return;
      const periods = data.busyPeriods ?? [];
      setBusyPeriods(periods);
      setAvailabilityReady(true);
      return periods;
    } catch {
      if (request === availabilityRequest.current) setAvailabilityError(true);
    } finally {
      if (request === availabilityRequest.current) setAvailabilityLoading(false);
    }
  }, [vehicleId]);

  useFocusEffect(useCallback(() => {
    void refreshAvailability();
    return () => { availabilityRequest.current++; };
  }, [refreshAvailability, retry]));

  function openPeriod() {
    setPeriodOpen(true);
    void refreshAvailability();
  }
  const goBack = useCallback(() => {
    goBackOrFallback(navigation, () => {
      const state = navigation.getState();
      navigation.dispatch({
        ...CommonActions.reset({ index: 0, routes: [{ name: state.routeNames[0]! }] }),
        target: state.key,
      });
    });
  }, [navigation]);

  async function shareVehicle() {
    try {
      await Share.share({ message: t("mobile:vehicleDetail.screen.shareMessage", { title }) });
    } catch {
      // Người dùng huỷ chia sẻ hoặc thiết bị không hỗ trợ — không cần báo lỗi.
    }
  }

  async function bookVehicle() {
    if (!onBookPress || !canBook) return;
    const periods = await refreshAvailability();
    if (!periods) return;
    if (isPickupTooSoon(start) || isPeriodUnavailable(start, end, periods)) {
      setPeriodOpen(true);
      return;
    }
    onBookPress({ vehicleId, startDate: start, endDate: end });
  }

  const area = vehicle
    ? vehicle.address || vehicle.areaName || t("mobile:vehicleDetail.screen.addressFallback")
    : t("mobile:vehicleDetail.screen.addressFallback");

  return (
    <View style={styles.screen}>
      {vehicle === undefined ? (
        <VehicleDetailSkeleton bottomInset={insets.bottom} onBack={goBack} />
      ) : vehicle === null ? (
        <View style={[styles.errorWrap, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
          <Pressable
            accessibilityLabel={t("vehicleDetail:back")}
            accessibilityRole="button"
            hitSlop={6}
            onPress={goBack}
            style={({ pressed }) => [styles.errorBack, pressed && styles.pressed]}
          >
            <X color={p.ink} size={20} strokeWidth={2.2} />
          </Pressable>
          <View style={styles.errorBody}>
            <View style={styles.errorIcon}>
              <ImageOff color={p.brand} size={30} strokeWidth={1.9} />
            </View>
            <AppText style={styles.errorTitle}>{t("mobile:vehicleDetail.screen.loadErrorTitle")}</AppText>
            <AppText style={styles.errorText}>{t("mobile:vehicleDetail.screen.loadErrorBody")}</AppText>
            <View style={styles.errorButtonWrap}>
              <BookingButton
                title={t("common:retry")}
                onPress={() => setRetry(value => value + 1)}
              />
            </View>
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <VehicleDetailHero
              favoriteVehicleId={vehicleId}
              imageIndex={imageIndex}
              onBack={goBack}
              onIndexChange={setImageIndex}
              onOpenPhoto={(index) => {
                setImageIndex(index);
                setViewer(true);
              }}
              onShare={() => { void shareVehicle(); }}
              photos={photos}
              vehicleType={vehicle.vehicleType}
            />

            <VehicleSummaryCard
              averageRating={average}
              dailyPrice={dailyPrice}
              reviewCount={reviews.length}
              reviewState={reviewState}
              vehicle={vehicle}
            />

            <VehicleAvailabilityBanner
              availabilityError={availabilityError}
              availabilityLoading={availabilityLoading}
              availabilityReady={availabilityReady}
              days={days}
              endDate={end}
              onChangeDates={openPeriod}
              onRetry={() => { void refreshAvailability(); }}
              overlapping={overlapping}
              tooSoon={tooSoon}
              startDate={start}
            />

            <VehicleRentalCard
              days={days}
              endDate={end}
              onOpenPeriod={openPeriod}
              onRetryQuote={() => setQuoteRetry(value => value + 1)}
              pricing={pricing}
              quote={quote}
              quoteState={quoteState}
              startDate={start}
            />

            <View style={styles.alertWrap}>
              <AvailabilityAlertPanel
                key={vehicleId}
                endDate={end}
                ownerId={vehicle.ownerId}
                startDate={start}
                vehicleId={vehicleId}
              />
            </View>

            <VehicleOwnerRow
              onOpenProfile={vehicle.ownerId ? onOpenUserProfile : undefined}
              ownerId={vehicle.ownerId}
              ownerName={vehicle.ownerName}
            />

            <VehicleAboutSection description={vehicle.description} />
            <VehicleFeaturesSection features={vehicle.features ?? []} />

            <VehiclePoliciesCard
              delivery={{
                freeKm: vehicle.deliveryFreeRadiusKm ?? deliveryConfig.freeKm,
                perKm: vehicle.deliveryFeePerKm ?? deliveryConfig.perKm,
                maxKm: vehicle.deliveryMaxRadiusKm ?? deliveryConfig.maxKm,
              }}
              depositPercent={vehicle.depositPercent}
              securityDepositAmount={vehicle.securityDepositAmount}
              securityRequiresDeposit={vehicle.securityRequiresDeposit}
              surchargePolicies={vehicle.surchargePolicies ?? []}
            />

            <VehicleMapCard
              address={area}
              latitude={vehicle.latitude}
              longitude={vehicle.longitude}
              title={title}
            />

            <VehicleReviewsSection
              average={average}
              onOpenUserProfile={onOpenUserProfile}
              onRetry={() => setRetry(value => value + 1)}
              reviews={reviews}
              state={reviewState}
            />

            <View style={styles.reportWrap}>
              <ReportViolationButton
                target={{ targetType: "Vehicle", targetId: vehicleId, ownerId: vehicle.ownerId, label: title }}
                variant="link"
              />
            </View>

            <AppText style={styles.pageNote}>
              {t("mobile:vehicleDetail.screen.pageNote")}
            </AppText>
          </ScrollView>

          <VehicleBookingDock
            availabilityError={availabilityError}
            availabilityLoading={availabilityLoading}
            availabilityReady={availabilityReady}
            bottomInset={insets.bottom}
            canBook={canBook}
            dailyPrice={dailyPrice}
            days={days}
            hasBookingHandler={!!onBookPress}
            onBook={bookVehicle}
            onOpenPeriod={openPeriod}
            onRetryAvailability={() => { void refreshAvailability(); }}
            overlapping={overlapping}
            tooSoon={tooSoon}
            pricing={pricing}
            quoteState={quoteState}
            anchorRef={dockRef}
          />
        </>
      )}

      {tourStep === "vehicleDetail" && vehicle ? (
        <TourOverlay step="vehicleDetail" anchorRef={dockRef} />
      ) : null}

      <RentalPeriodSheet
        availabilityError={availabilityError}
        availabilityLoading={availabilityLoading}
        busyPeriods={busyPeriods}
        endDate={end}
        onClose={() => setPeriodOpen(false)}
        onEndDateChange={setEnd}
        onRetryAvailability={() => { void refreshAvailability(); }}
        onStartDateChange={setStart}
        startDate={start}
        visible={periodOpen}
      />

      <Modal animationType="fade" onRequestClose={() => setViewer(false)} visible={viewer}>
        <StatusBar style="light" />
        <View style={styles.viewer}>
          <View style={[styles.viewerHeader, { paddingTop: insets.top + 10 }]}>
            <AppText style={styles.viewerTitle} numberOfLines={1}>
              {title}
            </AppText>
            <AppText style={styles.viewerCount}>
              {photos.length > 0 ? `${Math.min(imageIndex + 1, photos.length)} / ${photos.length}` : ""}
            </AppText>
            <Pressable
              accessibilityLabel={t("common:imagePreview.close")}
              accessibilityRole="button"
              hitSlop={6}
              onPress={() => setViewer(false)}
              style={({ pressed }) => [styles.viewerClose, pressed && styles.pressed]}
            >
              <X color="#FFFFFF" size={20} strokeWidth={2.2} />
            </Pressable>
          </View>
          <FlatList
            key={`${width}-${imageIndex}`}
            data={photos}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            horizontal
            initialScrollIndex={imageIndex}
            keyExtractor={(item) => item}
            pagingEnabled
            renderItem={({ item }) => (
              <View style={[styles.viewerPage, { width }]}>
                <Image contentFit="contain" source={{ uri: item }} style={styles.viewerImage} />
              </View>
            )}
            showsHorizontalScrollIndicator={false}
          />
        </View>
      </Modal>
    </View>
  );
}

const createStyles = (p: ReturnType<typeof useDetailTheme>["p"]) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: p.canvas },
    content: { paddingBottom: 24 },
    alertWrap: { marginHorizontal: 14 },
    reportWrap: { alignItems: "center", paddingHorizontal: 20, paddingTop: 4 },
    pageNote: {
      color: p.faint,
      fontFamily: detailFont.regular,
      fontSize: 9.5,
      lineHeight: 15,
      textAlign: "center",
      marginTop: 22,
      marginHorizontal: 30,
    },
    pressed: { opacity: 0.65 },
    errorWrap: { flex: 1, paddingHorizontal: 18 },
    errorBack: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: p.surface,
      borderWidth: 1,
      borderColor: p.line,
    },
    errorBody: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingBottom: 60 },
    errorIcon: {
      width: 64,
      height: 64,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: p.brandSoft,
      marginBottom: 4,
    },
    errorTitle: {
      color: p.ink,
      fontFamily: detailFont.display,
      fontSize: 17,
      lineHeight: 22,
      textAlign: "center",
    },
    errorText: {
      color: p.muted,
      fontFamily: detailFont.regular,
      fontSize: 12.5,
      lineHeight: 19,
      textAlign: "center",
    },
    errorButtonWrap: { marginTop: 10, minWidth: 150 },
    viewer: { flex: 1, backgroundColor: "#0B0812" },
    viewerHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    viewerTitle: {
      flex: 1,
      color: "#FFFFFF",
      fontFamily: detailFont.semibold,
      fontSize: 13,
    },
    viewerCount: {
      color: "rgba(255,255,255,0.72)",
      fontFamily: detailFont.medium,
      fontSize: 11,
      fontVariant: ["tabular-nums"],
    },
    viewerClose: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.12)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.2)",
    },
    viewerPage: { flex: 1, justifyContent: "center" },
    viewerImage: { width: "100%", height: "82%" },
  });
