import { useMemo } from "react";
import { CalendarCheck, ChevronRight, CircleHelp, FileText, MessageSquare, Search, UserRound } from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { useTranslation } from "react-i18next";
import AppText from "@/components/AppText";
import LanguageToggle from "@/components/LanguageToggle";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { useThemeStore } from "@/theme/useThemeStore";

export default function GuestAccessScreen({ mode, onLogin, onRegister, onExplore, onSupport, onPolicies }: {
  mode: "account" | "trips" | "messages";
  onLogin: () => void;
  onRegister: () => void;
  onExplore: () => void;
  onSupport: () => void;
  onPolicies: () => void;
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const setMode = useThemeStore(state => state.setMode);
  const Icon = mode === "trips" ? CalendarCheck : mode === "messages" ? MessageSquare : UserRound;

  return <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
    <View style={styles.topBar}>
      <AppText display style={styles.pageTitle}>{t(`mobile:navigation.${mode}`)}</AppText>
      <LanguageToggle />
    </View>
    <View style={styles.hero}>
      <View style={styles.heroIcon}><Icon color={theme.brand} size={36} strokeWidth={1.7} /></View>
      <AppText display style={styles.title}>{t(`mobile:guest.${mode}.title`)}</AppText>
      <AppText style={styles.description}>{t(`mobile:guest.${mode}.description`)}</AppText>
      <Pressable accessibilityRole="button" onPress={onLogin} style={styles.primaryButton}>
        <AppText style={styles.primaryText}>{t("mobile:guest.login")}</AppText>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onRegister} style={styles.secondaryButton}>
        <AppText style={styles.secondaryText}>{t("mobile:guest.register")}</AppText>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onExplore} style={styles.exploreButton}>
        <Search color={theme.brand} size={17} /><AppText style={styles.secondaryText}>{t("mobile:guest.continueBrowsing")}</AppText>
      </Pressable>
    </View>
    {mode === "account" ? <>
      <View style={styles.benefits}>
        <AppText display style={styles.sectionTitle}>{t("mobile:guest.benefitsTitle")}</AppText>
        {[
          { icon: Search, key: "browse" },
          { icon: CalendarCheck, key: "book" },
          { icon: MessageSquare, key: "manage" },
        ].map(item => <View key={item.key} style={styles.benefitRow}>
          <item.icon color={theme.brand} size={20} />
          <AppText style={styles.benefitText}>{t(`mobile:guest.benefits.${item.key}`)}</AppText>
        </View>)}
      </View>
      <View style={styles.links}>
        <Pressable accessibilityRole="button" onPress={onSupport} style={styles.linkRow}>
          <CircleHelp color={theme.brand} size={21} /><AppText style={styles.linkText}>{t("mobile:guest.support")}</AppText><ChevronRight color={theme.faint} size={18} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onPolicies} style={styles.linkRow}>
          <FileText color={theme.brand} size={21} /><AppText style={styles.linkText}>{t("mobile:guest.policies")}</AppText><ChevronRight color={theme.faint} size={18} />
        </Pressable>
        <View style={styles.linkRow}>
          <AppText style={styles.linkText}>{t("mobile:guest.darkMode")}</AppText>
          <Switch accessibilityLabel={t("mobile:guest.darkMode")} value={theme.mode === "dark"} onValueChange={value => { void setMode(value ? "dark" : "light"); }} trackColor={{ true: theme.brand }} />
        </View>
      </View>
    </> : null}
  </ScrollView>;
}

const createStyles = (theme: Theme) => StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 20, paddingBottom: 24, gap: 20 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  pageTitle: { color: theme.text, fontSize: 23, fontWeight: "800" },
  hero: { padding: 24, borderRadius: 24, backgroundColor: theme.surface, alignItems: "center", gap: 12, borderWidth: 1, borderColor: theme.border },
  heroIcon: { width: 76, height: 76, borderRadius: 26, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  title: { color: theme.text, fontSize: 21, lineHeight: 29, fontWeight: "800", textAlign: "center" },
  description: { color: theme.muted, fontSize: 14, lineHeight: 22, textAlign: "center", marginBottom: 8 },
  primaryButton: { alignSelf: "stretch", minHeight: 48, borderRadius: 14, backgroundColor: theme.brand, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  primaryText: { color: theme.onBrand, fontSize: 15, fontWeight: "700" },
  secondaryButton: { alignSelf: "stretch", minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: theme.brandBorder, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  secondaryText: { color: theme.brand, fontSize: 14, fontWeight: "700" },
  exploreButton: { flexDirection: "row", gap: 8, minHeight: 44, alignItems: "center", justifyContent: "center" },
  benefits: { gap: 16, paddingHorizontal: 4 },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: "700" },
  benefitRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  benefitText: { flex: 1, color: theme.muted, fontSize: 13, lineHeight: 20 },
  links: { backgroundColor: theme.surface, borderRadius: 18, paddingHorizontal: 16, borderWidth: 1, borderColor: theme.border },
  linkRow: { flexDirection: "row", alignItems: "center", minHeight: 56, gap: 12 },
  linkText: { flex: 1, color: theme.text, fontSize: 14, lineHeight: 21, fontWeight: "600" },
});
