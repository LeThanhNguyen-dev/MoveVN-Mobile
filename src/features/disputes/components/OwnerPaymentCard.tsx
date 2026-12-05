import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useTheme } from "@/theme/useTheme";
import type { DisputeOwnerPayment } from "../types";
import { formatDisputeMoney } from "./disputeLabels";

export default function OwnerPaymentCard({ payment }: { payment?: DisputeOwnerPayment | null }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const fields = payment ? [
    ["bank", payment.bankName], ["account", payment.bankAccountNumber],
    ["holder", payment.bankAccountHolderName], ["amount", formatDisputeMoney(payment.amount)],
    ["content", payment.transferContent],
  ] : [];
  return <View style={[styles.card, { borderColor: theme.border }]} accessibilityLabel={t("disputes:ownerPayment.title")}>
    <Text style={[styles.title, { color: theme.text }]}>{t("disputes:ownerPayment.title")}</Text>
    {payment ? <>
      {payment.qrCode ? <View style={styles.qr} accessibilityLabel={t("disputes:ownerPayment.qrAlt")}><QRCode value={payment.qrCode} size={180} quietZone={8} /></View> : null}
      {fields.map(([label, value]) => <View key={label} style={styles.field}>
        <Text style={{ color: theme.muted }}>{t(`disputes:ownerPayment.${label}`)}</Text>
        <Text selectable style={{ color: theme.text }}>{value}</Text>
      </View>)}
      {!payment.qrCode ? <Text style={{ color: theme.muted }}>{t("disputes:ownerPayment.noQr")}</Text> : null}
      <Text style={{ color: theme.muted }}>{t("disputes:ownerPayment.hint")}</Text>
    </> : <Text style={{ color: theme.muted }}>{t("disputes:ownerPayment.missing")}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  title: { fontSize: 16, fontWeight: "700" },
  field: { gap: 4 },
  qr: { alignSelf: "center", backgroundColor: "#fff", padding: 12, borderRadius: 8 },
});
