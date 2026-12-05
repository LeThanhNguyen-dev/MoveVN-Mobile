import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "@/theme/useTheme";
import type { CheckInOutImageResponse } from "../types";
import { groupInspectionPhotos, inspectionPhotoCategory } from "../inspectionPhotoGroups";
import { inspectionImageUrl } from "../inspectionImageUrl";
import InspectionPhoto from "./InspectionPhoto";
import { BookingButton } from "./BookingControls";

export default function InspectionImageGallery({ images }: { images: CheckInOutImageResponse[] }) {
  const { t } = useTranslation("booking");
  const { theme } = useTheme();
  const groups = groupInspectionPhotos(images);
  const ordered = groups.flatMap(group => group.photos);
  const [selected, setSelected] = useState<number | null>(null);
  const photo = selected == null ? undefined : ordered[selected];
  const angle = (image: CheckInOutImageResponse) => t(`inspection.comparison.angles.${inspectionPhotoCategory(image.photoCategory)}`);
  if (!images.length) return null;
  return <View style={styles.section} accessibilityLabel={t("inspection.gallery.aria")}>
    {groups.map(group => <View key={group.key} style={styles.section}>
      <View style={styles.heading}><Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{t(`inspection.gallery.groups.${group.key}`)}</Text>
        <Text style={{ color: theme.muted, fontSize: 12 }}>{t("inspection.comparison.count", { count: group.photos.length })}</Text></View>
      <View style={styles.grid}>{Array.from({ length: Math.ceil(group.photos.length / 2) }, (_, row) => <View key={row} style={styles.row}>{group.photos.slice(row * 2, row * 2 + 2).map(image => {
        const index = ordered.indexOf(image);
        const label = angle(image);
        return <Pressable key={image.id} accessibilityRole="button" accessibilityLabel={`${t("inspection.gallery.viewAria", { index: index + 1 })} · ${label}`}
          onPress={() => setSelected(index)} style={[styles.photo, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}>
          <InspectionPhoto uri={image.imageUrl} label={label} aspectRatio={4 / 3} />
          <Text style={[styles.caption, { color: theme.text }]}>{label}</Text>
        </Pressable>;
      })}{row * 2 + 1 >= group.photos.length ? <View style={styles.spacer} /> : null}</View>)}</View>
    </View>)}
    {photo && selected != null ? <Modal visible animationType="fade" onRequestClose={() => setSelected(null)}>
      <SafeAreaView style={[styles.viewer, { backgroundColor: theme.background }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{t("inspection.gallery.modalTitle", { current: selected + 1, total: ordered.length })} · {angle(photo)}</Text>
        <Image source={{ uri: inspectionImageUrl(photo.imageUrl) }} accessibilityLabel={angle(photo)} resizeMode="contain" style={styles.fullPhoto} />
        <View style={styles.navigation}><BookingButton title={t("inspection.gallery.prev")} disabled={selected === 0} onPress={() => setSelected(selected - 1)} />
          <BookingButton title={t("inspection.gallery.next")} disabled={selected === ordered.length - 1} onPress={() => setSelected(selected + 1)} /></View>
        <BookingButton title={t("common:imagePreview.close")} onPress={() => setSelected(null)} />
      </SafeAreaView>
    </Modal> : null}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 10 }, heading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  title: { fontSize: 12, fontWeight: "600" }, grid: { gap: 8 }, row: { flexDirection: "row", gap: 8 }, spacer: { flex: 1 },
  photo: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 9, overflow: "hidden" }, caption: { fontSize: 11, lineHeight: 16, minHeight: 40, padding: 8 },
  viewer: { flex: 1, padding: 16, gap: 12 }, fullPhoto: { flex: 1, width: "100%" }, navigation: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
});
