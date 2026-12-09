import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import { formatLicenseDate, getLicenseBookingExpiryCheck, type LicenseExpiryInfo } from "../driverLicenseExpiry";

export default function LicenseExpiryNotice({ license, vehicleType, onRenew, rentalEndDate }: {
  license?: LicenseExpiryInfo | null;
  vehicleType: string;
  onRenew?: () => void;
  rentalEndDate?: string | null;
}) {
  const { t } = useTranslation("accountVerification");
  const { theme } = useTheme();
  if (!license) return null;
  const bookingCheck = getLicenseBookingExpiryCheck(license, rentalEndDate);
  const state = bookingCheck.state;
  const expiresBeforeReturn = bookingCheck.blocked && state !== "Expired";
  const date = formatLicenseDate(license.licenseExpiryDate ?? license.expiryDate);
  if ((state === "Valid" || state === "Unlimited") && !bookingCheck.blocked) return null;
  return (
    <View accessibilityRole={state === "Expired" || bookingCheck.blocked ? "alert" : undefined} style={[styles.box, { backgroundColor: state === "Expired" || bookingCheck.blocked ? theme.dangerSoft : theme.brandSoft }]}>
      <AlertTriangle color={state === "Expired" || bookingCheck.blocked ? theme.danger : theme.brand} size={18} />
      <View style={styles.body}>
        <AppText style={[styles.title, { color: theme.text }]}>{expiresBeforeReturn ? t("licenseExpiry.bookingEndBlockedTitle") : t(`licenseExpiry.${state}`)}</AppText>
        <AppText style={[styles.text, { color: theme.text }]}>{t(`licenseExpiry.${expiresBeforeReturn ? "bookingEndBlocked" : state === "Expired" ? date === "-" ? "bookingBlocked" : "expiredNotice" : state === "ExpiringSoon" ? "expiringNotice" : "unknownNotice"}`, {
          type: t(vehicleType === "Car" ? "driverLicense.vehicleCar" : "driverLicense.vehicleMotorbike"),
          date,
          rentalEndDate: formatLicenseDate(bookingCheck.rentalEndDate),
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
