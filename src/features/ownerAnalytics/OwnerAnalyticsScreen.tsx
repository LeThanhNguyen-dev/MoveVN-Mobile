import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, CircleHelp, Download, LayoutDashboard, ReceiptText, RefreshCw, TicketPercent, Wallet } from "lucide-react-native";
import AppText from "@/components/AppText";
import AppDashboardHeader from "@/features/app/components/AppDashboardHeader";
import type { AuthUser } from "@/features/auth/types";
import { getApiErrorMessage } from "@/services/apiClient";
import { getFormatLocale } from "@/i18n/formatLocale";
import MobileBottomBar, { type MobileTabItem } from "@/navigation/MobileBottomBar";
import AnalyticsFiltersBar from "./AnalyticsFiltersBar";
import OwnerAnalyticsOverview from "./OwnerAnalyticsOverview";
import OwnerAnalyticsBreakdown from "./OwnerAnalyticsBreakdown";
import OwnerCancellationIncomeSheet from "./OwnerCancellationIncomeSheet";
import { Action, ContentTransition, useAnalyticsStyles } from "./AnalyticsUi";
import { emptyBookingFilters, type BookingReportFilters } from "./financials";
import { getOwnerAnalytics } from "./service";
import { downloadOwnerWorkbook } from "./downloadWorkbook";
import { defaultFilters, type AnalyticsFilters, type OwnerAnalytics, type OwnerCancellationBreakdown } from "./types";

type AnalyticsTab = "overview" | "cash" | "bookings" | "promotions";
type Props = { user: AuthUser; onAvatarPress?: () => void; onBack?: () => void };

export default function OwnerAnalyticsScreen(props: Props) {
  return <OwnerAnalyticsContent key={props.user.userId} {...props} />;
}

function OwnerAnalyticsContent({ user, onAvatarPress, onBack }: Props) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const [filters, setFilters] = useState(defaultFilters);
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("overview");
  const [result, setResult] = useState<{ filters: AnalyticsFilters; data: OwnerAnalytics } | null>(null);
  const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [reload, setReload] = useState(0); const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(""); const [definitionsOpen, setDefinitionsOpen] = useState(false);
  const [bookingFilters, setBookingFilters] = useState<BookingReportFilters>(emptyBookingFilters);
  const [cancellationsOpen, setCancellationsOpen] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const data = result?.filters === filters ? result.data : null;
  const cancellationCache = useMemo(() => new Map<string, OwnerCancellationBreakdown>(), [data]);
  const tabs: MobileTabItem<AnalyticsTab>[] = [
    { key: "overview", label: t("mobile:ownerAnalytics.tabs.overview"), icon: LayoutDashboard },
    { key: "cash", label: t("mobile:ownerAnalytics.tabs.cash"), icon: Wallet },
    { key: "bookings", label: t("mobile:ownerAnalytics.tabs.bookings"), icon: ReceiptText },
    { key: "promotions", label: t("mobile:ownerAnalytics.tabs.promotions"), icon: TicketPercent },
  ];

  useEffect(() => { setExportError(""); setCancellationsOpen(false); }, [filters, reload]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError("");
    getOwnerAnalytics(filters, controller.signal).then(report => {
      if (!controller.signal.aborted) setResult({ filters, data: report });
    }).catch(issue => {
      if (!controller.signal.aborted) setError(getApiErrorMessage(issue, t("mobile:ownerAnalytics.errors.loadFailed")));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, reload, t]);

  function update(values: Partial<AnalyticsFilters>) {
    const resetDetails = ["vehicleId", "fromDate", "toDate"].some(key => key in values);
    if (resetDetails) setBookingFilters(emptyBookingFilters());
    setFilters(current => ({ ...current, ...values, ...(resetDetails ? { bookingPage: 1, disputePage: 1 } : {}), page: values.page ?? 1 }));
  }
  function changeTab(tab: AnalyticsTab) {
    setActiveTab(tab); scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  function showBooking(code: string, id: number) {
    setBookingFilters({ page: 1, keyword: code, status: "", requestedId: id }); changeTab("bookings");
  }
  async function download() {
    if (!data || exporting) return;
    setExporting(true); setExportError("");
    try { await downloadOwnerWorkbook(filters); }
    catch (issue) { setExportError(issue instanceof Error && issue.message ? issue.message : t("mobile:ownerAnalytics.errors.exportFailed")); }
    finally { setExporting(false); }
  }

  return <View style={{ flex: 1, backgroundColor: theme.background }}>
    <View style={{ paddingHorizontal: 12, backgroundColor: theme.surface }}>
      {onBack ? <View style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.header.backAria")} onPress={onBack} style={({ pressed }) => [{ width: 42, height: 44, alignItems: "center", justifyContent: "center" }, pressed && styles.pressed]}><ArrowLeft size={22} color={theme.text} /></Pressable>
        <AppText numberOfLines={1} style={[styles.title, styles.flex, { fontSize: 17 }]}>{t("mobile:ownerAnalytics.header.title")}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t("owner:analytics.actions.refreshAria")} accessibilityState={{ disabled: loading }} disabled={loading} onPress={() => setReload(value => value + 1)} style={({ pressed }) => [{ width: 42, height: 44, alignItems: "center", justifyContent: "center" }, pressed && styles.pressed]}>
          {loading ? <ActivityIndicator size="small" color={theme.brand} /> : <RefreshCw size={19} color={theme.brand} />}
        </Pressable>
      </View> : <AppDashboardHeader user={user} onAvatarPress={onAvatarPress} />}
    </View>
    <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 28 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => setReload(value => value + 1)} tintColor={theme.brand} colors={[theme.brand]} />}>
      {!onBack ? <View style={{ gap: 3 }}><AppText style={[styles.value, { fontSize: 22 }]}>{t("mobile:ownerAnalytics.hero.title")}</AppText><AppText style={styles.hint}>{t("mobile:ownerAnalytics.hero.description")}</AppText></View> : null}
      <AnalyticsFiltersBar filters={filters} report={data} loading={loading} onUpdate={update} />
      {error ? <View style={styles.panel}><AppText accessibilityRole="alert" style={styles.error}>{error}</AppText><Action label={t("owner:analytics.actions.retry")} onPress={() => setReload(value => value + 1)} />{!data ? <Action label={t("owner:analytics.actions.clearFilters")} onPress={() => { setBookingFilters(emptyBookingFilters()); setFilters(defaultFilters()); }} /> : null}</View> : null}
      {exportError ? <AppText accessibilityRole="alert" style={[styles.error, { padding: 12, backgroundColor: theme.dangerSoft, borderRadius: 12 }]}>{exportError}</AppText> : null}
      {!data && !error ? <View accessibilityRole="progressbar" accessibilityLabel={t("owner:analytics.period.loading")} style={{ gap: 16 }}>
        <View style={[styles.panel, { height: 224, backgroundColor: theme.brandSoft, justifyContent: "center", alignItems: "center" }]}><ActivityIndicator color={theme.brand} /><AppText style={styles.hint}>{t("owner:analytics.period.loading")}</AppText></View>
        <View style={[styles.panel, { height: 178, backgroundColor: theme.surfaceAlt }]} />
      </View> : null}
      <ContentTransition contentKey={activeTab}>
        {data ? <>
          {activeTab === "overview" ? <OwnerAnalyticsOverview report={data} filters={filters} userId={user.userId} onUpdate={update} onVehicle={vehicleId => update({ vehicleId })} onBooking={showBooking} onCancellations={() => setCancellationsOpen(true)} onAllBookings={() => { setBookingFilters(emptyBookingFilters()); changeTab("bookings"); }} />
            : <OwnerAnalyticsBreakdown key={`${user.userId}-${activeTab}-${filters.fromDate}-${filters.toDate}-${filters.vehicleId ?? "all"}`} section={activeTab} report={data} filters={filters} reload={reload} userId={user.userId} bookingFilters={bookingFilters} onBookingFilters={setBookingFilters} onPromotion={promotionId => { setBookingFilters({ ...emptyBookingFilters(), promotionId }); changeTab("bookings"); }} onGranularityChange={granularity => update({ granularity })} onCancellations={() => setCancellationsOpen(true)} />}
          {data.completedWithoutDateCount > 0 ? <AppText style={[styles.hint, { padding: 12, backgroundColor: theme.brandSoft, borderRadius: 12 }]}>{t("mobile:ownerAnalytics.reports.completedWithoutDate", { count: data.completedWithoutDateCount })}</AppText> : null}
          <View style={[styles.panel, { gap: 0, paddingVertical: 6 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.definitions.aria")} accessibilityState={{ expanded: definitionsOpen }} onPress={() => setDefinitionsOpen(value => !value)} style={({ pressed }) => [styles.between, { minHeight: 54 }, pressed && styles.pressed]}>
              <CircleHelp size={19} color={theme.muted} /><AppText style={[styles.body, styles.flex]}>{t("owner:analytics.definitions.title")}</AppText>{definitionsOpen ? <ChevronUp size={16} color={theme.muted} /> : <ChevronDown size={16} color={theme.muted} />}
            </Pressable>
            {definitionsOpen ? <View style={{ gap: 14, paddingBottom: 16 }}>{data.definitions.map(definition => <View key={definition.key} style={{ gap: 4 }}><AppText style={[styles.body, { fontWeight: "700" }]}>{definition.label}</AppText><AppText style={styles.hint}>{definition.description}</AppText></View>)}</View> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={exporting ? t("mobile:ownerAnalytics.actions.exporting") : t("owner:analytics.actions.export")} accessibilityState={{ disabled: exporting }} disabled={exporting} onPress={() => { void download(); }} style={({ pressed }) => [styles.between, { minHeight: 54, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider }, pressed && styles.pressed, exporting && styles.disabled]}>
              {exporting ? <ActivityIndicator size="small" color={theme.brand} /> : <Download size={19} color={theme.brand} />}<AppText style={[styles.body, styles.flex, { color: theme.brand, fontWeight: "700" }]}>{exporting ? t("mobile:ownerAnalytics.actions.exporting") : t("owner:analytics.actions.export")}</AppText><ChevronRight size={16} color={theme.brand} />
            </Pressable>
          </View>
          <AppText style={[styles.eyebrow, { textAlign: "center" }]}>{t("mobile:ownerAnalytics.footer", { time: new Date(data.generatedAt).toLocaleString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" }) })}</AppText>
        </> : null}
      </ContentTransition>
    </ScrollView>
    {data && cancellationsOpen ? <OwnerCancellationIncomeSheet period={data.period} vehicleId={filters.vehicleId} vehicle={data.vehicleOptions.find(vehicle => vehicle.vehicleId === filters.vehicleId)} userId={user.userId} cache={cancellationCache} onClose={() => setCancellationsOpen(false)} /> : null}
    <MobileBottomBar activeKey={activeTab} items={tabs} onChange={changeTab} />
  </View>;
}
