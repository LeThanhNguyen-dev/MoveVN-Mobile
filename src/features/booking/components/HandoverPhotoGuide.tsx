import { useState } from "react";
import { Camera, Check, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/useTheme";
import { PhotoViewer } from "@/components/PhotoPreview";
import { inspectionAngles, missingInspectionAngles, MAX_INSPECTION_PHOTOS, type PhotoCategory } from "../inspectionGuide";
import type { CapturedInspectionPhoto } from "../inspectionPhoto";
import type { CheckInOutImageResponse } from "../types";
import InspectionAngleIllustration from "./InspectionAngleIllustration";
import { HandoverButton } from "./HandoverUI";
import { handoverFont as f, handoverPalette, handoverStyles as s } from "./handoverTheme";

export default function HandoverPhotoGuide({ vehicleType, photos, references = [], disabled, onCapture, onRemove }: {
  vehicleType?: string | null; photos: CapturedInspectionPhoto[]; references?: CheckInOutImageResponse[];
  disabled: boolean; onCapture: (category: PhotoCategory, replaceId?: string) => void; onRemove: (photo: CapturedInspectionPhoto) => void;
}) {
  const { t } = useTranslation(); const { theme } = useTheme(); const p = handoverPalette(theme);
  const [group, setGroup] = useState<"outside" | "inside">("outside");
  const [selected, setSelected] = useState<PhotoCategory | null>(null);
  const [viewing, setViewing] = useState<{ uri: string; label: string } | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]); const [help, setHelp] = useState(false);
  const angles = inspectionAngles(vehicleType); const recorded = angles.length - missingInspectionAngles(vehicleType, photos).length;
  const photo = photos.find(item => item.photoCategory === selected); const reference = references.find(item => item.photoCategory === selected);
  return <View style={{ gap: 16 }}>
    <View style={styles.row}><Text accessibilityLiveRegion="polite" style={[s.hint, { color: p.muted }]}><Text style={{ color: p.brand }}>{recorded}/{angles.length}</Text> {t("mobile:inspection.design.recorded")}</Text><Pressable accessibilityRole="button" onPress={() => setHelp(value => !value)}><Text style={[s.hint, { color: p.brand }]}>{t("mobile:inspection.design.photoHelp")}</Text></Pressable></View>
    {help ? <Text style={[s.hint, { color: p.muted }]}>{t("bookingGuide:intro")}</Text> : null}
    <View style={[styles.track, { backgroundColor: p.border }]}><View style={{ width: `${recorded / angles.length * 100}%`, backgroundColor: p.brand, height: 4 }} /></View>
    <View style={[styles.tabs, { backgroundColor: p.surfaceAlt }]}>{(["outside", "inside"] as const).map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === group }} onPress={() => setGroup(value)} style={[styles.tab, group === value && { backgroundColor: p.surface }]}><Text style={[styles.tabText, { color: group === value ? p.text : p.muted }]}>{t(value === "outside" ? "mobile:inspection.design.outside" : vehicleType === "Car" ? "mobile:inspection.design.insideCar" : "mobile:inspection.design.insideBike")}</Text></Pressable>)}</View>
    <View style={styles.grid}>{angles.filter(category => group === "inside" ? ["Dashboard", "Interior"].includes(category) : !["Dashboard", "Interior"].includes(category)).map(category => {
      const image = photos.find(item => item.photoCategory === category); const original = references.some(item => item.photoCategory === category);
      return <Pressable key={category} accessibilityRole="button" accessibilityLabel={t(image ? "mobile:inspection.design.editAngle" : "mobile:inspection.design.addAngle", { angle: t(`bookingGuide:labels.${category}`) })} onPress={() => setSelected(category)} style={[styles.tile, { borderColor: image ? p.brandBorder : p.border, backgroundColor: p.surface }]}>
        <View style={[styles.art, { backgroundColor: image ? p.brandSoft : p.surfaceAlt }]}>{image ? <Image source={{ uri: image.uri }} resizeMode="contain" accessibilityLabel={t(`bookingGuide:labels.${category}`)} style={styles.image} /> : <InspectionAngleIllustration category={category} vehicleType={vehicleType} />}{image ? <View style={styles.check}><Check size={12} color={p.success} /></View> : null}{original ? <Text style={[styles.reference, { color: p.muted, backgroundColor: p.surface }]}>{t("mobile:inspection.design.hasReference")}</Text> : null}</View>
        <View style={[styles.label, { borderTopColor: p.border }]}><Text style={[styles.labelText, { color: image ? p.brand : p.text }]}>{t(`bookingGuide:labels.${category}`)}{skipped.includes(category) && !image ? ` · ${t("bookingGuide:skipped")}` : ""}</Text>{image ? <Check size={12} color={p.success} /> : <Camera size={13} color={p.faint} />}</View>
      </Pressable>;
    })}</View>
    {selected ? <Modal visible transparent animationType="fade" onRequestClose={() => setSelected(null)}>
      <View style={[styles.overlay, { backgroundColor: p.overlay }]}><View style={[styles.dialog, { backgroundColor: p.surface }]}>
        <View style={[styles.dialogHead, { borderBottomColor: p.border }]}><Text style={[s.title, { color: p.text, flex: 1 }]}>{t(`bookingGuide:labels.${selected}`)}</Text><Pressable accessibilityRole="button" accessibilityLabel={t("bookingGuide:close")} onPress={() => setSelected(null)} style={styles.close}><X size={20} color={p.muted} /></Pressable></View>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={s.body}><Text style={[s.text, { color: p.muted }]}>{t(`bookingGuide:hints.${selected}`)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t("bookingGuide:view", { index: 1 })} disabled={!photo} onPress={() => { if (photo) setViewing({ uri: photo.uri, label: t(`bookingGuide:labels.${selected}`) }); }} style={styles.stage}>{photo ? <Image source={{ uri: photo.uri }} resizeMode="contain" style={styles.image} /> : <InspectionAngleIllustration category={selected} vehicleType={vehicleType} />}</Pressable>
          <HandoverButton title={photo ? t("bookingGuide:replace") : t("bookingGuide:capture")} disabled={disabled || (!photo && photos.length >= MAX_INSPECTION_PHOTOS)} onPress={() => { onCapture(selected, photo?.id); setSelected(null); }} />
          {reference ? <HandoverButton secondary title={t("bookingGuide:reference")} onPress={() => setViewing({ uri: reference.imageUrl, label: t("mobile:inspection.design.referenceTitle", { angle: t(`bookingGuide:labels.${selected}`) }) })} /> : null}
          {photo ? <HandoverButton secondary title={t("bookingGuide:remove", { index: 1 })} disabled={disabled} onPress={() => { onRemove(photo); setSelected(null); }} /> : <HandoverButton secondary title={t("bookingGuide:skip")} disabled={disabled} onPress={() => { setSkipped(values => values.includes(selected) ? values.filter(item => item !== selected) : [...values, selected]); setSelected(null); }} />}
        </ScrollView>
      </View></View>
    </Modal> : null}
    {viewing ? <PhotoViewer uri={viewing.uri} label={viewing.label} onClose={() => setViewing(null)} /> : null}
  </View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }, track: { height: 4, borderRadius: 3, overflow: "hidden", marginTop: -8 },
  tabs: { flexDirection: "row", padding: 4, gap: 3, borderRadius: 9 }, tab: { flex: 1, minHeight: 46, padding: 7, alignItems: "center", justifyContent: "center", borderRadius: 7 }, tabText: { fontFamily: f.medium, fontSize: 11, lineHeight: 17, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }, tile: { width: "48.5%", borderWidth: 1, borderStyle: "dashed", borderRadius: 10, overflow: "hidden" }, art: { height: 96, alignItems: "center", justifyContent: "center" }, image: { width: "100%", height: "100%" }, check: { position: "absolute", right: 7, top: 7, width: 18, height: 18, borderRadius: 10, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" }, reference: { position: "absolute", top: 5, left: 5, fontSize: 8, padding: 3, borderRadius: 4 }, label: { minHeight: 37, flexDirection: "row", alignItems: "center", paddingHorizontal: 9, paddingVertical: 8, borderTopWidth: 1, gap: 4 }, labelText: { flex: 1, fontFamily: f.medium, fontSize: 11, lineHeight: 17 },
  overlay: { flex: 1, justifyContent: "center", padding: 18 }, dialog: { maxHeight: "92%", borderRadius: 17, overflow: "hidden" }, dialogHead: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingVertical: 10, borderBottomWidth: 1 }, close: { width: 40, height: 40, alignItems: "center", justifyContent: "center" }, stage: { height: 190, borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: "#232534" },
});
