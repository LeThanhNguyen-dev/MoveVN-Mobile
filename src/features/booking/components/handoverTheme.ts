import { StyleSheet } from "react-native";
import type { Theme } from "@/theme/tokens";

export const handoverFont = { regular: "BeVietnamPro_400Regular", medium: "BeVietnamPro_500Medium", semibold: "BeVietnamPro_600SemiBold", bold: "BeVietnamPro_700Bold" };
export function handoverPalette(theme: Theme) {
  return theme.mode === "dark" ? { ...theme, background: "#131022", input: theme.surface, faint: theme.muted }
    : { ...theme, background: "#f6f7fa", text: "#202536", muted: "#6b7282", faint: "#9298a7", border: "#e7e9ef", surfaceAlt: "#f6f7fb", input: "#fff", brand: "#6b19ff", brandSoft: "#f3edff" };
}
export const handoverStyles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 28, gap: 16 }, stack: { gap: 16 },
  card: { borderWidth: 1, borderRadius: 13, overflow: "hidden" },
  body: { padding: 16, gap: 18 },
  title: { fontFamily: handoverFont.semibold, fontSize: 15, lineHeight: 22 },
  text: { fontFamily: handoverFont.regular, fontSize: 12, lineHeight: 19 },
  hint: { fontFamily: handoverFont.regular, fontSize: 12, lineHeight: 19 },
  button: { minHeight: 48, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  buttonText: { fontSize: 13, lineHeight: 20, fontFamily: handoverFont.semibold, textAlign: "center" },
  field: { gap: 8 }, label: { fontFamily: handoverFont.medium, fontSize: 14, lineHeight: 21 },
  input: { borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 12, paddingVertical: 11, fontFamily: handoverFont.regular, fontSize: 15, lineHeight: 22 },
});
