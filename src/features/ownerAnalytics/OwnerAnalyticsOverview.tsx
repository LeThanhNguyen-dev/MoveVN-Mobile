import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Activity, CalendarCheck, CarFront, CheckCheck, ChevronDown, ChevronRight, ChevronUp, ReceiptText, Star, XCircle } from "lucide-react-native";
import AppText from "@/components/AppText";
import { Pagination, Panel, useAnalyticsStyles } from "./AnalyticsUi";
import { IncomeSummary, TrendChart } from "./AnalyticsCharts";
import { amountText } from "./financials";
import OwnerVehicleDetails from "./OwnerVehicleDetails";
import { money, number, percent, type AnalyticsFilters, type OwnerAnalytics } from "./types";

export default function OwnerAnalyticsOverview({ report, filters, userId, onUpdate, onVehicle, onBooking, onAllBookings, onCancellations }: {
  report: OwnerAnalytics; filters: AnalyticsFilters; userId: number; onUpdate: (values: Partial<AnalyticsFilters>) => void;
  onVehicle: (id: number) => void; onBooking: (code: string, id: number) => void; onAllBookings: () => void;
  onCancellations: () => void;
}) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const [rankingMetric, setRankingMetric] = useState<"income" | "bookings">("income");
  const [fleetExpanded, setFleetExpanded] = useState(Boolean(filters.vehicleId));
  const [qualityExpanded, setQualityExpanded] = useState(false);
  const { summary } = report;
  const indicators = [
    { label: t("owner:analytics.metrics.confirmedBookings"), value: number(summary.confirmedBookings), hint: t("mobile:ownerAnalytics.metrics.newRequests", { count: summary.bookingsCreated }), icon: CalendarCheck, color: theme.brand },
    { label: t("owner:analytics.metrics.completedTrips"), value: number(summary.completedTrips), hint: t("mobile:ownerAnalytics.metrics.completedTripsHint"), icon: CheckCheck, color: theme.success },
    { label: t("owner:analytics.metrics.bookedDays"), value: percent(summary.utilizationRate), hint: t("mobile:ownerAnalytics.metrics.bookedDaysHint", { booked: summary.bookedDays, fleet: summary.fleetDays }), icon: Activity, color: theme.info },
    { label: t("owner:analytics.metrics.cancellationRate"), value: percent(summary.cancellationRate), hint: t("owner:analytics.metrics.cancellationComparison", { cancelled: summary.cancelledBookings, rejected: summary.rejectedBookings }), icon: XCircle, color: theme.muted },
  ];
  const ranked = rankingMetric === "income" ? report.topIncomeVehicles : report.topBookedVehicles;
  const rankTitle = t(rankingMetric === "income" ? "owner:analytics.ranking.topIncome" : "owner:analytics.ranking.topBooked");
  return <>
    <IncomeSummary report={report} onCancellations={onCancellations} />
    <View style={[styles.panel, { flexDirection: "row", flexWrap: "wrap", gap: 0, paddingHorizontal: 0, paddingVertical: 4 }]}>
      {indicators.map(({ label, value, hint, icon: Icon, color }, index) => <View key={label} accessibilityLabel={label} style={{ width: "50%", padding: 14, gap: 4, borderRightWidth: index % 2 === 0 ? StyleSheet.hairlineWidth : 0, borderBottomWidth: index < 2 ? StyleSheet.hairlineWidth : 0, borderColor: theme.divider }}>
        <View style={styles.row}><Icon size={14} color={color} /><AppText style={[styles.hint, styles.flex]}>{label}</AppText></View>
        <AppText style={[styles.value, { fontSize: 24, lineHeight: 32 }]}>{value}</AppText><AppText style={styles.eyebrow}>{hint}</AppText>
      </View>)}
    </View>
    <TrendChart report={report} granularity={filters.granularity} onGranularityChange={granularity => onUpdate({ granularity })} />
    <Panel title={rankTitle}>
      <View style={styles.segment}>{(["income", "bookings"] as const).map(metric => <Pressable key={metric} accessibilityRole="button" accessibilityLabel={t(`mobile:ownerAnalytics.finance.rank${metric === "income" ? "Income" : "Bookings"}`)} accessibilityState={{ selected: rankingMetric === metric }} onPress={() => setRankingMetric(metric)} style={({ pressed }) => [styles.segmentItem, rankingMetric === metric && styles.segmentActive, pressed && styles.pressed]}>
        <AppText style={[styles.chipText, rankingMetric === metric && { color: theme.brand }]}>{t(`mobile:ownerAnalytics.finance.rank${metric === "income" ? "Income" : "Bookings"}`)}</AppText>
      </Pressable>)}</View>
      {!ranked.length ? <AppText style={styles.hint}>{t("owner:analytics.ranking.empty")}</AppText> : <View>{ranked.map((vehicle, index) => <Pressable key={vehicle.vehicleId} accessibilityRole="button" accessibilityLabel={`${rankTitle}: ${vehicle.licensePlate}`} onPress={() => onVehicle(vehicle.vehicleId)} style={({ pressed }) => [styles.listRow, index === 0 && { borderTopWidth: 0, paddingTop: 0 }, pressed && styles.pressed]}>
        <View style={[styles.iconTile, { width: 30, height: 30, borderRadius: 10, backgroundColor: index === 0 ? theme.brandSoft : theme.surfaceAlt }]}><AppText style={[styles.link, { color: index === 0 ? theme.brand : theme.muted }]}>{index + 1}</AppText></View>
        <View style={styles.flex}><AppText style={[styles.body, { fontWeight: "700" }]}>{vehicle.name}</AppText><AppText style={styles.eyebrow}>{vehicle.licensePlate}</AppText></View>
        <AppText style={[styles.amount, { maxWidth: "42%" }]}>{rankingMetric === "income" ? amountText(vehicle.revenue?.afterFee) : t("owner:analytics.ranking.bookingCount", { count: vehicle.confirmedBookings })}</AppText><ChevronRight size={15} color={theme.faint} />
      </Pressable>)}</View>}
      <AppText style={styles.eyebrow}>{t(rankingMetric === "income" ? "mobile:ownerAnalytics.finance.rankingHint" : "mobile:ownerAnalytics.ranking.topBookedDescription")}</AppText>
    </Panel>
    <Panel title={t("mobile:ownerAnalytics.finance.recentBookings")} action={<Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.finance.allBookings")} onPress={onAllBookings} style={({ pressed }) => [{ minHeight: 36, flexDirection: "row", alignItems: "center", gap: 2 }, pressed && styles.pressed]}><AppText style={styles.link}>{t("mobile:ownerAnalytics.finance.allBookings")}</AppText><ChevronRight size={14} color={theme.brand} /></Pressable>}>
      {!report.recentBookings?.length ? <AppText style={styles.hint}>{t("mobile:ownerAnalytics.finance.emptyBookings")}</AppText> : <View>{report.recentBookings.slice(0, 5).map((booking, index) => <Pressable key={booking.id} accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.finance.viewDetails", { code: booking.bookingCode })} onPress={() => onBooking(booking.bookingCode, booking.id)} style={({ pressed }) => [styles.listRow, index === 0 && { borderTopWidth: 0 }, pressed && styles.pressed]}>
        <View style={styles.iconTile}><ReceiptText size={18} color={theme.brand} /></View><View style={styles.flex}>
          <AppText style={[styles.body, { fontWeight: "700" }]}>{booking.bookingCode}</AppText><AppText numberOfLines={1} style={styles.eyebrow}>{report.vehicleOptions.find(vehicle => vehicle.vehicleId === booking.vehicleId)?.name ?? `#${booking.vehicleId}`}</AppText>
          <AppText style={[styles.eyebrow, { color: booking.status === "Completed" ? theme.success : theme.muted }]}>{t(`mobile:ownerAnalytics.details.bookingStatus.${booking.status}`, { defaultValue: booking.status })}</AppText>
        </View><AppText style={[styles.amount, { maxWidth: "40%" }]}>{money(booking.totalAmount)}</AppText><ChevronRight size={14} color={theme.faint} />
      </Pressable>)}</View>}
    </Panel>
    <View style={styles.panel}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.tabs.vehicles")} accessibilityState={{ expanded: fleetExpanded }} onPress={() => setFleetExpanded(value => !value)} style={({ pressed }) => [styles.between, { minHeight: 44 }, pressed && styles.pressed]}>
        <View style={styles.iconTile}><CarFront size={20} color={theme.brand} /></View><View style={styles.flex}><AppText style={styles.title}>{t("owner:analytics.vehicles.title")}</AppText><AppText style={styles.eyebrow}>{t("mobile:ownerAnalytics.vehicles.description", { count: report.vehicles.totalCount })}</AppText></View>{fleetExpanded ? <ChevronUp size={17} color={theme.muted} /> : <ChevronDown size={17} color={theme.muted} />}
      </Pressable>
      {fleetExpanded ? <>
        {filters.vehicleId ? <OwnerVehicleDetails key={`${userId}-${filters.vehicleId}`} data={report} userId={userId} onBookingPage={bookingPage => onUpdate({ bookingPage })} onDisputePage={disputePage => onUpdate({ disputePage })} /> : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{([
          { key: "income", label: t("mobile:ownerAnalytics.vehicles.sortIncome") }, { key: "bookings", label: t("owner:analytics.metrics.confirmedBookings") },
          { key: "disputes", label: t("owner:analytics.table.disputes") }, { key: "utilization", label: t("owner:analytics.table.rentalCalendar") },
        ] as const).map(item => <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.vehicles.sortAria", { label: item.label.toLowerCase() })} accessibilityState={{ selected: filters.sort === item.key }} onPress={() => onUpdate({ sort: item.key })} style={({ pressed }) => [styles.chip, filters.sort === item.key && { backgroundColor: theme.brandSoft }, pressed && styles.pressed]}><AppText style={[styles.chipText, filters.sort === item.key && { color: theme.brand }]}>{item.label}</AppText></Pressable>)}</ScrollView>
        {!report.vehicles.items.length ? <AppText style={styles.hint}>{t("owner:analytics.vehicles.empty")}</AppText> : report.vehicles.items.map(vehicle => <View key={vehicle.vehicleId} style={styles.separator}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.vehicles.viewDetails")} onPress={() => onVehicle(vehicle.vehicleId)} style={({ pressed }) => [styles.between, { paddingBottom: 10 }, pressed && styles.pressed]}><View style={styles.flex}><AppText style={styles.title}>{vehicle.name}</AppText><AppText style={styles.eyebrow}>{vehicle.licensePlate}</AppText></View><ChevronRight size={18} color={theme.brand} /></Pressable>
          <View style={styles.grid}>{[
            { label: t("mobile:ownerAnalytics.finance.incomeTitle"), value: amountText(vehicle.revenue?.afterFee) },
            { label: t("mobile:ownerAnalytics.vehicles.confirmedPerRequest"), value: `${vehicle.confirmedBookings} / ${vehicle.bookingsCreated}` },
            { label: t("owner:analytics.table.rentalCalendar"), value: t("mobile:ownerAnalytics.vehicles.bookedDaysValue", { booked: vehicle.bookedDays, fleet: vehicle.fleetDays, percent: percent(vehicle.utilizationRate) }) },
            { label: t("mobile:ownerAnalytics.vehicles.completedPerCancelled"), value: `${vehicle.completedTrips} / ${vehicle.cancelledBookings}` },
            { label: t("owner:analytics.table.rating"), value: vehicle.averageRating == null ? t("owner:analytics.metrics.noRating") : `${number(vehicle.averageRating)} / 5 (${vehicle.reviewCount})` },
            { label: t("owner:analytics.table.disputesInPeriod"), value: t("mobile:ownerAnalytics.vehicles.disputesValue", { created: vehicle.disputesCreated ?? 0, open: vehicle.openDisputes ?? 0 }) },
          ].map(item => <View key={item.label} style={{ flexBasis: "46%", flexGrow: 1, gap: 3 }}><AppText style={styles.eyebrow}>{item.label}</AppText><AppText style={styles.amount}>{item.value}</AppText></View>)}</View>
        </View>)}
        <Pagination label={t("mobile:ownerAnalytics.tabs.vehicles")} page={report.vehicles} onPage={page => onUpdate({ page })} />
        <AppText style={styles.hint}>{summary.vehicles === 0 ? t("owner:analytics.insight.noVehicles") : summary.vehiclesWithoutBookings > 0 ? t("mobile:ownerAnalytics.insight.missingBookings", { without: summary.vehiclesWithoutBookings, total: summary.vehicles }) : t("mobile:ownerAnalytics.insight.allHaveBookings")}</AppText>
      </> : null}
    </View>
    <View style={styles.panel}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.ui.qualityTitle")} accessibilityState={{ expanded: qualityExpanded }} onPress={() => setQualityExpanded(value => !value)} style={({ pressed }) => [styles.between, { minHeight: 44 }, pressed && styles.pressed]}>
        <View style={styles.iconTile}><Star size={19} color={theme.brand} /></View><View style={styles.flex}><AppText style={styles.title}>{t("owner:analytics.metrics.rating")}</AppText><AppText style={styles.eyebrow}>{t("owner:analytics.metrics.ratingComparison", { count: summary.reviewCount })}</AppText></View><AppText style={styles.amount}>{summary.averageRating == null ? t("owner:analytics.metrics.noRating") : `${number(summary.averageRating)} / 5`}</AppText>{qualityExpanded ? <ChevronUp size={16} color={theme.muted} /> : <ChevronDown size={16} color={theme.muted} />}
      </Pressable>
      {qualityExpanded ? <View style={styles.separator}><AppText style={styles.title}>{t("owner:analytics.disputes.title")}</AppText><AppText style={styles.hint}>{t("mobile:ownerAnalytics.disputes.description")}</AppText>
        {[
          { label: t("owner:analytics.disputes.created"), value: summary.disputesCreated }, { label: t("owner:analytics.disputes.open"), value: summary.openDisputes },
          { label: t("owner:analytics.disputes.resolved"), value: summary.resolvedDisputes }, { label: t("owner:analytics.disputes.lifetime"), value: summary.lifetimeDisputes },
        ].map(item => <View key={item.label} style={styles.amountRow}><AppText style={styles.hint}>{item.label}</AppText><AppText style={styles.amount}>{number(item.value ?? 0)}</AppText></View>)}
        {!filters.vehicleId ? <AppText style={styles.hint}>{t("mobile:ownerAnalytics.disputes.pickVehicle")}</AppText> : null}
      </View> : null}
    </View>
  </>;
}
