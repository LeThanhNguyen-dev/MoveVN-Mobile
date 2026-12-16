import { ArrowLeftRight, Heart, UserRound } from "lucide-react-native";
import NotificationBell from "@/features/notifications/components/NotificationBell";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, StyleSheet, View } from "react-native"
import AppText from "@/components/AppText";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import type { AuthUser, UserRole } from "@/features/auth/types";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { openFavoriteVehicles } from "@/features/favorites/favoriteActions";

export default function AppDashboardHeader({ onAvatarPress, user }: { onAvatarPress?: () => void; user: AuthUser | null }) {
  const { t } = useTranslation();
  const activeRole = useAuthStore((state) => state.activeRole);
  const setActiveRole = useAuthStore((state) => state.setActiveRole);
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const switchableRole = activeRole === "Customer" && user?.roles.includes("Owner")
    ? "Owner"
    : activeRole === "Owner" && user?.roles.includes("Customer")
      ? "Customer"
      : null;

  function handleSwitchRole() {
    if (!switchableRole) return;
    void setActiveRole(switchableRole);
  }

  return (
    <View style={styles.header}>
      <View style={styles.identity}>
        <Pressable
          accessibilityLabel={user ? t("mobile:navigation.viewAccountAria") : t("mobile:guest.login")}
          accessibilityRole="button"
          onPress={onAvatarPress}
          style={styles.avatar}
        >
          {user?.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
          ) : (
            <UserRound color={theme.brand} size={24} />
          )}
        </Pressable>
        <View style={styles.nameBlock}>
          <AppText style={styles.greeting}>{t("mobile:navigation.greeting")}</AppText>
          <AppText numberOfLines={1} style={styles.name}>
            {user?.fullName ?? "MoveVN"}
          </AppText>
        </View>
      </View>

      {user ? <View style={styles.actions}>
        {switchableRole ? (
          <>
            <Pressable
              accessibilityLabel={t("mobile:navigation.switchRoleAria", {
                role: t(`mobile:navigation.roles.${switchableRole as UserRole}`),
              })}
              accessibilityRole="button"
              onPress={handleSwitchRole}
              style={styles.iconButton}
            >
              <ArrowLeftRight color={theme.text} size={21} strokeWidth={2.3} />
            </Pressable>
            <View style={styles.divider} />
          </>
        ) : null}
        {activeRole === "Customer" && user.roles.includes("Customer") ? (
          <>
            <Pressable accessibilityLabel={t("users:favorites.title")} accessibilityRole="button" onPress={openFavoriteVehicles} hitSlop={6} style={styles.iconButton}>
              <Heart color={theme.text} size={21} strokeWidth={2.3} />
            </Pressable>
            <View style={styles.divider} />
          </>
        ) : null}
        <NotificationBell />
      </View> : <Pressable accessibilityRole="button" onPress={onAvatarPress} style={styles.guestLogin}>
        <AppText style={styles.guestLoginText}>{t("mobile:guest.login")}</AppText>
      </Pressable>}
    </View>
  );
}

const createStyles = (theme: Theme) => StyleSheet.create({
  guestLogin: { minHeight: 44, paddingHorizontal: 16, borderRadius: 14, backgroundColor: theme.brand, justifyContent: "center" },
  guestLoginText: { color: theme.onBrand, fontSize: 13, fontWeight: "700" },
  header: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  identity: {
    minWidth: 0,
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: theme.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  nameBlock: {
    minWidth: 0,
    flex: 1,
  },
  greeting: {
    color: theme.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  name: {
    color: theme.text,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 2,
  },
  actions: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  iconButton: {
    width: 34,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    width: 1,
    height: 20,
    backgroundColor: theme.border,
  },
});
