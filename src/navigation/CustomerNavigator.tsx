import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePushNavigation } from "@/features/notifications/pushNavigation";
import { useLicenseRenewalNavigation } from "@/features/driverLicenses/licenseRenewalNavigation";
import { getSessionGeneration } from "@/features/auth/hooks/useAuth";
import DriverLicenseScreen from "@/features/driverLicenses/screens/DriverLicenseScreen";
import { CalendarCheck, Gift, LayoutGrid, MessageSquare, UserRound } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import type { ViewInstance } from "react-native";
import { showToast } from "@/features/notifications/toastStore";
import TourOverlay from "@/features/onboarding/components/TourOverlay";
import { useBookingTour } from "@/features/onboarding/bookingTour";
import { SafeAreaView } from "react-native-safe-area-context";
import AccountTabScreen from "@/features/app/screens/AccountTabScreen";
import AccountReviewsScreen from "@/features/review/screens/AccountReviewsScreen";
import WalletScreen from "@/features/wallets/screens/WalletScreen";
import type { WalletTabKey } from "@/features/wallets/navigation/WalletNavigator";
import UserProfileScreen from "@/features/app/screens/UserProfileScreen";
import AssistantFab from "@/features/assistant/components/AssistantFab";
import type { QuickBookParams } from "@/features/assistant/screens/AssistantScreen";
import type { DisputeCreatePrefill } from "@/features/disputes/screens/DisputesScreen";
import PublicUserProfileScreen from "@/features/users/screens/PublicUserProfileScreen";
import type { AuthUser } from "@/features/auth/types";
import DealsNavigator from "./DealsNavigator";
import ExploreNavigator from "./ExploreNavigator";
import TripsNavigator from "./TripsNavigator";
import ChatNavigator from "./ChatNavigator";
import FavoritesNavigator from "./FavoritesNavigator";
import { useFavoriteStore } from "@/features/favorites/useFavorites";
import { useChatStore } from "@/features/chat/useChat";
import { useGpsPublisher } from "@/features/gps/useGpsPublisher";
import MobileBottomBar, { type MobileTabItem } from "./MobileBottomBar";
import { useTheme } from "@/theme/useTheme";

type CustomerTabKey = "trips" | "deals" | "explore" | "messages" | "account";

export default function CustomerNavigator({ user, initialQuickBook }: { user: AuthUser; initialQuickBook?: QuickBookParams | null }) {
  const { t, i18n } = useTranslation();
  // Nhãn tab phải dựng trong component để đổi theo ngôn ngữ đang chọn.
  const customerTabs = useMemo<MobileTabItem<CustomerTabKey>[]>(
    () => [
      { key: "trips", label: t("mobile:navigation.trips"), icon: CalendarCheck },
      { key: "deals", label: t("mobile:navigation.deals"), icon: Gift },
      { key: "explore", label: t("mobile:navigation.explore"), icon: LayoutGrid, prominent: true },
      { key: "messages", label: t("mobile:navigation.messages"), icon: MessageSquare },
      { key: "account", label: t("mobile:navigation.account"), icon: UserRound },
    ],
    [t, i18n.language],
  );
  // Publish GPS khi khách có chuyến InProgress/Returning (đăng ký từ TripDetail).
  useGpsPublisher();
  const [activeTab, setActiveTab] = useState<CustomerTabKey>("explore");
  const [showProfile, setShowProfile] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [walletInitialTab, setWalletInitialTab] = useState<WalletTabKey>("home");
  const [walletReturnToOwnerVerification, setWalletReturnToOwnerVerification] = useState(false);
  const [reopenOwnerVerification, setReopenOwnerVerification] = useState(false);
  const [profileUserId, setProfileUserId] = useState<number | null>(null);
  const showFavorites = useFavoriteStore((state) => state.open && state.userId === user.userId);
  const [exploreRoute, setExploreRoute] = useState("ExploreMain");
  const [vehicleListRequest, setVehicleListRequest] = useState(0);
  const [tripsRoute, setTripsRoute] = useState("TripList");
  const [pendingTripId, setPendingTripId] = useState<number | null>(null);
  const [tripRequest, setTripRequest] = useState(0);
  const pendingPush = usePushNavigation(state => state.pending);
  const licenseRenewal = useLicenseRenewalNavigation(state => state.pending);
  const [chatRoute, setChatRoute] = useState("ChatList");
  const [chatEntry, setChatEntry] = useState<{ requestId: string; roomId?: string }>({ requestId: "messages" });
  const [pendingVehicleId, setPendingVehicleId] = useState<number | null>(null);
  const [quickBook, setQuickBook] = useState<QuickBookParams | null>(initialQuickBook ?? null);
  const [pendingDispute, setPendingDispute] = useState<DisputeCreatePrefill | null>(null);
  const [disputeOrigin, setDisputeOrigin] = useState<{ tab: "trips" } | null>(null);
  const [disputesVisible, setDisputesVisible] = useState(false);
  const unread = useChatStore((state) => state.rooms.reduce((sum, room) => sum + room.unreadCount, 0));
  const { theme } = useTheme();
  const tourStep = useBookingTour((state) => state.step);
  const tripsTabRef = useRef<ViewInstance>(null);

  // Bước "tab Chuyến đi": vừa sang bước kế vừa mở tab để khách thấy ngay danh
  // sách chuyến, kèm gợi ý bấm vào một chuyến cho bước chi tiết.
  const advanceToTrips = useCallback(() => {
    useBookingTour.getState().next();
    setActiveTab("trips");
    showToast({
      type: "info",
      title: t("mobile:tour.tripDetailHint.title"),
      message: t("mobile:tour.tripDetailHint.body"),
    });
  }, [t]);

  const openWallet = (initialTab: WalletTabKey = "home", returnToOwnerVerification = false) => {
    setWalletInitialTab(initialTab);
    setWalletReturnToOwnerVerification(returnToOwnerVerification);
    setShowWallet(true);
  };

  const closeWallet = () => {
    setShowWallet(false);
    if (walletReturnToOwnerVerification) setReopenOwnerVerification(true);
    setWalletReturnToOwnerVerification(false);
  };

  const handleExploreRouteChange = useCallback((routeName: string) => {
    setExploreRoute(routeName);
  }, []);

  /** "Dùng ngay" trên voucher hợp lệ: sang tab Khám phá và mở danh sách xe. */
  const openVehicleList = useCallback(() => {
    setActiveTab("explore");
    setVehicleListRequest((value) => value + 1);
  }, []);

  const goToTrip = useCallback((bookingId: number) => {
    setTripRequest(value => value + 1);
    setPendingTripId(bookingId);
    setTripsRoute("TripDetail");
    setActiveTab("trips");
  }, []);

  useEffect(() => {
    if (!pendingPush || pendingPush.userId !== user.userId || pendingPush.roleTarget !== "Customer") return;
    setShowProfile(false); setShowReviews(false); setShowWallet(false); setProfileUserId(null);
    useFavoriteStore.setState({ open: false });
    if (pendingPush.kind === "chat" && pendingPush.roomId) {
      setChatEntry({ requestId: pendingPush.requestId, roomId: pendingPush.roomId }); setActiveTab("messages");
      usePushNavigation.getState().clear(); return;
    }
    goToTrip(pendingPush.bookingId);
    usePushNavigation.getState().clear();
  }, [pendingPush, user.userId, goToTrip]);

  const consumePendingTrip = useCallback(() => {
    setPendingTripId(null);
  }, []);

  // Mở hồ sơ công khai của người dùng (chủ xe / khách / người đánh giá).
  const openUserProfile = useCallback((userId: number) => {
    setProfileUserId(userId);
  }, []);

  const handleQuickBook = useCallback((params: QuickBookParams) => {
    setQuickBook(params);
    setActiveTab("explore");
  }, []);

  const consumeQuickBook = useCallback(() => {
    setQuickBook(null);
  }, []);

  const openDisputes = useCallback((prefill?: DisputeCreatePrefill) => {
    setPendingDispute(prefill ?? null);
    // Luồng này chỉ được gọi từ chi tiết chuyến đi → back phải về lại đó.
    setDisputeOrigin(prefill?.bookingId != null ? { tab: "trips" as const } : null);
    setActiveTab("account");
  }, []);

  const consumeDisputes = useCallback(() => {
    setPendingDispute(null);
    setDisputeOrigin(null);
  }, []);

  // Thoát khỏi luồng deep-link (tạo từ chi tiết booking): dọn prefill
  // rồi quay về đúng tab chuyến đi thay vì kẹt ở "Tranh chấp của tôi".
  const exitDisputesToOrigin = useCallback(() => {
    setPendingDispute(null);
    setDisputeOrigin(null);
    setActiveTab("trips");
  }, []);

  // Ẩn bottom bar khi vào màn con (List / Detail / Chat), chỉ hiện ở màn
  // Khám phá chính, danh sách chuyến đi và danh sách tin nhắn.
  // Ẩn cả cụm Tranh chấp (list/detail/create) để full-screen.
  const showBottomBar =
    !disputesVisible &&
    (activeTab !== "explore" || exploreRoute === "ExploreMain") &&
    (activeTab !== "messages" || chatRoute === "ChatList") &&
    (activeTab !== "trips" || tripsRoute === "TripList");

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
      {licenseRenewal?.userId === user.userId && licenseRenewal.generation === getSessionGeneration() ? (
        <DriverLicenseScreen key={licenseRenewal.vehicleType ?? "Car"} initialVehicleType={licenseRenewal.vehicleType} onBack={() => useLicenseRenewalNavigation.getState().clear()} />
      ) : showFavorites ? (
        <FavoritesNavigator
          onClose={() => useFavoriteStore.setState({ open: false })}
          onExplore={() => { useFavoriteStore.setState({ open: false }); setActiveTab("explore"); }}
          onBookingCreated={(bookingId) => { useFavoriteStore.setState({ open: false }); goToTrip(bookingId); }}
        />
      ) : profileUserId != null ? (
        <PublicUserProfileScreen
          userId={profileUserId}
          onBack={() => setProfileUserId(null)}
          onOpenProfile={openUserProfile}
          onViewVehicle={(vehicleId) => {
            setProfileUserId(null);
            setPendingVehicleId(vehicleId);
            setActiveTab("explore");
          }}
          onOpenBooking={(bookingId) => {
            setProfileUserId(null);
            goToTrip(bookingId);
          }}
        />
      ) : showProfile ? (
        <UserProfileScreen onBack={() => setShowProfile(false)} user={user} />
      ) : showReviews ? (
        <AccountReviewsScreen onBack={() => setShowReviews(false)} onOpenBooking={(bookingId, bookingRole) => {
          setShowReviews(false);
          if (bookingRole !== "Customer") return;
          setPendingTripId(bookingId);
          setTripRequest(value => value + 1);
          setTripsRoute("TripDetail");
          setActiveTab("trips");
        }} />
      ) : showWallet ? (
        <View style={[styles.screen, styles.overlayPad]}>
          <WalletScreen initialTab={walletInitialTab} onBack={closeWallet} />
        </View>
      ) : (
        <>
          <View style={styles.screen}>
            {activeTab === "explore" ? (
              <ExploreNavigator
                user={user}
                onAvatarPress={() => setShowProfile(true)}
                onRouteChange={handleExploreRouteChange}
                onBookingCreated={goToTrip}
                pendingVehicleId={pendingVehicleId}
                onConsumedVehicle={() => setPendingVehicleId(null)}
                quickBook={quickBook}
                onConsumedQuickBook={consumeQuickBook}
                onGoDeals={() => setActiveTab("deals")}
                openVehicleListRequest={vehicleListRequest}
                onConsumedVehicleListRequest={() => setVehicleListRequest(0)}
                onOpenUserProfile={openUserProfile}
              />
            ) : activeTab === "trips" ? (
              <TripsNavigator
                key={tripRequest}
                pendingBookingId={pendingTripId}
                onConsumedPending={consumePendingTrip}
                onRouteChange={setTripsRoute}
                onOpenDisputes={openDisputes}
                onOpenUserProfile={openUserProfile}
              />
            ) : activeTab === "deals" ? (
              <DealsNavigator onGoExplore={openVehicleList} />
            ) : activeTab === "messages" ? (
              <ChatNavigator key={chatEntry.requestId} initialRoomId={chatEntry.roomId} onConsumedInitialRoom={() => setChatEntry(value => ({ ...value, roomId: undefined }))} onRouteChange={setChatRoute} onOpenUserProfile={openUserProfile} />
            ) : (
              <AccountTabScreen
                onProfilePress={() => setShowProfile(true)}
                onReviewsPress={() => setShowReviews(true)}
                onWalletPress={openWallet}
                ownerVerificationOnOpen={reopenOwnerVerification}
                onOwnerVerificationOpened={() => setReopenOwnerVerification(false)}
                user={user}
                initialDisputes={pendingDispute}
                onConsumedDisputes={consumeDisputes}
                onDisputesVisibilityChange={setDisputesVisible}
                onExitDisputes={disputeOrigin ? exitDisputesToOrigin : undefined}
                onOpenBooking={goToTrip}
              />
            )}
          </View>
          {showBottomBar ? (
            <MobileBottomBar
              activeKey={activeTab}
              items={customerTabs.map((item) => item.key === "messages" ? { ...item, badge: unread } : item)}
              onChange={setActiveTab}
              anchorKey="trips"
              anchorRef={tripsTabRef}
            />
          ) : null}
          {showBottomBar && tourStep === "trip" ? (
            <TourOverlay step="trip" anchorRef={tripsTabRef} onNext={advanceToTrips} />
          ) : null}
          {/* Giữ xác nhận và thanh toán trong chat; mở chi tiết khi khách chọn. */}
          {!(activeTab === "trips" && (tripsRoute === "TripHandover" || tripsRoute === "ContractDetail")) && <AssistantFab key={user.userId} onViewVehicle={id => { setPendingVehicleId(id); setActiveTab("explore"); }} onViewBooking={goToTrip} onQuickBook={handleQuickBook} />}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1 },
  overlayPad: { paddingTop: 8 },
});
