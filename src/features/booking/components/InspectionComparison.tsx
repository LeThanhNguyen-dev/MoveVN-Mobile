import { Check, ChevronDown, ChevronLeft, ChevronRight, ImageOff, Maximize2, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { detailFont as font } from "@/features/vehicles/components/detail/detailTheme";
import { useTheme } from "@/theme/useTheme";
import { inspectionComparison, type ComparisonPhoto } from "../inspectionComparison";
import { inspectionImageUrl } from "../inspectionImageUrl";
import { BookingButton } from "./BookingControls";
import InspectionPhoto from "./InspectionPhoto";

type Side = "before" | "after";

function PhotoNavigation({ index, total, side, onChange }: { index: number; total: number; side: string; onChange: (index: number) => void }) {
  const { t } = useTranslation("booking");
  const { theme } = useTheme();
  return <View style={styles.navigation}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("inspection.comparison.previous", { side })}
      disabled={index === 0} accessibilityState={{ disabled: index === 0 }} onPress={() => onChange(index - 1)}
      style={({ pressed }) => [styles.arrow, { borderColor: theme.border }, index === 0 && styles.disabled, pressed && styles.pressed]}>
      <ChevronLeft size={17} color={theme.text} />
    </Pressable>
    <Text accessibilityLiveRegion="polite" style={[styles.position, { color: theme.muted }]}>{index + 1} / {total}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={t("inspection.comparison.next", { side })}
      disabled={index === total - 1} accessibilityState={{ disabled: index === total - 1 }} onPress={() => onChange(index + 1)}
      style={({ pressed }) => [styles.arrow, { borderColor: theme.border }, index === total - 1 && styles.disabled, pressed && styles.pressed]}>
      <ChevronRight size={17} color={theme.text} />
    </Pressable>
  </View>;
}

export default function InspectionComparison({ before, after, embedded = false }: {
  before: ComparisonPhoto[];
  after: ComparisonPhoto[];
  embedded?: boolean;
}) {
  const { t } = useTranslation("booking");
  const { theme } = useTheme();
  const groups = inspectionComparison(before, after);
  const [selected, setSelected] = useState<string>();
  const [choosingAngle, setChoosingAngle] = useState(false);
  const [indices, setIndices] = useState({ before: 0, after: 0 });
  const [preview, setPreview] = useState<Side>();
  const current = groups.find(group => group.category === selected) ?? groups[0];
  if (!current) return null;
  const angle = t(`inspection.comparison.angles.${current.category}`);
  const photoIndex = (side: Side) => Math.max(0, Math.min(indices[side], current[side].length - 1));
  const selectPhoto = (side: Side, index: number) => setIndices(value => ({ ...value, [side]: Math.max(0, Math.min(index, current[side].length - 1)) }));
  const previewPhoto = preview ? current[preview][photoIndex(preview)] : undefined;

  return <View style={styles.section}>
    {!embedded ? <View style={styles.copy}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{t("inspection.comparison.title")}</Text>
      <Text style={[styles.hint, { color: theme.muted }]}>{t("inspection.comparison.hint")}</Text>
    </View> : null}
    <View style={styles.copy}>
      <Text style={[styles.label, { color: theme.muted }]}>{t("inspection.comparison.angle")}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t("inspection.comparison.angle")} accessibilityValue={{ text: angle }}
        accessibilityState={{ expanded: choosingAngle, disabled: groups.length < 2 }} disabled={groups.length < 2} onPress={() => setChoosingAngle(true)}
        style={({ pressed }) => [styles.angleField, { borderColor: theme.border, backgroundColor: theme.surface }, pressed && styles.pressed]}>
        <Text style={[styles.angleValue, { color: theme.text }]}>{angle}</Text>
        {groups.length > 1 ? <ChevronDown size={17} color={theme.muted} /> : null}
      </Pressable>
    </View>
    <View style={styles.columns}>
      {(["before", "after"] as const).map(side => {
        const photos = current[side];
        const photo = photos[photoIndex(side)];
        const sideLabel = t(`inspection.comparison.${side}`);
        return <View key={side} style={styles.column}>
          <View style={styles.copy}>
            <Text style={[styles.label, { color: theme.text }]}>{sideLabel}</Text>
            <Text style={[styles.count, { color: theme.muted }]}>{t("inspection.comparison.count", { count: photos.length })}</Text>
          </View>
          {photo ? <Pressable accessibilityRole="button" accessibilityLabel={`${t("inspection.comparison.zoom")} · ${sideLabel} · ${angle}`}
            onPress={() => setPreview(side)} style={({ pressed }) => [styles.frame, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }, pressed && styles.pressed]}>
            <InspectionPhoto key={photo.imageUrl} uri={photo.imageUrl} label={`${sideLabel} · ${angle}`} aspectRatio={4 / 3} />
            <View pointerEvents="none" style={[styles.zoom, { backgroundColor: theme.surface, borderColor: theme.border }]}><Maximize2 size={13} color={theme.text} /></View>
          </Pressable> : <View style={[styles.frame, styles.empty, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}>
            <ImageOff size={20} color={theme.faint} /><Text style={[styles.emptyText, { color: theme.muted }]}>{t("inspection.comparison.missing")}</Text>
          </View>}
          {photos.length > 1 ? <PhotoNavigation index={photoIndex(side)} total={photos.length} side={sideLabel} onChange={index => selectPhoto(side, index)} /> : null}
        </View>;
      })}
    </View>
    {choosingAngle ? <Modal visible transparent animationType="slide" onRequestClose={() => setChoosingAngle(false)}>
      <View style={[styles.overlay, { backgroundColor: theme.overlay }]}>
        <Pressable accessible={false} style={styles.backdrop} onPress={() => setChoosingAngle(false)} />
        <SafeAreaView edges={["bottom"]} accessibilityViewIsModal style={[styles.sheet, { backgroundColor: theme.surface }]}>
          <View style={styles.sheetHeader}>
            <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{t("inspection.comparison.angle")}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t("inspection.comparison.close")} onPress={() => setChoosingAngle(false)} style={styles.close}><X size={20} color={theme.muted} /></Pressable>
          </View>
          <ScrollView style={styles.options} contentContainerStyle={styles.optionList}>
            {groups.map(group => <Pressable key={group.category} accessibilityRole="radio" accessibilityState={{ checked: current.category === group.category }}
              accessibilityLabel={t(`inspection.comparison.angles.${group.category}`)} onPress={() => {
                setSelected(group.category);
                setIndices({ before: 0, after: 0 });
                setChoosingAngle(false);
              }} style={({ pressed }) => [styles.option, { backgroundColor: current.category === group.category ? theme.brandSoft : theme.surface }, pressed && styles.pressed]}>
              <Text style={[styles.angleValue, { color: current.category === group.category ? theme.brand : theme.text }]}>{t(`inspection.comparison.angles.${group.category}`)}</Text>
              {!group.before.length || !group.after.length ? <Text style={[styles.count, { color: theme.muted }]}>{t(group.before.length ? "inspection.comparison.before" : "inspection.comparison.after")}</Text> : null}
              {current.category === group.category ? <Check size={18} color={theme.brand} /> : null}
            </Pressable>)}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal> : null}
    {preview && previewPhoto ? <Modal visible animationType="fade" onRequestClose={() => setPreview(undefined)}><SafeAreaView style={[styles.viewer, { backgroundColor: theme.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{t(`inspection.comparison.${preview}`)} · {angle}</Text>
      <Image source={{ uri: inspectionImageUrl(previewPhoto.imageUrl) }} accessibilityLabel={`${t(`inspection.comparison.${preview}`)} · ${angle}`} resizeMode="contain" style={styles.fullPhoto} />
      {current[preview].length > 1 ? <PhotoNavigation index={photoIndex(preview)} total={current[preview].length} side={t(`inspection.comparison.${preview}`)} onChange={index => selectPhoto(preview, index)} /> : null}
      <BookingButton title={t("inspection.comparison.close")} onPress={() => setPreview(undefined)} />
    </SafeAreaView></Modal> : null}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 16, minWidth: 0 }, copy: { gap: 4 },
  title: { fontSize: 14, lineHeight: 21, fontFamily: font.semibold },
  hint: { fontSize: 12, lineHeight: 19, fontFamily: font.regular },
  label: { fontSize: 12, lineHeight: 18, fontFamily: font.semibold },
  count: { fontSize: 11, lineHeight: 16, fontFamily: font.regular, fontVariant: ["tabular-nums"] },
  angleField: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 46, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderRadius: 10 },
  angleValue: { flex: 1, fontSize: 12, lineHeight: 19, fontFamily: font.medium },
  columns: { flexDirection: "row", gap: 10, alignItems: "flex-start" }, column: { flex: 1, minWidth: 0, gap: 8 },
  frame: { width: "100%", aspectRatio: 4 / 3, borderRadius: 9, borderWidth: 1, overflow: "hidden" },
  zoom: { position: "absolute", top: 6, right: 6, width: 24, height: 24, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 6 },
  empty: { borderStyle: "dashed", padding: 8, alignItems: "center", justifyContent: "center", gap: 6 },
  emptyText: { fontSize: 11, lineHeight: 16, fontFamily: font.regular, textAlign: "center" },
  navigation: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 },
  arrow: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 8 },
  position: { fontSize: 10, fontFamily: font.medium, fontVariant: ["tabular-nums"] },
  disabled: { opacity: 0.3 }, pressed: { opacity: 0.65 },
  overlay: { flex: 1, justifyContent: "flex-end" }, backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  sheet: { maxHeight: "75%", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8, paddingHorizontal: 16, paddingBottom: 12 },
  sheetHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  close: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  options: { flexGrow: 0 }, optionList: { gap: 4, paddingBottom: 8 },
  option: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 12 },
  viewer: { flex: 1, padding: 16, gap: 12 }, fullPhoto: { flex: 1, width: "100%" },
});
