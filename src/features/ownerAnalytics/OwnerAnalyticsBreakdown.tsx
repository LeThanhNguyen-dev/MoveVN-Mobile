import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from "react-native";
import { ChevronRight, ReceiptText, Search, TicketPercent } from "lucide-react-native";
import AppText from "@/components/AppText";
import { usePushNavigation } from "@/features/notifications/pushNavigation";
import { getApiErrorMessage } from "@/services/apiClient";
import { getFormatLocale } from "@/i18n/formatLocale";
import { Action, AmountRows, Pagination, Panel, Sheet, useAnalyticsStyles } from "./AnalyticsUi";
import { CashCharts, IncomeSummary, MoneyComposition, TrendChart } from "./AnalyticsCharts";
import { amountText, bookingRevenue, type BookingReportFilters } from "./financials";
import { getOwnerAnalyticsBreakdown } from "./service";
import {
  money, number, type AnalyticsFilters, type AnalyticsPage, type OwnerAnalytics,
  type OwnerAnalyticsBreakdown as Breakdown, type OwnerAnalyticsBreakdownFilters, type OwnerAnalyticsSection,
  type OwnerBookingFinancials, type OwnerPromotionFinancials,
} from "./types";

const key = (name: string) => `mobile:ownerAnalytics.finance.${name}`;
const statuses = ["Pending", "Approved", "Confirmed", "DepositPaid", "InProgress", "Returning", "Returned", "Completed", "Cancelled", "Rejected"];
type Result = { request: OwnerAnalyticsBreakdownFilters; data?: Breakdown; error?: string };

export default function OwnerAnalyticsBreakdown({ section, report, filters, reload, userId, bookingFilters, onBookingFilters, onPromotion, onGranularityChange, onCancellations }: {
  section: Exclude<OwnerAnalyticsSection, "cancellations">; report: OwnerAnalytics; filters: AnalyticsFilters; reload: number; userId: number;
  bookingFilters: BookingReportFilters; onBookingFilters: (value: BookingReportFilters) => void;
  onPromotion: (id: number) => void; onGranularityChange: (value: AnalyticsFilters["granularity"]) => void;
  onCancellations: () => void;
}) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const [result, setResult] = useState<Result | null>(null); const [retry, setRetry] = useState(0);
  const { fromDate, toDate, granularity, vehicleId } = filters;
  const { page, keyword, status, promotionId } = bookingFilters;
  const request = useMemo<OwnerAnalyticsBreakdownFilters>(() => ({
    section, fromDate, toDate, granularity, vehicleId,
    ...(section === "bookings" ? { bookingPage: page, bookingKeyword: keyword.trim() || undefined, bookingStatus: status || undefined, promotionId } : {}),
  }), [section, fromDate, toDate, granularity, vehicleId, page, keyword, status, promotionId]);
  useEffect(() => {
    const controller = new AbortController();
    getOwnerAnalyticsBreakdown(request, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ request, data });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ request, error: getApiErrorMessage(error, t("mobile:ownerAnalytics.errors.loadFailed")) });
    });
    return () => controller.abort();
  }, [request, reload, retry, t]);
  const current = result?.request === request ? result : null;
  const feedback = !current ? <View accessibilityRole="progressbar" style={styles.empty}><ActivityIndicator color={theme.brand} /><AppText style={styles.hint}>{t("owner:analytics.period.loading")}</AppText></View>
    : current.error ? <View style={styles.stack}><AppText accessibilityRole="alert" style={styles.error}>{current.error}</AppText><Action label={t("owner:analytics.actions.retry")} onPress={() => { setResult(null); setRetry(value => value + 1); }} /></View> : null;

  if (section === "bookings") return <BookingReport key={JSON.stringify(request)} report={report} page={current?.data?.bookings} feedback={feedback} userId={userId} filters={bookingFilters} onChange={onBookingFilters} />;
  if (section === "promotions") return current?.data?.promotions ? <PromotionReport rows={current.data.promotions} sponsorIncome={report.summary.sponsorIncome} onSelect={onPromotion} /> : <Panel title={t(key("promotionsTitle"))}>{feedback}</Panel>;
  return <>
    <IncomeSummary report={report} onCancellations={onCancellations} />
    <TrendChart report={report} granularity={filters.granularity} onGranularityChange={onGranularityChange} />
    <CashCharts report={report} />
    <Panel title={t(key("depositPaid"))} hint={t(key("depositHint"))}>
      {feedback ?? (current?.data?.cash ? <AmountRows rows={[{ label: t(key("depositPaid")), amount: current.data.cash.depositPaid }]} /> : null)}
    </Panel>
  </>;
}

function BookingReport({ report, page, feedback, userId, filters, onChange }: {
  report: OwnerAnalytics; page?: AnalyticsPage<OwnerBookingFinancials> | null; feedback: ReactNode; userId: number;
  filters: BookingReportFilters; onChange: (value: BookingReportFilters) => void;
}) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const [draftKeyword, setDraftKeyword] = useState(filters.keyword); const [draftStatus, setDraftStatus] = useState(filters.status);
  const [selectedId, setSelectedId] = useState<number | undefined>(filters.requestedId);
  const selected = page?.items.find(item => item.id === selectedId);
  const vehicleName = (id: number) => report.vehicleOptions.find(vehicle => vehicle.vehicleId === id)?.name ?? `#${id}`;
  const statusLabel = (value: string) => statuses.includes(value) ? t(`mobile:ownerAnalytics.details.bookingStatus.${value}`) : value;
  const apply = () => onChange({ ...filters, keyword: draftKeyword.trim().slice(0, 100), status: draftStatus, page: 1, requestedId: undefined });
  const close = () => { setSelectedId(undefined); if (filters.requestedId) onChange({ ...filters, requestedId: undefined }); };
  return <>
    <Panel title={t(key("bookingsTitle"))} hint={t(key(filters.promotionId ? "promotionCohort" : "bookingCohort"))}>
      <View style={{ gap: 10 }}>
        <View style={[styles.row, { alignItems: "stretch" }]}><TextInput accessibilityLabel={t(key("search"))} value={draftKeyword} onChangeText={setDraftKeyword} placeholder={t(key("searchHint"))} placeholderTextColor={theme.placeholder} maxLength={100} returnKeyType="search" onSubmitEditing={apply} style={[styles.input, styles.flex]} />
          <Pressable accessibilityRole="button" accessibilityLabel={t("owner:analytics.actions.apply")} onPress={apply} style={({ pressed }) => [{ width: 46, minHeight: 46, borderRadius: 13, backgroundColor: theme.brand, alignItems: "center", justifyContent: "center" }, pressed && styles.pressed]}><Search size={19} color={theme.onBrand} /></Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {["", ...statuses].map(value => <Pressable key={value || "all"} accessibilityRole="button" accessibilityLabel={value ? statusLabel(value) : t(key("allStatuses"))} accessibilityState={{ selected: draftStatus === value }}
            onPress={() => setDraftStatus(value)} style={({ pressed }) => [styles.chip, draftStatus === value && { backgroundColor: theme.brandSoft }, pressed && styles.pressed]}><AppText style={[styles.chipText, draftStatus === value && { color: theme.brand }]}>{value ? statusLabel(value) : t(key("allStatuses"))}</AppText></Pressable>)}
        </ScrollView>
      </View>
      {filters.promotionId ? <View style={styles.notice}><AppText style={styles.hint}>{t(key("promotionCohort"))}</AppText><Action label={t(key("clearPromotion"))} onPress={() => onChange({ ...filters, promotionId: undefined, page: 1, requestedId: undefined })} /></View> : null}
      {feedback}
      {page ? <>
        <AppText style={styles.hint}>{t(key("bookingCount"), { count: page.totalCount })}</AppText>
        {!page.items.length ? <View style={styles.empty}><ReceiptText size={28} color={theme.brand} /><AppText style={styles.hint}>{t(key("emptyBookings"))}</AppText></View> : page.items.map(booking => {
          const amounts = bookingRevenue(booking);
          return <Pressable key={booking.id} accessibilityRole="button" accessibilityLabel={t(key("viewDetails"), { code: booking.bookingCode })} onPress={() => setSelectedId(booking.id)}
            style={({ pressed }) => [{ gap: 12, paddingTop: 16, paddingBottom: 8, borderTopWidth: 0.5, borderTopColor: theme.divider }, pressed && styles.pressed]}>
            <View style={styles.between}><View style={styles.iconTile}><ReceiptText size={19} color={theme.brand} /></View><View style={styles.flex}><AppText style={[styles.body, { fontWeight: "800" }]}>{booking.bookingCode}</AppText><AppText numberOfLines={1} style={styles.eyebrow}>{vehicleName(booking.vehicleId)}</AppText></View>
              <View style={{ borderRadius: 7, paddingVertical: 4, paddingHorizontal: 7, backgroundColor: booking.status === "Completed" ? theme.successSoft : theme.surfaceAlt }}><AppText style={[styles.eyebrow, { fontWeight: "600", color: booking.status === "Completed" ? theme.success : theme.muted }]}>{statusLabel(booking.status)}</AppText></View>
            </View>
            <View style={styles.between}><View style={styles.flex}><AppText style={styles.eyebrow}>{t(key("rental"))}</AppText><AppText style={[styles.value, { fontSize: 20 }]}>{money(booking.totalAmount)}</AppText></View><AppText style={styles.eyebrow}>{new Date(booking.createdAt).toLocaleDateString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" })}</AppText></View>
            <View style={[styles.grid, { backgroundColor: theme.surfaceAlt, padding: 12, borderRadius: 13 }]}>{[
              { label: t(key("depositRequired")), amount: booking.depositRequired },
              { label: t(key("directRental")), amount: amounts.directRental }, { label: t(key("surcharge")), amount: amounts.surcharge },
              { label: t(key("fee")), amount: amounts.platformFee },
            ].map(row => <View key={row.label} style={{ flexBasis: "46%", flexGrow: 1, gap: 3 }}><AppText style={styles.eyebrow}>{row.label}</AppText><AppText style={styles.amount}>{amountText(row.amount)}</AppText></View>)}</View>
            <View style={styles.between}><AppText style={styles.link}>{t(key("details"))}</AppText><ChevronRight size={16} color={theme.brand} /></View>
          </Pressable>;
        })}
        <Pagination label={t(key("bookingsTitle"))} page={page} onPage={value => onChange({ ...filters, page: value, requestedId: undefined })} />
      </> : null}
      {page && selectedId && !selected ? <View style={styles.notice}><AppText style={styles.hint}>{t(key("detailUnavailable"))}</AppText><Action label={t("common:closeAction")} onPress={close} /></View> : null}
    </Panel>
    {selected ? <BookingDetails booking={selected} name={vehicleName(selected.vehicleId)} userId={userId} onClose={close} /> : null}
  </>;
}

function BookingDetails({ booking, name, userId, onClose }: { booking: OwnerBookingFinancials; name: string; userId: number; onClose: () => void }) {
  const { t } = useTranslation(); const { styles } = useAnalyticsStyles(); const amounts = bookingRevenue(booking);
  const walletRental = amounts.platformFee === null ? null : amounts.rental - amounts.directRental - amounts.platformFee;
  const openBooking = () => {
    onClose();
    usePushNavigation.setState({ pending: { bookingId: booking.id, userId, roleTarget: "Owner", requestId: `analytics-${booking.id}-${Date.now()}` } });
  };
  return <Sheet title={t(key("detailTitle"), { code: booking.bookingCode })} onClose={onClose} footer={<Action primary label={t(key("openBooking"))} onPress={openBooking} />}>
    <AppText style={styles.title}>{name}</AppText><AppText style={styles.hint}>{new Date(booking.startDate).toLocaleDateString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" })} – {new Date(booking.endDate).toLocaleDateString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh" })}</AppText>
    <View style={styles.notice}><AppText style={styles.body}>{t(key("incomeTitle"))}</AppText><AppText style={styles.value}>{amountText(amounts.afterFee)}</AppText><AppText style={styles.hint}>{t(key("incomeFormula"))}</AppText>
      {booking.status !== "Completed" ? <AppText style={styles.hint}>{t(key("notCompleted"))}</AppText> : null}</View>
    <Panel title={t(key("wallet"))}><AmountRows rows={[
      { label: t(key("walletRental")), amount: walletRental }, { label: t(key("walletSurcharge")), amount: amounts.walletSurcharge },
      { label: t(key("wallet")), amount: walletRental === null ? null : walletRental + amounts.walletSurcharge },
    ]} /></Panel>
    <Panel title={t(key("direct"))}><AmountRows rows={[
      { label: t(key("directRental")), amount: amounts.directRental }, { label: t(key("externalSurcharge")), amount: amounts.externalSurcharge },
      { label: t(key("direct")), amount: amounts.direct },
    ]} /></Panel>
    <Panel title={t(key("rentalAndDeposit"))}><AmountRows rows={[
      { label: t(key("rental")), amount: booking.totalAmount }, { label: t(key("fee")), amount: amounts.platformFee },
      { label: t(key("depositRequired")), amount: booking.depositRequired }, { label: t(key("depositPaid")), amount: booking.depositPaid },
      ...(booking.depositHeld > 0 ? [{ label: t(key("depositHeld")), amount: booking.depositHeld }] : []),
    ]} /><AppText style={styles.hint}>{t(key("feeIncluded"))}</AppText></Panel>
    {booking.promotionCode || booking.promotionDiscount > 0 ? <Panel title={booking.promotionCode || t(key("promotionsTitle"))}><AmountRows rows={[
      { label: t(key("discount")), amount: booking.promotionDiscount }, { label: t(key("ownerShare")), amount: booking.ownerShare },
      { label: t(key("platformShare")), amount: booking.platformShare }, { label: t(key("sponsorIncome")), amount: booking.sponsorIncome },
    ]} /></Panel> : null}
  </Sheet>;
}

function PromotionReport({ rows, sponsorIncome, onSelect }: { rows: OwnerPromotionFinancials[]; sponsorIncome: number; onSelect: (id: number) => void }) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const total = rows.reduce((sum, row) => ({ trips: sum.trips + row.trips, discount: sum.discount + row.discount, owner: sum.owner + row.ownerShare, platform: sum.platform + row.platformShare }), { trips: 0, discount: 0, owner: 0, platform: 0 });
  return <>
    <View style={styles.grid}>{[
      { label: t(key("promotionTrips")), value: number(total.trips) }, { label: t(key("discount")), value: money(total.discount) },
      { label: t(key("ownerShare")), value: money(total.owner) }, { label: t(key("sponsorIncome")), value: money(sponsorIncome) },
    ].map(item => <View key={item.label} style={styles.metric}><AppText style={styles.hint}>{item.label}</AppText><AppText style={[styles.value, { fontSize: 19 }]}>{item.value}</AppText></View>)}</View>
    <Panel title={t(key("promotionsTitle"))} hint={t(key("promotionHint"))}>
      {rows.length ? rows.map(row => <View key={row.promotionId} style={{ gap: 12, paddingTop: 16, borderTopWidth: 0.5, borderTopColor: theme.divider }}>
        <View style={styles.row}><View style={styles.iconTile}><TicketPercent size={20} color={theme.brand} /></View><View style={styles.flex}><AppText style={styles.title}>{row.name}</AppText><AppText style={styles.link}>{row.code}</AppText></View><AppText style={styles.eyebrow}>{t(key("tripCount"), { count: row.trips })}</AppText></View>
        <AmountRows rows={[{ label: t(key("discount")), amount: row.discount }, { label: t(key("ownerShare")), amount: row.ownerShare }, { label: t(key("platformShare")), amount: row.platformShare }]} />
        <Action label={t(key("viewPromotionTrips"), { code: row.code })} onPress={() => onSelect(row.promotionId)} />
      </View>) : <View style={styles.empty}><TicketPercent size={28} color={theme.brand} /><AppText style={styles.hint}>{t(key("emptyPromotions"))}</AppText></View>}
    </Panel>
    <MoneyComposition title={t(key("promotionComposition"))} hint={t(key("promotionHint"))} slices={[
      { label: t(key("platformShare")), amount: total.platform, color: theme.brand }, { label: t(key("ownerShare")), amount: total.owner, color: theme.success },
    ]} />
    <AppText style={styles.hint}>{t(key("sponsorHint"))}</AppText>
  </>;
}
