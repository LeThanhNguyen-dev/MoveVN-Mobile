import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react-native";
import { useTheme } from "@/theme/useTheme";

export function PreviewImage({ uri, label, full = false }: { uri: string; label: string; full?: boolean }) {
  const { t } = useTranslation("bookingGuide");
  const { theme } = useTheme();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { setStatus("loading"); setAttempt(0); }, [uri]);
  return <View style={[full ? styles.full : styles.thumb, { backgroundColor: full ? "transparent" : theme.surfaceAlt }]}>
    <Image key={`${uri}-${attempt}`} source={{ uri }} accessibilityLabel={label} resizeMode="contain"
      style={StyleSheet.absoluteFill} onLoad={() => setStatus("ready")} onError={() => setStatus("error")} />
    {status === "loading" ? <ActivityIndicator accessibilityLabel={t("loading")} color={theme.brand} /> : null}
    {status === "error" ? <View style={[styles.error, full && { backgroundColor: theme.surface, borderRadius: 12 }]}>
      <Text style={{ color: theme.text }}>{t("loadError")}</Text>
      <Pressable accessibilityRole="button" onPress={event => { event?.stopPropagation(); setStatus("loading"); setAttempt(n => n + 1); }} style={styles.action}>
        <Text style={{ color: theme.brand }}>{t("retry")}</Text>
      </Pressable>
    </View> : null}
  </View>;
}

export function PhotoViewer({ uri, label, onClose }: { uri: string; label?: string; onClose: () => void }) {
  const { t } = useTranslation("bookingGuide");
  const title = label || t("mobile:inspection.design.imageTitle", { index: 1 });
  return <Modal visible transparent presentationStyle="overFullScreen" animationType="fade" onRequestClose={onClose}>
    <SafeAreaView style={styles.viewer}>
      <View style={styles.viewerHeader}><Text accessibilityRole="header" numberOfLines={2} style={styles.viewerTitle}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel={t("close")} hitSlop={8} onPress={onClose} style={styles.close}><X size={22} color="#202536" strokeWidth={2} /></Pressable></View>
      <PreviewImage uri={uri} label={title} full />
    </SafeAreaView>
  </Modal>;
}

export default function PhotoPreview({ photos, onRemove, disabled }: {
  photos: { uri: string; name?: string }[]; onRemove?: (index: number) => void; disabled?: boolean;
}) {
  const { t } = useTranslation("bookingGuide");
  const { theme } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  return <>
    <View style={styles.grid}>{photos.map((photo, index) => <View key={`${photo.uri}-${index}`} style={styles.item}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("view", { index: index + 1 })} onPress={() => setSelected(photo.uri)}>
        <PreviewImage uri={photo.uri} label={photo.name ?? t("view", { index: index + 1 })} />
      </Pressable>
      {photo.name ? <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12 }}>{photo.name}</Text> : null}
      {onRemove ? <Pressable accessibilityRole="button" accessibilityLabel={t("remove", { index: index + 1 })} disabled={disabled} onPress={() => onRemove(index)} style={styles.action}>
        <Text style={{ color: theme.danger }}>{t("remove", { index: index + 1 })}</Text>
      </Pressable> : null}
    </View>)}</View>
    {selected ? <PhotoViewer uri={selected} label={photos.find(photo => photo.uri === selected)?.name || t("mobile:inspection.design.imageTitle", { index: Math.max(1, photos.findIndex(photo => photo.uri === selected) + 1) })} onClose={() => setSelected(null)} /> : null}
  </>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, item: { width: 140, gap: 4 },
  thumb: { width: "100%", height: 120, borderRadius: 10, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  full: { flex: 1, width: "100%", alignItems: "center", justifyContent: "center" },
  viewer: { flex: 1, backgroundColor: "rgba(16,19,28,0.62)" },
  viewerHeader: { minHeight: 56, paddingHorizontal: 16, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 12 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.94)", alignItems: "center", justifyContent: "center" },
  viewerTitle: { flex: 1, color: "#fff", fontFamily: "BeVietnamPro_600SemiBold", fontSize: 14, lineHeight: 21 },
  action: { minHeight: 44, padding: 10, justifyContent: "center" }, error: { alignItems: "center", padding: 8 },
});
