import { useMemo, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  FileBadge,
  IdCard,
  Landmark,
  Mail,
} from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, View } from "react-native"
import AppText from "@/components/AppText";
import LicenseExpiryNotice from "@/features/driverLicenses/components/LicenseExpiryNotice";
import type { CustomerDriverLicense, DriverLicenseVehicleType } from "@/features/driverLicenses/types";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

type HubIcon = ComponentType<{ color?: string; size?: number; strokeWidth?: number }>;

type VerificationHubScreenProps = {
  onBack: () => void;
  onVerifyCccd: () => void;
  onVerifyGplx: (vehicleType?: DriverLicenseVehicleType) => void;
  licenses?: CustomerDriverLicense[];
  email: string;
  emailVerified: boolean;
  cccdVerified: boolean;
  gplxVerified: boolean;
  gplxLicenseClass?: string | null;
  bankVerified: boolean;
};

type HubItem = {
  key: string;
  icon: HubIcon;
  label: string;
  description: string;
  verified: boolean;
  verifyLabel?: string;
  onVerify?: () => void;
};

export default function VerificationHubScreen({
  onBack,
  onVerifyCccd,
  onVerifyGplx,
  email,
  emailVerified,
  cccdVerified,
  gplxVerified,
  gplxLicenseClass,
  licenses,
  bankVerified,
}: VerificationHubScreenProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const items: HubItem[] = [
    {
      key: "email",
      icon: Mail,
      label: t("accountVerification:overview.items.email"),
      description: email || "-",
      verified: emailVerified,
    },
    {
      key: "cccd",
      icon: IdCard,
      label: t("account:items.cccd"),
      description: t("accountVerification:overview.items.cccdDescription"),
      verified: cccdVerified,
      verifyLabel: t("mobile:account.verify.cccd"),
      onVerify: onVerifyCccd,
    },
    {
      key: "gplx",
      icon: FileBadge,
      label: t("accountVerification:overview.items.license"),
      description: gplxLicenseClass
        ? t("accountVerification:overview.items.licenseClass", { class: gplxLicenseClass })
        : t("accountVerification:overview.items.licenseAll"),
      verified: gplxVerified,
      verifyLabel: t("mobile:account.verify.gplx"),
      onVerify: onVerifyGplx,
    },
    {
      key: "bank",
      icon: Landmark,
      label: t("accountVerification:overview.items.bank"),
      description: t("accountVerification:overview.items.bankDescription"),
      verified: bankVerified,
    },
  ];

  const verifiedCount = items.filter((item) => item.verified).length;
  const allVerified = verifiedCount === items.length;

  return (
    <View style={styles.content}>
      <View style={styles.topBar}>
        <Pressable accessibilityLabel={t("accountVerification:bank.back")} accessibilityRole="button" onPress={onBack} style={styles.backButton}>
          <ArrowLeft color={theme.text} size={22} strokeWidth={2.3} />
        </Pressable>
        <AppText display style={styles.topBarTitle}>{t("mobile:account.verificationHub.title")}</AppText>
        <View style={styles.topBarSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <AppText style={styles.subtitle}>{t("mobile:account.verificationHub.subtitle")}</AppText>
          <View style={[styles.countPill, allVerified ? styles.countPillDone : styles.countPillPending]}>
            <AppText style={[styles.countText, allVerified ? styles.countTextDone : styles.countTextPending]}>
              {t("accountVerification:overview.statusBadge", { verified: verifiedCount, total: items.length })}
            </AppText>
          </View>
        </View>

        {licenses?.map(license => <LicenseExpiryNotice key={license.vehicleType} license={license} vehicleType={license.vehicleType} onRenew={() => onVerifyGplx(license.vehicleType === "Motorbike" ? "Motorbike" : "Car")} />)}

        {items.map((item) => (
          <DocumentCard key={item.key} item={item} />
        ))}

        <View style={styles.infoPanel}>
          <View style={styles.infoIcon}>
            {allVerified ? (
              <CheckCircle2 color={theme.success} size={20} strokeWidth={2.3} />
            ) : (
              <CircleAlert color={theme.brand} size={20} strokeWidth={2.3} />
            )}
          </View>
          <View style={styles.infoBody}>
            <AppText display style={styles.infoTitle}>
              {allVerified ? t("accountVerification:overview.readyTitle") : t("accountVerification:overview.pendingTitle")}
            </AppText>
            <AppText style={styles.infoDescription}>
              {t("accountVerification:overview.footerDescription")}
            </AppText>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function VerifiedBadge({ verified }: { verified: boolean }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <View style={[styles.badge, verified ? styles.badgeVerified : styles.badgeUnverified]}>
      {verified ? (
        <CheckCircle2 color={theme.success} size={12} strokeWidth={2.5} />
      ) : (
        <CircleAlert color={theme.muted} size={12} strokeWidth={2.5} />
      )}
      <AppText style={[styles.badgeText, verified ? styles.badgeTextVerified : styles.badgeTextUnverified]}>
        {verified ? t("accountVerification:overview.verified") : t("accountVerification:overview.unverified")}
      </AppText>
    </View>
  );
}

function DocumentCard({ item }: { item: HubItem }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const Icon = item.icon;
  const actionable = !item.verified && item.onVerify !== undefined;

  return (
    <View style={[styles.card, item.verified && styles.cardVerified]}>
      <Pressable
        accessibilityLabel={item.label}
        accessibilityRole={actionable ? "button" : undefined}
        disabled={!actionable}
        onPress={item.onVerify}
        style={styles.cardTop}
      >
        <View style={[styles.cardIcon, item.verified ? styles.cardIconVerified : styles.cardIconUnverified]}>
          <Icon color={item.verified ? theme.success : theme.muted} size={21} strokeWidth={2.3} />
        </View>
        <View style={styles.cardTitleWrap}>
          <AppText display style={styles.cardTitle}>{item.label}</AppText>
          <AppText numberOfLines={1} style={styles.cardDescription}>
            {item.description}
          </AppText>
          <View style={styles.badgeRow}>
            <VerifiedBadge verified={item.verified} />
          </View>
        </View>
        {actionable ? <ArrowRight color={theme.faint} size={18} strokeWidth={2.4} /> : null}
      </Pressable>
      {actionable ? (
        <Pressable accessibilityRole="button" onPress={item.onVerify} style={styles.verifyButton}>
          <AppText style={styles.verifyText}>{item.verifyLabel}</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    content: { flex: 1 },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingVertical: 4,
      minHeight: 48,
    },
    backButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20 },
    topBarTitle: { color: theme.text, fontSize: 17, fontWeight: "800" },
    topBarSpacer: { width: 40 },
    scroll: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 28, gap: 14 },
    headerRow: { gap: 8 },
    subtitle: { color: theme.muted, fontSize: 13, lineHeight: 19, fontWeight: "600" },
    countPill: {
      alignSelf: "flex-start",
      borderRadius: 999,
      borderWidth: 1,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    countPillDone: { borderColor: theme.success, backgroundColor: theme.successSoft },
    countPillPending: { borderColor: theme.brandBorder, backgroundColor: theme.brandSoft },
    countText: { fontSize: 12, fontWeight: "800" },
    countTextDone: { color: theme.success },
    countTextPending: { color: theme.brand },
    card: {
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 14,
      gap: 12,
    },
    cardVerified: { borderColor: theme.success, backgroundColor: theme.successSoft },
    cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    cardIcon: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
    cardIconVerified: { backgroundColor: theme.surface },
    cardIconUnverified: { backgroundColor: theme.surfaceAlt },
    cardTitleWrap: { flex: 1, minWidth: 0, gap: 3 },
    cardTitle: { color: theme.text, fontSize: 15, fontWeight: "800" },
    cardDescription: { color: theme.muted, fontSize: 12, fontWeight: "600" },
    badgeRow: { flexDirection: "row", marginTop: 3 },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderRadius: 999,
      paddingHorizontal: 9,
      paddingVertical: 3,
    },
    badgeVerified: { backgroundColor: theme.surface },
    badgeUnverified: { backgroundColor: theme.surfaceAlt },
    badgeText: { fontSize: 11, fontWeight: "800" },
    badgeTextVerified: { color: theme.success },
    badgeTextUnverified: { color: theme.muted },
    verifyButton: {
      minHeight: 46,
      borderRadius: 13,
      backgroundColor: theme.brand,
      alignItems: "center",
      justifyContent: "center",
    },
    verifyText: { color: theme.onBrand, fontSize: 14, fontWeight: "800" },
    infoPanel: {
      flexDirection: "row",
      gap: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 14,
      alignItems: "flex-start",
    },
    infoIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: theme.brandSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    infoBody: { flex: 1, minWidth: 0, gap: 4 },
    infoTitle: { color: theme.text, fontSize: 14, fontWeight: "800" },
    infoDescription: { color: theme.muted, fontSize: 12, lineHeight: 18, fontWeight: "500" },
  });
