import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AccessibilityInfo, Animated, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, ChevronRight, X } from "lucide-react-native";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import type { Theme } from "@/theme/tokens";
import { amountText } from "./financials";
import type { AnalyticsPage } from "./types";

export const analyticsStyles = (theme: Theme) => StyleSheet.create({
  panel: { padding: 16, borderRadius: 20, backgroundColor: theme.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, gap: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  flex: { flex: 1, minWidth: 0 }, stack: { gap: 12 },
  title: { fontSize: 15, lineHeight: 22, fontWeight: "800", color: theme.text },
  body: { fontSize: 13, lineHeight: 21, color: theme.text },
  hint: { fontSize: 12, lineHeight: 19, color: theme.muted },
  eyebrow: { fontSize: 10, lineHeight: 16, color: theme.muted },
  value: { fontSize: 22, lineHeight: 30, fontWeight: "700", color: theme.text, fontVariant: ["tabular-nums"] },
  link: { fontSize: 12, lineHeight: 19, fontWeight: "700", color: theme.brand },
  button: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 13, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.4 },
  chips: { flexDirection: "row", gap: 7, paddingVertical: 2 },
  chip: { minHeight: 40, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: theme.surfaceAlt, justifyContent: "center" },
  periodChip: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, justifyContent: "center" },
  chipText: { fontSize: 12, color: theme.muted, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: { flexBasis: "46%", flexGrow: 1, minWidth: 110, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, borderRadius: 16, padding: 14, gap: 6, backgroundColor: theme.surface },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 12 },
  amountRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 12, rowGap: 3, paddingVertical: 8 },
  amount: { color: theme.text, fontSize: 13, lineHeight: 21, fontWeight: "600", fontVariant: ["tabular-nums"] },
  empty: { paddingVertical: 24, alignItems: "center", gap: 10 },
  notice: { backgroundColor: theme.brandSoft, borderRadius: 12, padding: 12, gap: 6 },
  error: { color: theme.danger, fontSize: 12, lineHeight: 20 },
  input: { minHeight: 46, borderWidth: 1, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 12, color: theme.text, backgroundColor: theme.input, fontSize: 13 },
  filterControl: { flexDirection: "row", alignItems: "center", gap: 9, minHeight: 56, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: theme.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
  controlText: { fontSize: 12, lineHeight: 20, fontWeight: "700", color: theme.text },
  segment: { flexDirection: "row", gap: 3, backgroundColor: theme.surfaceAlt, padding: 4, borderRadius: 12 },
  segmentItem: { flex: 1, minHeight: 34, alignItems: "center", justifyContent: "center", borderRadius: 9, paddingHorizontal: 6, paddingVertical: 6 },
  segmentActive: { backgroundColor: theme.surface, shadowColor: theme.shadow, shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  iconTile: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: theme.brandSoft },
  listRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
});

export function useAnalyticsStyles() {
  const { theme } = useTheme();
  return { theme, styles: useMemo(() => analyticsStyles(theme), [theme]) };
}

export function Panel({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children?: ReactNode }) {
  const { styles } = useAnalyticsStyles();
  return <View style={styles.panel}><View style={styles.between}><AppText display style={[styles.title, styles.flex]}>{title}</AppText>{action}</View>
    {hint ? <AppText style={styles.hint}>{hint}</AppText> : null}{children}</View>;
}

export function AmountRows({ rows }: { rows: { label: string; amount: number | null | undefined }[] }) {
  const { styles } = useAnalyticsStyles();
  return <View>{rows.map(row => <View key={row.label} style={styles.amountRow}>
    <AppText style={[styles.hint, { flexShrink: 1 }]}>{row.label}</AppText><AppText style={styles.amount}>{amountText(row.amount)}</AppText>
  </View>)}</View>;
}

export function Action({ label, onPress, disabled = false, primary = false }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  const { theme, styles } = useAnalyticsStyles();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, primary && { backgroundColor: theme.brand }, disabled && styles.disabled, pressed && styles.pressed]}>
    <AppText style={[styles.link, primary && { color: theme.onBrand }]}>{label}</AppText></Pressable>;
}

export function ContentTransition({ contentKey, children }: { contentKey: string; children: ReactNode }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const previous = useRef(contentKey); const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (reduceMotion) { previous.current = contentKey; opacity.setValue(1); return; }
    if (previous.current === contentKey) return;
    previous.current = contentKey;
    opacity.setValue(0.6);
    const animation = Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true });
    animation.start(); return () => animation.stop();
  }, [contentKey, opacity, reduceMotion]);
  return <Animated.View style={{ opacity, gap: 16 }}>{children}</Animated.View>;
}

export function Pagination({ page, onPage, label }: { page: Pick<AnalyticsPage<unknown>, "page" | "totalPages">; onPage: (page: number) => void; label: string }) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  return <View style={styles.between}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.pagination.prevAria", { label })} accessibilityState={{ disabled: page.page <= 1 }} disabled={page.page <= 1} onPress={() => onPage(page.page - 1)} style={({ pressed }) => [styles.button, { width: 46, paddingHorizontal: 0 }, page.page <= 1 && styles.disabled, pressed && styles.pressed]}><ChevronLeft size={19} color={theme.brand} /></Pressable>
    <AppText style={[styles.hint, styles.flex, { textAlign: "center" }]}>{t("mobile:ownerAnalytics.pagination.page", { page: page.page, total: Math.max(1, page.totalPages) })}</AppText>
    <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.pagination.nextAria", { label })} accessibilityState={{ disabled: page.page >= page.totalPages }} disabled={page.page >= page.totalPages} onPress={() => onPage(page.page + 1)} style={({ pressed }) => [styles.button, { width: 46, paddingHorizontal: 0 }, page.page >= page.totalPages && styles.disabled, pressed && styles.pressed]}><ChevronRight size={19} color={theme.brand} /></Pressable>
  </View>;
}

export function Sheet({ title, onClose, children, footer, animationType = "slide" }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; animationType?: "none" | "slide" | "fade" }) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles(); const insets = useSafeAreaInsets();
  return <Modal visible transparent animationType={animationType} onRequestClose={onClose}>
    <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: theme.overlay, paddingTop: insets.top + 20 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common:closeAction")} onPress={onClose} style={StyleSheet.absoluteFill} />
      <View accessibilityViewIsModal style={{ maxHeight: "95%", backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Math.max(insets.bottom, 16) }}>
        <View style={{ alignSelf: "center", width: 36, height: 4, borderRadius: 2, backgroundColor: theme.border, marginTop: 10 }} />
        <View style={[styles.between, { paddingHorizontal: 18, paddingVertical: 10 }]}><AppText display style={[styles.title, styles.flex]}>{title}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={t("common:closeAction")} onPress={onClose} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><X size={21} color={theme.muted} /></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 14, gap: 12 }}>{children}</ScrollView>
        {footer ? <View style={{ paddingHorizontal: 18, paddingTop: 10 }}>{footer}</View> : null}
      </View>
    </View>
  </Modal>;
}
