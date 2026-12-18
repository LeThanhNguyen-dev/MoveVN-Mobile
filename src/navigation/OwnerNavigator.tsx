import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePushNavigation } from "@/features/notifications/pushNavigation";
import { useLicenseRenewalNavigation } from "@/features/driverLicenses/licenseRenewalNavigation";
import { getSessionGeneration } from "@/features/auth/hooks/useAuth";
import DriverLicenseScreen from "@/features/driverLicenses/screens/DriverLicenseScreen";
import { CalendarCheck, CarFront, LayoutDashboard, MessageSquare, UserRound } from "lucide-react-native";
import { BackHandler, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AccountTabScreen from "@/features/app/screens/AccountTabScreen";
import AccountReviewsScreen from "@/features/review/screens/AccountReviewsScreen";
import WalletScreen from "@/features/wallets/screens/WalletScreen";
import OwnerOverviewScreen from "@/features/app/screens/OwnerOverviewScreen";
import OwnerAnalyticsScreen from "@/features/ownerAnalytics/OwnerAnalyticsScreen";
import OwnerCalendarScreen from "@/features/ownerCalendar/OwnerCalendarScreen";
import OwnerVehiclesScreen, { type OwnerVehicleRoute } from "@/features/app/screens/OwnerVehiclesScreen";
import GpsFleetScreen from "@/features/gps/screens/GpsFleetScreen";
import AssistantFab from "@/features/assistant/components/AssistantFab";
import type { DisputeCreatePrefill } from "@/features/disputes/screens/DisputesScreen";
import PublicUserProfileScreen from "@/features/users/screens/PublicUserProfileScreen";
import ChatNavigator from "./ChatNavigator";
import { useChatStore } from "@/features/chat/useChat";
import OwnerBookingsNavigator from "./OwnerBookingsNavigator";
import UserProfileScreen from "@/features/app/screens/UserProfileScreen";
import type { AuthUser } from "@/features/auth/types";
import MobileBottomBar, { type MobileTabItem } from "./MobileBottomBar";
import { useTheme } from "@/theme/useTheme";

type OwnerTabKey = "vehicles" | "bookings" | "overview" | "messages" | "account";

export default function OwnerNavigator({ user }: { user: AuthUser }) {
  const { t, i18n } = useTranslation();
  // Nhãn tab phải dựng trong component để đổi theo ngôn ngữ đang chọn.
  const ownerTabs = useMemo<MobileTabItem<OwnerTabKey>[]>(
    () => [
      { key: "vehicles", label: t("mobile:navigation.ownerVehicles"), icon: CarFront },
      { key: "bookings", label: t("mobile:navigation.ownerBookings"), icon: CalendarCheck },
      { key: "overview", label: t("mobile:navigation.ownerOverview"), icon: LayoutDashboard, prominent: true },
      { key: "messages", label: t("mobile:navigation.messages"), icon: MessageSquare },
      { key: "account", label: t("mobile:navigation.account"), icon: UserRound },
    ],
    [t, i18n.language],
  );
  const [activeTab, setActiveTab] = useState<OwnerTabKey>("overview");
  const [showProfile, setShowProfile] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showFleet, setShowFleet] = useState(false);
  useEffect(() => {
    if (!showAnalytics) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { setShowAnalytics(false); return true; });
    return () => listener.remove();
  }, [showAnalytics]);
  useEffect(() => {
    if (!showFleet) return;
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { setShowFleet(false); return true; });
    return () => listener.remove();
  }, [showFleet]);
  const [vehicleEntry, setVehicleEntry] = useState<{ key: number; route: OwnerVehicleRoute }>({ key: 0, route: { name: "list" } });
  const [profileUserId, setProfileUserId] = useState<number | null>(null);
  const [chatRoute, setChatRoute] = useState("ChatList");
  const [chatEntry, setChatEntry] = useState<{ requestId: string; roomId?: string }>({ requestId: "messages" });
  const [bookingRoute, setBookingRoute] = useState("OwnerBookingList");
  const [trackingEntry, setTrackingEntry] = useState<{ bookingId: number; vehicleName?: string; requestId: string } | null>(null);
  const [pushBooking, setPushBooking] = useState<{ bookingId: number; requestId: string } | null>(null);
  const pendingPush = usePushNavigation(state => state.pending);
  const licenseRenewal = useLicenseRenewalNavigation(state => state.pending);
  useEffect(() => {
    if (!pendingPush || pendingPush.userId !== user.userId || pendingPush.roleTarget !== "Owner") return;
    setShowProfile(false); setShowReviews(false); setShowWallet(false); setShowAnalytics(false); setShowCalendar(false); setShowFleet(false); setProfileUserId(null);
    setTrackingEntry(null);
    if (pendingPush.kind === "chat" && pendingPush.roomId) {
      setChatEntry({ requestId: pendingPush.requestId, roomId: pendingPush.roomId }); setActiveTab("messages");
      usePushNavigation.getState().clear(); return;
    }
    setPushBooking(pendingPush);
    setActiveTab("bookings");
    usePushNavigation.getState().clear();
  }, [pendingPush, user.userId]);
  const [pendingDispute, setPendingDispute] = useState<DisputeCreatePrefill | null>(null);
  const [disputeOrigin, setDisputeOrigin] = useState<{ tab: "bookings" } | null>(null);
  const [disputesVisible, setDisputesVisible] = useState(false);
  const unread = useChatStore((state) => state.rooms.reduce((sum, room) => sum + room.unreadCount, 0));
  const { theme } = useTheme();

  // Mở hồ sơ công khai của người dùng (khách thuê / người đánh giá).
  const openUserProfile = useCallback((userId: number) => {
    setProfileUserId(userId);
  }, []);

  const openDisputes = useCallback((prefill?: DisputeCreatePrefill) => {
    setPendingDispute(prefill ?? null);
    // Luồng này chỉ được gọi từ chi tiết đơn thuê → back phải về lại đó.
    setDisputeOrigin(prefill?.bookingId != null ? { tab: "bookings" as const } : null);
    setActiveTab("account");
  }, []);

  const consumeDisputes = useCallback(() => {
    setPendingDispute(null);
    setDisputeOrigin(null);
  }, []);

  // Thoát khỏi luồng deep-link: dọn prefill rồi quay về đúng tab đơn thuê.
  const exitDisputesToOrigin = useCallback(() => {
    setPendingDispute(null);
    setDisputeOrigin(null);
    setActiveTab("bookings");
  }, []);

  return (
    <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
      {licenseRenewal?.userId === user.userId && licenseRenewal.generation === getSessionGeneration() ? (
        <DriverLicenseScreen key={licenseRenewal.vehicleType ?? "Car"} initialVehicleType={licenseRenewal.vehicleType} onBack={() => useLicenseRenewalNavigation.getState().clear()} />
      ) : showCalendar ? (
        <OwnerCalendarScreen user={user} onBack={() => setShowCalendar(false)}
          onOpenBooking={bookingId => { setShowCalendar(false); setTrackingEntry(null); setPushBooking({ bookingId, requestId: `calendar-${bookingId}-${Date.now()}` }); setActiveTab("bookings"); }}
          onOpenVehicle={vehicleId => { setShowCalendar(false); setVehicleEntry(value => ({ key: value.key + 1, route: { name: "detail", vehicleId } })); setActiveTab("vehicles"); }} />
      ) : showAnalytics ? (
        <OwnerAnalyticsScreen user={user} onBack={() => setShowAnalytics(false)} />
      ) : showFleet ? (
        <GpsFleetScreen
          onBack={() => setShowFleet(false)}
          onOpenTracking={(bookingId, vehicleName) => {
            setShowFleet(false);
            setPushBooking(null);
            setTrackingEntry({ bookingId, vehicleName, requestId: `fleet-${bookingId}-${Date.now()}` });
            setActiveTab("bookings");
          }}
        />
      ) : profileUserId != null ? (
        <PublicUserProfileScreen
          userId={profileUserId}
          onBack={() => setProfileUserId(null)}
          onOpenProfile={openUserProfile}
          onViewVehicle={(vehicleId) => {
            setProfileUserId(null);
            setVehicleEntry((entry) => ({ key: entry.key + 1, route: { name: "detail", vehicleId } }));
            setActiveTab("vehicles");
          }}
          onOpenBooking={(bookingId) => {
            setProfileUserId(null);
            setPushBooking({ bookingId, requestId: `profile-${bookingId}-${Date.now()}` });
            setActiveTab("bookings");
          }}
        />
      ) : showProfile ? (
        <UserProfileScreen onBack={() => setShowProfile(false)} user={user} />
      ) : showReviews ? (
        <AccountReviewsScreen onBack={() => setShowReviews(false)} onOpenBooking={(bookingId, bookingRole) => {
          setShowReviews(false);
          if (bookingRole !== "Owner") return;
          setPushBooking({ bookingId, requestId: `review-${bookingId}-${Date.now()}` });
          setActiveTab("bookings");
        }} />
      ) : showWallet ? (
        <View style={[styles.screen, styles.overlayPad]}>
          <WalletScreen onBack={() => setShowWallet(false)} />
        </View>
      ) : (
        <>
          <View style={styles.screen}>
            {activeTab === "overview" ? (
              <OwnerOverviewScreen
                user={user}
                onAvatarPress={() => setShowProfile(true)}
                onOpenWallet={() => setShowWallet(true)}
                onOpenAnalytics={() => setShowAnalytics(true)}
                onOpenCalendar={() => setShowCalendar(true)}
                onOpenFleet={() => setShowFleet(true)}
                onOpenBookings={() => { setPushBooking(null); setTrackingEntry(null); setActiveTab("bookings"); }}
                onOpenBooking={bookingId => { setTrackingEntry(null); setPushBooking({ bookingId, requestId: `overview-${bookingId}-${Date.now()}` }); setActiveTab("bookings"); }}
                onOpenVehicles={add => { setVehicleEntry(entry => ({ key: entry.key + 1, route: { name: add ? "add" : "list" } })); setActiveTab("vehicles"); }}
                onOpenVehicle={vehicleId => { setVehicleEntry(entry => ({ key: entry.key + 1, route: { name: "detail", vehicleId } })); setActiveTab("vehicles"); }}
              />
            ) : activeTab === "bookings" ? (
              <OwnerBookingsNavigator
                key={pushBooking?.requestId ?? trackingEntry?.requestId ?? "bookings"}
                pendingBookingId={pushBooking?.bookingId}
                pendingTracking={trackingEntry ?? undefined}
                onRouteChange={setBookingRoute}
                onOpenDisputes={openDisputes}
                onOpenUserProfile={openUserProfile}
              />
            ) : activeTab === "vehicles" ? (
              <OwnerVehiclesScreen key={vehicleEntry.key} initialRoute={vehicleEntry.route} />
            ) : activeTab === "messages" ? (
              <ChatNavigator key={chatEntry.requestId} owner initialRoomId={chatEntry.roomId} onConsumedInitialRoom={() => setChatEntry(value => ({ ...value, roomId: undefined }))} onRouteChange={setChatRoute} onOpenUserProfile={openUserProfile} />
            ) : (
              <AccountTabScreen
                onProfilePress={() => setShowProfile(true)}
                onReviewsPress={() => setShowReviews(true)}
                onWalletPress={() => setShowWallet(true)}
                onAnalyticsPress={() => setShowAnalytics(true)}
                onCalendarPress={() => setShowCalendar(true)}
                user={user}
                initialDisputes={pendingDispute}
                onConsumedDisputes={consumeDisputes}
                onDisputesVisibilityChange={setDisputesVisible}
                onExitDisputes={disputeOrigin ? exitDisputesToOrigin : undefined}
                onOpenBooking={(bookingId) => {
                  setTrackingEntry(null);
                  setPushBooking({ bookingId, requestId: `dispute-${bookingId}-${Date.now()}` });
                  setActiveTab("bookings");
                }}
              />
            )}
          </View>
          {(activeTab !== "messages" || chatRoute === "ChatList") && (activeTab !== "bookings" || bookingRoute === "OwnerBookingList") && !disputesVisible ? <MobileBottomBar activeKey={activeTab} items={ownerTabs.map((item) => item.key === "messages" ? { ...item, badge: unread } : item)} onChange={tab => {
            if (tab === "vehicles" && activeTab !== "vehicles") setVehicleEntry(entry => ({ key: entry.key + 1, route: { name: "list" } }));
            if (tab === "bookings" && activeTab !== "bookings") { setPushBooking(null); setTrackingEntry(null); }
            setActiveTab(tab);
          }} /> : null}
          {/* ChatbotAI (không booking) cho chủ xe */}
          {!(activeTab === "bookings" && (bookingRoute === "OwnerBookingHandover" || bookingRoute === "ContractDetail")) && <AssistantFab />}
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
