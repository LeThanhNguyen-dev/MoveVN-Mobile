import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import { formatLicenseDate, getLicenseExpiryState, type LicenseExpiryInfo } from "../driverLicenseExpiry";

export default function LicenseExpiryNotice({ license, vehicleType, onRenew }: {
  license?: LicenseExpiryInfo | null;
  vehicleType: string;
  onRenew?: () => void;
}) {
  const { t } = useTranslation("accountVerification");
  const { theme } = useTheme();
  if (!license) return null;
  const state = getLicenseExpiryState(license);
  const date = formatLicenseDate(license.licenseExpiryDate ?? license.expiryDate);
  if (state === "Valid" || state === "Unlimited") return null;
  return (
    <View accessibilityRole={state === "Expired" ? "alert" : undefined} style={[styles.box, { backgroundColor: state === "Expired" ? theme.dangerSoft : theme.brandSoft }]}>
      <AlertTriangle color={state === "Expired" ? theme.danger : theme.brand} size={18} />
      <View style={styles.body}>
        <AppText style={[styles.title, { color: theme.text }]}>{t(`licenseExpiry.${state}`)}</AppText>
        <AppText style={[styles.text, { color: theme.text }]}>{t(`licenseExpiry.${state === "Expired" ? date === "-" ? "bookingBlocked" : "expiredNotice" : state === "ExpiringSoon" ? "expiringNotice" : "unknownNotice"}`, {
          type: t(vehicleType === "Car" ? "driverLicense.vehicleCar" : "driverLicense.vehicleMotorbike"),
          date,
        })}</AppText>
        {onRenew ? <Pressable accessibilityRole="button" onPress={onRenew} style={styles.action}><AppText style={[styles.title, { color: theme.brand, textDecorationLine: "underline" }]}>{t("licenseExpiry.renew")}</AppText></Pressable> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: "row", gap: 9, padding: 12, borderRadius: 12, alignItems: "flex-start" },
  body: { flex: 1, gap: 4 },
  title: { fontSize: 13, fontWeight: "700" },
  text: { fontSize: 13, lineHeight: 19 },
  action: { paddingVertical: 8, alignSelf: "flex-start" },
});
