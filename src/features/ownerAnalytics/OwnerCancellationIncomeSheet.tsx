import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, View } from "react-native";
import { ChevronDown, ChevronRight, ChevronUp, ReceiptText } from "lucide-react-native";
import AppText from "@/components/AppText";
import { usePushNavigation } from "@/features/notifications/pushNavigation";
import { getApiErrorMessage } from "@/services/apiClient";
import { getFormatLocale } from "@/i18n/formatLocale";
import { Action, AmountRows, Pagination, Sheet, useAnalyticsStyles } from "./AnalyticsUi";
import { getOwnerAnalyticsBreakdown } from "./service";
import { money, shortDate, type AnalyticsPeriod, type OwnerAnalytics, type OwnerAnalyticsBreakdownFilters, type OwnerCancellationBooking, type OwnerCancellationBreakdown } from "./types";

type Result = { request: OwnerAnalyticsBreakdownFilters; data?: OwnerCancellationBreakdown; error?: string };
const key = (name: string) => `owner:analytics.cancellationReport.${name}`;

export default function OwnerCancellationIncomeSheet({ period, vehicleId, vehicle, userId, cache, onClose }: {
  period: AnalyticsPeriod; vehicleId?: number; vehicle?: OwnerAnalytics["vehicleOptions"][number]; userId: number;
  cache: Map<string, OwnerCancellationBreakdown>; onClose: () => void;
}) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const [page, setPage] = useState(1); const [retry, setRetry] = useState(0); const [result, setResult] = useState<Result | null>(null);
  const { fromDate, toDate, granularity } = period;
  const request = useMemo<OwnerAnalyticsBreakdownFilters>(() => ({ section: "cancellations", fromDate, toDate,
    granularity: granularity as OwnerAnalyticsBreakdownFilters["granularity"], vehicleId, bookingPage: page, pageSize: 5,
  }), [fromDate, toDate, granularity, vehicleId, page]);
  const cacheKey = JSON.stringify(request);
  useEffect(() => {
    if (cache.has(cacheKey)) return;
    const controller = new AbortController();
    getOwnerAnalyticsBreakdown(request, controller.signal).then(response => {
      if (controller.signal.aborted) return;
      const data = response.cancellations!;
      if (cache.size >= 8) cache.delete(cache.keys().next().value!);
      cache.set(cacheKey, data); setResult({ request, data });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ request, error: getApiErrorMessage(error, t("mobile:ownerAnalytics.errors.loadFailed")) });
    });
    return () => controller.abort();
  }, [request, cacheKey, cache, retry, t]);
  const current = cache.has(cacheKey) ? { data: cache.get(cacheKey), error: undefined } : result?.request === request ? result : null;
  // Keep the previous page in place while the next page loads.
  const data = current?.data ?? result?.data;
  const openBooking = (booking: OwnerCancellationBooking) => {
    onClose();
    usePushNavigation.setState({ pending: { bookingId: booking.id, userId, roleTarget: "Owner", requestId: `analytics-cancellation-${booking.id}-${Date.now()}` } });
  };
  return <Sheet title={t(key("title"))} onClose={onClose} animationType="none">
    <AppText style={styles.hint}>{shortDate(fromDate)} – {shortDate(toDate)}</AppText>
    <AppText style={styles.body}>{vehicle ? `${vehicle.name} · ${vehicle.licensePlate}` : vehicleId ? `#${vehicleId}` : t("owner:analytics.period.allVehicles")}</AppText>
    <AppText style={styles.hint}>{t(key("description"))}</AppText>
    {!current ? <View accessibilityRole="progressbar" style={styles.row}><ActivityIndicator size="small" color={theme.brand} /><AppText style={styles.hint}>{t("owner:analytics.period.loading")}</AppText></View> : null}
    {current?.error ? <View style={styles.stack}><AppText accessibilityRole="alert" style={styles.error}>{current.error}</AppText><Action label={t("owner:analytics.actions.retry")} onPress={() => { setResult(null); setRetry(value => value + 1); }} /></View> : null}
    {data ? <>
      <View style={[styles.stack, styles.separator]}><AppText style={styles.hint}>{t(key("periodTotal"))}</AppText><AppText style={[styles.value, { fontSize: 21, color: data.totalIncome < 0 ? theme.danger : theme.text }]}>{money(data.totalIncome)}</AppText><AppText style={styles.eyebrow}>{t(key("bookingCount"), { count: data.bookings.totalCount })}</AppText></View>
      {!data.bookings.items.length ? <View style={styles.empty}><ReceiptText size={24} color={theme.muted} /><AppText style={styles.body}>{t(key("empty"))}</AppText><AppText style={styles.hint}>{t(key("emptyHint"))}</AppText></View>
        : data.bookings.items.map(booking => <CancellationBookingRow key={booking.id} booking={booking} onOpen={() => openBooking(booking)} />)}
      {data.bookings.totalPages > 1 ? <View pointerEvents={!current ? "none" : "auto"} style={!current ? styles.disabled : undefined}><Pagination label={t(key("title"))} page={data.bookings} onPage={setPage} /></View> : null}
    </> : null}
  </Sheet>;
}

function CancellationBookingRow({ booking, onOpen }: { booking: OwnerCancellationBooking; onOpen: () => void }) {
  const { t, i18n } = useTranslation(); const { theme, styles } = useAnalyticsStyles(); const [expanded, setExpanded] = useState(false);
  const date = useMemo(() => new Intl.DateTimeFormat(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" }), [i18n.resolvedLanguage]);
  return <View style={{ borderWidth: 0.5, borderColor: theme.border, borderRadius: 12, padding: 12, gap: 6 }}>
    <Pressable accessibilityRole="button" accessibilityLabel={t(key("openBookingAria"), { code: booking.bookingCode })} onPress={onOpen} style={({ pressed }) => [styles.row, { minHeight: 44 }, pressed && styles.pressed]}>
      <View style={styles.flex}><AppText style={styles.link}>{booking.bookingCode}</AppText><AppText style={styles.eyebrow}>{booking.vehicleName} · {booking.licensePlate}</AppText></View><ChevronRight size={16} color={theme.brand} />
    </Pressable>
    <AppText style={[styles.amount, { fontSize: 17, color: booking.totalIncome < 0 ? theme.danger : theme.text }]}>{money(booking.totalIncome)}</AppText>
    <AmountRows rows={([
      ["compensation", booking.compensation], ["walletSurcharge", booking.walletSurcharge],
      ["externalSurcharge", booking.externalSurcharge], ["adjustments", booking.adjustments],
    ] as const).filter(([, amount]) => amount !== 0).map(([name, amount]) => ({ label: t(key(name)), amount }))} />
    <Pressable accessibilityRole="button" accessibilityLabel={t(key("transactions"), { count: booking.transactions.length })} accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={({ pressed }) => [styles.between, styles.separator, { minHeight: 44 }, pressed && styles.pressed]}>
      <ReceiptText size={14} color={theme.muted} /><AppText style={[styles.hint, styles.flex]}>{t(key("transactions"), { count: booking.transactions.length })}</AppText>{expanded ? <ChevronUp size={14} color={theme.muted} /> : <ChevronDown size={14} color={theme.muted} />}
    </Pressable>
    {expanded ? <View style={styles.stack}>{booking.transactions.map((entry, index) => <View key={index} style={[styles.between, { alignItems: "flex-start", flexWrap: "wrap" }]}>
      <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 100 }}><AppText style={styles.hint}>{t(key(`types.${entry.type}`), { defaultValue: t(key("adjustments")) })}</AppText><AppText style={styles.eyebrow}>{date.format(new Date(entry.recordedAt))}</AppText></View>
      <AppText style={[styles.amount, { color: entry.amount < 0 ? theme.danger : theme.text }]}>{money(entry.amount)}</AppText>
    </View>)}</View> : null}
  </View>;
}
