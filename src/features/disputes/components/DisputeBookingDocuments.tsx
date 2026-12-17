import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { getBookingById } from "@/features/booking/bookingService";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
import InspectionComparison from "@/features/booking/components/InspectionComparison";
import InspectionReportCard from "@/features/booking/components/InspectionReportCard";
import ContractBlock from "@/features/contracts/components/ContractBlock";
import { useTheme } from "@/theme/useTheme";

export default function DisputeBookingDocuments({ bookingId, userId, reports }: {
  bookingId: number;
  userId?: number;
  reports: InspectionReportResponse[];
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => StyleSheet.create({
    section: { gap: 12 },
    title: { color: theme.text, fontSize: 15, fontWeight: "700" },
    muted: { color: theme.muted, fontSize: 13, lineHeight: 20 },
    error: { color: theme.danger, fontSize: 13, lineHeight: 20 },
    button: { minHeight: 44, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: theme.brandBorder, borderRadius: 10, paddingHorizontal: 14 },
    buttonText: { color: theme.brand, fontSize: 13, fontWeight: "700" },
  }), [theme]);
  const [showReports, setShowReports] = useState(false);
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setBooking(null);
    setFailed(false);
    void getBookingById(bookingId).then(result => {
      if (result.id !== bookingId) throw new Error("Unexpected booking ID");
      if (active) setBooking(result);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [bookingId, attempt]);

  const latest = (type: string) => reports.filter(report => report.type === type)
    .sort((a, b) => (b.version ?? 1) - (a.version ?? 1) || +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  const before = latest("CheckIn");
  const after = latest("CheckOut");

  return <View style={styles.section}>
    <Text style={styles.title}>{t("disputes:navigation.inspections")}</Text>
    {before?.images?.length || after?.images?.length
      ? <InspectionComparison before={before?.images ?? []} after={after?.images ?? []} />
      : <Text style={styles.muted}>{t("disputes:inspectionReview.noPhotos")}</Text>}
    {reports.length ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: showReports }} style={styles.button} onPress={() => setShowReports(value => !value)}>
      <Text style={styles.buttonText}>{t("disputes:detail.reportsTitle")} {showReports ? "−" : "+"}</Text>
    </Pressable> : null}
    {showReports && reports.map(report => <InspectionReportCard key={report.id} booking={booking ?? undefined} report={report} checkInReport={before} hidePhotos={report === before || report === after} />)}
    {before?.odometerKm != null && after?.odometerKm != null && after.odometerKm >= before.odometerKm
      ? <Text style={styles.muted}>{t("disputes:inspectionReview.distance", { km: (after.odometerKm - before.odometerKm).toLocaleString("vi-VN") })}</Text>
      : null}
    {failed ? <View style={{ gap: 8 }}>
      <Text accessibilityRole="alert" style={styles.error}>{t("disputes:documents.loadFailed")}</Text>
      <Pressable accessibilityRole="button" onPress={() => setAttempt(value => value + 1)} style={styles.button}>
        <Text style={styles.buttonText}>{t("disputes:documents.retry")}</Text>
      </Pressable>
    </View> : !booking ? <View accessibilityRole="progressbar" style={{ paddingVertical: 18 }}>
      <ActivityIndicator color={theme.brand} />
      <Text style={[styles.muted, { textAlign: "center", marginTop: 8 }]}>{t("disputes:documents.loading")}</Text>
    </View> : <ContractBlock
      key={booking.id}
      bookingId={booking.id}
      bookingStatus={booking.status}
      restricted
      userId={userId ?? 0}
      canManage={false}
    />}
  </View>;
}
