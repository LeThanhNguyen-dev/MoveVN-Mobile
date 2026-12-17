import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { CalendarCheck, Gift, LayoutGrid, MessageSquare, UserRound } from "lucide-react-native";
import { BackHandler, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import GuestAccessScreen from "@/features/app/screens/GuestAccessScreen";
import CustomerPromotionsScreen from "@/features/promotions/screens/CustomerPromotionsScreen";
import { useTheme } from "@/theme/useTheme";
import ExploreNavigator from "./ExploreNavigator";
import MobileBottomBar, { type MobileTabItem } from "./MobileBottomBar";
import type { ExploreStackParamList } from "./types";

type GuestTab = "trips" | "deals" | "explore" | "messages" | "account";

export default function GuestNavigator({ onLogin, onRegister, onSupport, onPolicies, onBook }: {
  onLogin: (notice?: string) => void;
  onRegister: () => void;
  onSupport: () => void;
  onPolicies: () => void;
  onBook: (params: ExploreStackParamList["CreateBooking"]) => void;
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<GuestTab>("explore");
  const [exploreRoute, setExploreRoute] = useState("ExploreMain");
  const tabs = useMemo<MobileTabItem<GuestTab>[]>(() => [
    { key: "trips", label: t("mobile:navigation.trips"), icon: CalendarCheck },
    { key: "deals", label: t("mobile:navigation.deals"), icon: Gift },
    { key: "explore", label: t("mobile:navigation.explore"), icon: LayoutGrid, prominent: true },
    { key: "messages", label: t("mobile:navigation.messages"), icon: MessageSquare },
    { key: "account", label: t("mobile:navigation.account"), icon: UserRound },
  ], [t]);

  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (activeTab === "explore") return false;
      setActiveTab("explore");
      return true;
    });
    return () => listener.remove();
  }, [activeTab]));

  return <SafeAreaView edges={["top"]} style={[styles.safe, { backgroundColor: theme.background }]}>
    {/* Giữ nguyên bộ lọc và xe đang xem khi khách chuyển tab hoặc mở đăng nhập. */}
    <View style={[styles.screen, activeTab !== "explore" && styles.hidden]}>
      <ExploreNavigator
        user={null}
        onAvatarPress={() => onLogin()}
        onRouteChange={setExploreRoute}
        onGoDeals={() => setActiveTab("deals")}
        onRequireLogin={onBook}
      />
    </View>
    {activeTab === "deals" ? <CustomerPromotionsScreen onRequireLogin={() => onLogin(t("mobile:guest.promotionLogin"))} /> : null}
    {activeTab === "account" || activeTab === "trips" || activeTab === "messages" ? <GuestAccessScreen
      mode={activeTab}
      onLogin={() => onLogin()}
      onRegister={onRegister}
      onExplore={() => setActiveTab("explore")}
      onSupport={onSupport}
      onPolicies={onPolicies}
    /> : null}
    {activeTab !== "explore" || exploreRoute === "ExploreMain" ? <MobileBottomBar activeKey={activeTab} items={tabs} onChange={setActiveTab} /> : null}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screen: { flex: 1 },
  hidden: { display: "none" },
});
