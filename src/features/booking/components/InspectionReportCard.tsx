import { Camera, Fuel, Gauge, ShieldCheck, TriangleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/useTheme";
import type { BookingResponse, InspectionReportResponse } from "../types";
import { formatVietnamDateTime } from "../bookingDisplay";
import CheckoutSummary from "./CheckoutSummary";
import InspectionFinancialSummary from "./InspectionFinancialSummary";
import InspectionPdfButton from "./InspectionPdfButton";
import { DetailDivider, DetailNotice, DetailPill, DetailStat } from "./detail/BookingDetailUI";
import { HandoverCard } from "./HandoverUI";
import { handoverStyles as s } from "./handoverTheme";
import InspectionImageGallery from "./InspectionImageGallery";
import CheckoutInspectionPhotos from "./CheckoutInspectionPhotos";

export default function InspectionReportCard({ booking, report, checkInReport, hidePhotos = false }: { hidePhotos?: boolean; booking?: BookingResponse; report: InspectionReportResponse; checkInReport?: InspectionReportResponse }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const tone = report.requiresRevision ? "danger" : report.isCustomerConfirmed ? "mint" : "warn";
  const statusLabel = report.requiresRevision ? t("mobile:inspection.report.statusRevision") : report.isCustomerConfirmed ? t("booking:inspection.statusConfirmed") : t("booking:inspection.statusAwaiting");
  return <HandoverCard title={t(report.type === "CheckIn" ? "mobile:inspection.report.titleCheckIn" : "mobile:inspection.report.titleCheckOut")} hint={t("mobile:inspection.report.subtitle", { time: formatVietnamDateTime(report.createdAt) })} tag={`v${report.version ?? 1}`}>
    <View style={s.body}>

    <View style={styles.statusRow}>
      <DetailPill label={statusLabel} tone={tone} />
    </View>

    {report.requiresRevision ? (
      <DetailNotice icon={TriangleAlert} title={t("mobile:inspection.report.revisionTitle")} tone="danger">
        {report.revisionReason || t("mobile:inspection.report.revisionFallback")}
      </DetailNotice>
    ) : null}

    <View style={styles.stats}>
      <DetailStat icon={Gauge} label={t("mobile:inspection.report.odometer")} value={report.odometerKm != null ? t("mobile:inspection.report.odometerValue", { km: report.odometerKm.toLocaleString("vi-VN") }) : t("mobile:inspection.report.missing")} />
      <DetailStat icon={Fuel} label={t("booking:inspection.fuel")} value={report.fuelLevel || t("mobile:inspection.report.missing")} tone="brand" />
    </View>

    {report.damageNoted ? (
      <DetailNotice icon={TriangleAlert} title={t("mobile:inspection.report.damageTitle")} tone="danger">
        {report.damageDescription || t("mobile:inspection.report.damageFallback")}
      </DetailNotice>
    ) : (
      <DetailNotice icon={ShieldCheck} title={t("mobile:inspection.report.noDamageTitle")} tone="mint">
        {t("mobile:inspection.report.noDamageBody")}
      </DetailNotice>
    )}

    <CheckoutSummary report={report} />
    {booking ? <InspectionFinancialSummary booking={booking} report={report} /> : null}
    {booking ? <InspectionPdfButton booking={booking} report={report} /> : null}

    {!hidePhotos && <>
    <DetailDivider />
    {report.type === "CheckOut" ? (
      <CheckoutInspectionPhotos before={checkInReport?.images ?? []} after={report.images} />
    ) : <>
      <View style={styles.photosHead}>
        <Camera color={theme.muted} size={14} strokeWidth={2.1} />
        <Text style={[styles.photosTitle, { color: theme.text }]}>{t("mobile:inspection.report.photosTitle", { total: report.images.length })}</Text>
      </View>
      <InspectionImageGallery images={report.images} />
      <Text style={[styles.hint, { color: theme.muted }]}>{t("mobile:inspection.report.photosHint")}</Text>
    </>}
    </>}

    </View>
  </HandoverCard>;
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  stats: { flexDirection: "row", gap: 8 },
  photosHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  photosTitle: { fontSize: 12, fontWeight: "700" },
  hint: { fontSize: 10, lineHeight: 14 },
});
