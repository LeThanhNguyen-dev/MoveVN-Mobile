import { useState } from "react";
import { Check, Copy } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import type { DisputeOwnerPayment } from "../types";
import { formatDisputeMoney } from "./disputeLabels";

export default function OwnerPaymentCard({ payment }: { payment?: DisputeOwnerPayment | null }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copyField(key: string, raw: string) {
    try {
      const clipboard = await import("expo-clipboard");
      await clipboard.setStringAsync(raw);
    } catch {
      // Fallback ignored in test environments without native clipboard
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(curr => (curr === key ? null : curr)), 1800);
  }

  const fields: Array<{ key: string; display: string; copyRaw?: string }> = payment ? [
    { key: "bank", display: payment.bankName },
    { key: "account", display: payment.bankAccountNumber, copyRaw: payment.bankAccountNumber },
    { key: "holder", display: payment.bankAccountHolderName },
    { key: "amount", display: formatDisputeMoney(payment.amount), copyRaw: String(payment.amount) },
    { key: "content", display: payment.transferContent, copyRaw: payment.transferContent },
  ] : [];

  return <View style={[styles.card, { borderColor: theme.brandBorder, backgroundColor: theme.brandSoft }]} accessibilityLabel={t("disputes:ownerPayment.title")}>
    <AppText style={[styles.title, { color: theme.text }]}>{t("disputes:ownerPayment.title")}</AppText>
    {payment ? <>
      {payment.qrCode ? <View style={styles.qr} accessibilityLabel={t("disputes:ownerPayment.qrAlt")}><QRCode value={payment.qrCode} size={160} quietZone={8} /></View> : null}
      {fields.map(({ key, display, copyRaw }) => {
        const copied = copiedKey === key;
        return <View key={key} style={[styles.field, { borderBottomColor: theme.border }]}>
          <View style={styles.fieldInfo}>
            <AppText style={[styles.label, { color: theme.muted }]}>{t(`disputes:ownerPayment.${key}`)}</AppText>
            <AppText selectable style={[styles.value, { color: key === "amount" ? theme.brand : theme.text }]}>{display}</AppText>
          </View>
          {copyRaw ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void copyField(key, copyRaw)}
              style={[styles.copyBtn, { borderColor: theme.brandBorder, backgroundColor: theme.surface }]}
            >
              {copied ? <Check size={13} color={theme.success} /> : <Copy size={13} color={theme.brand} />}
              <AppText style={[styles.copyText, { color: copied ? theme.success : theme.brand }]}>
                {t(copied ? "disputes:ownerPayment.copied" : "disputes:ownerPayment.copy")}
              </AppText>
            </Pressable>
          ) : null}
        </View>;
      })}
      {!payment.qrCode ? <AppText style={[styles.hint, { color: theme.muted }]}>{t("disputes:ownerPayment.noQr")}</AppText> : null}
      <AppText style={[styles.hint, { color: theme.muted }]}>{t("disputes:ownerPayment.hint")}</AppText>
    </> : <AppText style={[styles.hint, { color: theme.muted }]}>{t("disputes:ownerPayment.missing")}</AppText>}
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  title: { fontSize: 15, fontWeight: "700" },
  field: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  fieldInfo: { flex: 1, gap: 2 },
  label: { fontSize: 12 },
  value: { fontSize: 13.5, fontWeight: "600" },
  copyBtn: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5, minHeight: 32 },
  copyText: { fontSize: 11.5, fontWeight: "700" },
  hint: { fontSize: 12, lineHeight: 18 },
  qr: { alignSelf: "center", backgroundColor: "#fff", padding: 10, borderRadius: 10 },
});
