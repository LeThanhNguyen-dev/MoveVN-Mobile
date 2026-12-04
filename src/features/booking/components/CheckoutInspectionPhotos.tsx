import { Camera, Columns2, ImageOff } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { detailFont as font } from "@/features/vehicles/components/detail/detailTheme";
import { useTheme } from "@/theme/useTheme";
import type { CheckInOutImageResponse } from "../types";
import InspectionComparison from "./InspectionComparison";
import InspectionImageGallery from "./InspectionImageGallery";

export default function CheckoutInspectionPhotos({ before, after }: {
  before: CheckInOutImageResponse[];
  after: CheckInOutImageResponse[];
}) {
  const { t } = useTranslation("booking");
  const { theme } = useTheme();
  const [view, setView] = useState<"gallery" | "comparison">("gallery");
  const canCompare = before.length > 0;
  const modes = [
    { value: "gallery", icon: Camera, label: t("inspection.photos.returnPhotos") },
    { value: "comparison", icon: Columns2, label: t("inspection.photos.compare") },
  ] as const;

  return <View style={styles.section}>
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{t("inspection.checkOutPhotos")}</Text>
        <Text style={[styles.hint, { color: theme.muted }]}>{t("mobile:inspection.report.photosHint")}</Text>
      </View>
      <Text style={[styles.count, { color: theme.muted, backgroundColor: theme.surfaceAlt }]}>{t("inspection.comparison.count", { count: after.length })}</Text>
    </View>
    {canCompare ? <View accessibilityRole="tablist" accessibilityLabel={t("inspection.photos.modes")} style={[styles.tabs, { borderBottomColor: theme.border }]}>
      {modes.map(({ value, icon: Icon, label }) => <Pressable key={value} accessibilityRole="tab" accessibilityLabel={label}
        accessibilityState={{ selected: view === value }} onPress={() => setView(value)}
        style={({ pressed }) => [styles.tab, { borderBottomColor: view === value ? theme.brand : "transparent" }, pressed && styles.pressed]}>
        <Icon size={14} color={view === value ? theme.brand : theme.muted} />
        <Text style={[styles.tabLabel, { color: view === value ? theme.brand : theme.muted }]}>{label}</Text>
      </Pressable>)}
    </View> : null}
    {canCompare && view === "comparison" ? <InspectionComparison before={before} after={after} embedded />
      : after.length ? <InspectionImageGallery images={after} />
        : <View style={[styles.empty, { backgroundColor: theme.surfaceAlt }]}><ImageOff size={20} color={theme.muted} /><Text style={[styles.hint, { color: theme.muted }]}>{t("mobile:inspection.report.noPhotos")}</Text></View>}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 16, minWidth: 0 },
  heading: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  headingCopy: { flex: 1, gap: 4 },
  title: { fontSize: 13, lineHeight: 20, fontFamily: font.semibold },
  hint: { fontSize: 11, lineHeight: 17, fontFamily: font.regular, flexShrink: 1 },
  count: { fontSize: 11, fontFamily: font.medium, fontVariant: ["tabular-nums"], paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, overflow: "hidden" },
  tabs: { flexDirection: "row", borderBottomWidth: 1, gap: 8 },
  tab: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderBottomWidth: 2 },
  tabLabel: { fontSize: 11, lineHeight: 17, fontFamily: font.medium, flexShrink: 1, textAlign: "center" },
  empty: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, borderRadius: 10 },
  pressed: { opacity: 0.65 },
});
