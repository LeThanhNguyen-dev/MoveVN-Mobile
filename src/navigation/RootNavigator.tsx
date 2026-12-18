import { useCallback, useEffect, useMemo, useState } from "react";
import { DarkTheme, DefaultTheme, NavigationContainer, type Theme as NavTheme } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { RefreshCw, WifiOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import AppText from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import AuthNavigator from "./AuthNavigator";
import CustomerNavigator from "./CustomerNavigator";
import OwnerNavigator from "./OwnerNavigator";
import RoleNotSupportedScreen from "@/features/app/screens/RoleNotSupportedScreen";
import ReviewCenter from "@/features/review/components/ReviewCenter";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { restoreSession } from "@/features/auth/services/authSession";
import { usePresenceConnection } from "@/features/presence/usePresenceConnection";
import { useNotificationConnection } from "@/features/notifications/useNotificationConnection";
import { useChatConnection } from "@/features/chat/useChatConnection";
import { useFavoriteSession } from "@/features/favorites/useFavoriteSession";
import ToastHost from "@/features/notifications/components/ToastHost";
import AppDialogHost from "@/components/appDialog/AppDialogHost";
import NotificationCenter from "@/features/notifications/components/NotificationCenter";
import { usePushNotifications } from "@/features/notifications/usePushNotifications";
import { usePushNavigation } from "@/features/notifications/pushNavigation";
import SupportTicketCenter from "@/features/supportTickets/SupportTicketCenter";
import AvailabilityAlertCenter from "@/features/availabilityAlerts/AvailabilityAlertCenter";
import ViolationCenter from "@/features/violations/ViolationCenter";
import DisputeCenter from "@/features/disputes/DisputeCenter";
import type { UserRole } from "@/features/auth/types";
import type { Theme } from "@/theme/tokens";
import { initializeLanguage, useLanguageStore } from "@/theme/useLanguageStore";
import { initializeTheme } from "@/theme/useThemeStore";
import { useTheme } from "@/theme/useTheme";
import type { ExploreStackParamList } from "./types";
import { useBookingTour } from "@/features/onboarding/bookingTour";

function getLandingRole(roles: UserRole[]): UserRole | null {
  return ["Admin", "Staff", "Owner", "Customer"].find((role) => roles.includes(role as UserRole)) as UserRole | null;
}

function getActiveLandingRole(roles: UserRole[], activeRole: UserRole | null): UserRole | null {
  return activeRole && roles.includes(activeRole) ? activeRole : getLandingRole(roles);
}

export default function RootNavigator() {
  usePresenceConnection();
  useNotificationConnection();
  usePushNotifications();
  useChatConnection();
  useFavoriteSession();
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const hydrated = useAuthStore((state) => state.isHydrated);
  const pendingPush = usePushNavigation(state => state.pending);
  useEffect(() => {
    if (pendingPush && user?.userId === pendingPush.userId && user.roles.includes(pendingPush.roleTarget) && activeRole !== pendingPush.roleTarget) {
      void useAuthStore.getState().setActiveRole(pendingPush.roleTarget);
    }
  }, [pendingPush, user, activeRole]);
  const [startupFailed, setStartupFailed] = useState(false);
  const [guestBooking, setGuestBooking] = useState<ExploreStackParamList["CreateBooking"] | null>(null);
  useEffect(() => {
    if (!token || !user) {
      useBookingTour.setState({ userId: null, step: null });
      return;
    }
    if (!guestBooking) return;
    // Tiếp tục đặt xe với vai trò khách thuê, kể cả tài khoản có cả hai vai trò.
    let active = true;
    const ready = user.roles.includes("Customer") && activeRole !== "Customer"
      ? useAuthStore.getState().setActiveRole("Customer") : Promise.resolve();
    void ready.catch(() => undefined).then(() => { if (active) setGuestBooking(null); });
    return () => { active = false; };
  }, [token, user?.userId, activeRole, guestBooking]);
  const { t } = useTranslation("app");
  const languageHydrated = useLanguageStore((state) => state.isHydrated);
  const { mode, theme } = useTheme();

  const navTheme: NavTheme = useMemo(() => {
    const base = mode === "dark" ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.brand,
        background: theme.background,
        card: theme.surface,
        text: theme.text,
        border: theme.border,
      },
    };
  }, [mode, theme]);

  const retryStartup = useCallback(() => {
    setStartupFailed(false);
    void restoreSession().catch(() => setStartupFailed(true));
  }, []);

  useEffect(() => {
    void initializeTheme();
    void initializeLanguage();
    retryStartup();
  }, [retryStartup]);

  if (startupFailed) return <Startup label={t("startup.sessionError")} onRetry={retryStartup} />;
  if (!hydrated || !languageHydrated) return <Startup label={t("startup.opening")} />;

  const role = user ? guestBooking && user.roles.includes("Customer") ? "Customer" : getActiveLandingRole(user.roles, activeRole) : null;
  return <NavigationContainer theme={navTheme}>
    <StatusBar style={mode === "dark" ? "light" : "dark"} />
    {!token || !user ? <AuthNavigator onBookingRequested={setGuestBooking} />
      : role === "Customer" ? <CustomerNavigator key={`customer-${user.userId}`} user={user} initialQuickBook={guestBooking ? {
        vehicleId: guestBooking.vehicleId,
        startAt: guestBooking.startDate,
        endAt: guestBooking.endDate,
      } : null} />
        : role === "Owner" ? <OwnerNavigator key={`owner-${user.userId}`} user={user} />
          : <RoleNotSupportedScreen role={role ?? "Staff"} />}
    {token && user ? <NotificationCenter key={user.userId} userId={user.userId} /> : null}
    {token && user ? <ReviewCenter key={`reviews-${user.userId}`} userId={user.userId} /> : null}
    {token && user ? <SupportTicketCenter key={`support-${user.userId}`} userId={user.userId} /> : null}
    {token && user ? <AvailabilityAlertCenter key={`availability-${user.userId}`} userId={user.userId} /> : null}
    {token && user ? <ViolationCenter key={`violations-${user.userId}`} userId={user.userId} /> : null}
    {token && user ? <DisputeCenter key={`disputes-${user.userId}`} userId={user.userId} /> : null}
    <ToastHost />
    <AppDialogHost />
  </NavigationContainer>;
}

function Startup({ label, onRetry }: { label: string; onRetry?: () => void }) {
  const { theme } = useTheme();
  const { t } = useTranslation("app");
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        {onRetry ? (
          <View style={styles.offlineCard}>
            <View style={styles.iconBadge}>
              <WifiOff color={theme.brand} size={28} />
            </View>
            <AppText display style={styles.offlineTitle}>{t("startup.offlineTitle")}</AppText>
            <AppText accessibilityRole="alert" style={styles.label}>{label}</AppText>
            <Pressable
              accessibilityRole="button"
              onPress={onRetry}
              style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
            >
              <RefreshCw color={theme.onBrand} size={16} />
              <AppText style={styles.retryLabel}>{t("startup.retry")}</AppText>
            </Pressable>
          </View>
        ) : (
          <>
            <ActivityIndicator color={theme.brand} size="large" />
            <AppText style={styles.label}>{label}</AppText>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.background },
  content: { flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 28, gap: 16 },
  offlineCard: {
    width: "100%",
    maxWidth: 340,
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 28,
    borderRadius: 20,
    backgroundColor: theme.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.border,
    gap: 12,
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: theme.brandSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.brandBorder,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  offlineTitle: { color: theme.text, fontSize: 18, fontWeight: "700", textAlign: "center" },
  label: { color: theme.muted, fontSize: 14, lineHeight: 21, fontWeight: "500", textAlign: "center" },
  retry: {
    marginTop: 8,
    minHeight: 44,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: theme.brand,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  retryPressed: { opacity: 0.8 },
  retryLabel: { color: theme.onBrand, fontSize: 15, fontWeight: "700" },
});
