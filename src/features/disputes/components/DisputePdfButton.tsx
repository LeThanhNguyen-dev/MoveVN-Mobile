import { useMemo, useRef, useState } from "react";
import { Download } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import { getApiErrorMessage } from "@/services/apiClient";
import { downloadDisputePackage } from "../downloadDisputePdf";

export default function DisputePdfButton({ disputeId, disabled }: { disputeId: number; disabled?: boolean }) {
  const { theme } = useTheme();
  const { t } = useTranslation("disputes");
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const styles = useMemo(() => StyleSheet.create({
    group: { gap: 8 },
    button: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: theme.brandBorder,
      borderRadius: 12, backgroundColor: theme.brandSoft, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    text: { color: theme.brand, fontSize: 13.5, fontWeight: "700" },
    disabled: { opacity: 0.5 },
    error: { color: theme.danger, fontSize: 12, lineHeight: 18 },
  }), [theme]);
  async function download() {
    if (pending.current || disabled) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try { await downloadDisputePackage(disputeId); }
    catch (cause) { setError(getApiErrorMessage(cause, t("pdf.failed"))); }
    finally { pending.current = false; setBusy(false); }
  }
  return <View style={styles.group}>
    {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={() => void download()} style={[styles.button, (disabled || busy) && styles.disabled]}>
      {busy ? <ActivityIndicator color={theme.brand} size="small" /> : <Download size={16} color={theme.brand} />}
      <AppText style={styles.text}>{t("pdf.downloadPackage")}</AppText>
    </Pressable>
  </View>;
}
