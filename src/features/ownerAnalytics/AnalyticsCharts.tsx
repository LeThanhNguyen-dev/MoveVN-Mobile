import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { ArrowLeftRight, CalendarCheck, ChevronDown, ChevronRight, ChevronUp, Wallet, XCircle } from "lucide-react-native";
import AppText from "@/components/AppText";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { Theme } from "@/theme/tokens";
import { AmountRows, Panel, useAnalyticsStyles } from "./AnalyticsUi";
import { amountText, chartDomain, ownerIncome, revenueChannels, trendValue, type TrendMetric } from "./financials";
import { comparison, money, number, shortDate, type AnalyticsFilters, type OwnerAnalytics } from "./types";

const key = (name: string) => `mobile:ownerAnalytics.finance.${name}`;

export function IncomeSummary({ report, onCancellations }: { report: OwnerAnalytics; onCancellations: () => void }) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles(); const [expanded, setExpanded] = useState(false);
  const card = useMemo(() => incomeStyles(theme), [theme]);
  const { revenue, cancellationIncome } = report.summary;
  const total = ownerIncome(report.summary); const previous = ownerIncome(report.previousSummary);
  const channels = revenue ? revenueChannels(revenue) : undefined;
  const sources = [
    { name: "wallet", icon: Wallet, amount: channels?.wallet, color: theme.brand, rows: [
      { label: t(key("walletRental")), amount: channels?.walletRental },
      { label: t(key("walletSurcharge")), amount: revenue?.walletSurcharge },
    ] },
    { name: "direct", icon: ArrowLeftRight, amount: revenue?.direct, color: theme.success, rows: [
      { label: t(key("directRental")), amount: revenue?.directRental },
      { label: t(key("externalSurcharge")), amount: revenue?.externalSurcharge },
    ] },
  ];
  return <View style={{ gap: 12 }}>
    <View style={card.surface} testID="owner-income-summary">
      <View style={styles.between}><AppText style={[card.label, styles.flex]}>{t("owner:analytics.income.ownerTotal")}</AppText><Wallet size={17} color={theme.brand} /></View>
      <AppText adjustsFontSizeToFit minimumFontScale={0.65} numberOfLines={1} style={card.total}>{amountText(total)}</AppText>
      <AppText style={card.note}>{t("owner:analytics.income.ownerFormula")}</AppText>
      {total !== undefined && previous !== undefined ? <IncomeComparison current={total} previous={previous} /> : null}
      <AppText style={styles.eyebrow}>{t("mobile:ownerAnalytics.comparisonPeriod", { from: shortDate(report.comparisonPeriod.fromDate), to: shortDate(report.comparisonPeriod.toDate) })}</AppText>
      {total === undefined ? <AppText style={card.note}>{t("owner:analytics.income.unavailable")}</AppText> : null}
      {!revenue ? <AppText style={card.note}>{t(key("missingRevenue"))}</AppText> : null}
      <View style={card.source}>
        <CalendarCheck size={16} color={theme.brand} /><View style={styles.flex}><AppText style={card.sourceLabel}>{t("owner:analytics.income.completedTrips")}</AppText><AppText style={card.sourceValue}>{amountText(revenue?.afterFee)}</AppText><AppText style={card.note}>{t("owner:analytics.income.completedShort")}</AppText></View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t("owner:analytics.income.viewCancellations")} onPress={onCancellations} style={({ pressed }) => [card.source, pressed && styles.pressed]}>
        <XCircle size={16} color={theme.brand} /><View style={styles.flex}><AppText style={card.sourceLabel}>{t("owner:analytics.income.cancellations")}</AppText><AppText style={[card.sourceValue, cancellationIncome != null && cancellationIncome < 0 && { color: theme.danger }]}>{amountText(cancellationIncome)}</AppText><AppText style={card.sourceLink}>{t("owner:analytics.income.viewCancellations")}</AppText></View><ChevronRight size={16} color={theme.brand} />
      </Pressable>
      <View style={card.channels}>{sources.map(({ name, icon: Icon, amount }, index) => <View key={name} style={[card.channel, index === 0 && card.channelDivider]}>
        <View style={[styles.row, { gap: 5 }]}><Icon size={13} color={theme.muted} /><AppText style={[card.channelLabel, styles.flex]}>{t(key(name))}</AppText></View>
        <AppText style={card.channelValue}>{amountText(amount)}</AppText>
      </View>)}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={t(key("channelDetails"))} accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={({ pressed }) => [card.details, pressed && styles.pressed]}>
        <AppText style={card.detailsText}>{t(key("channelDetails"))}</AppText>{expanded ? <ChevronUp size={15} color={theme.brand} /> : <ChevronDown size={15} color={theme.brand} />}
      </Pressable>
    </View>
    {expanded ? <Panel title={t("owner:analytics.income.allocation")} hint={t(key("incomeFormula"))}>
      <AmountRows rows={sources.flatMap(source => source.rows)} /><View style={styles.separator}><AmountRows rows={[{ label: t(key("fee")), amount: revenue?.platformFee }]} /><AppText style={styles.hint}>{t(key("feeIncluded"))}</AppText></View>
      <AppText style={styles.hint}>{t(key("incomeScope"))}</AppText><AppText style={styles.hint}>{t("owner:analytics.income.cancellationHint")}</AppText>
    </Panel> : null}
  </View>;
}

function IncomeComparison({ current, previous }: { current: number; previous: number }) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const direction = current > previous ? "up" : current < previous ? "down" : "flat";
  const color = direction === "up" ? theme.success : direction === "down" ? theme.danger : theme.muted;
  const rising = [[2, 21], [14, 15], [25, 18], [37, 9], [48, 12], [61, 5], [72, 3]] as const;
  const points = direction === "flat" ? "2,12 72,12" : rising.map(([x, y]) => `${x},${direction === "down" ? 24 - y : y}`).join(" ");
  return <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
    <AppText style={[styles.hint, { color, fontSize: 11, fontWeight: "600", flexShrink: 1 }]}>{comparison(current, previous)}</AppText>
    <Svg testID="owner-income-comparison" width={74} height={24} viewBox="0 0 74 24" accessibilityRole="image" accessibilityLabel={`${t("owner:analytics.income.comparisonLine", { previous: money(previous), current: money(current) })}. ${t("owner:analytics.income.comparisonLineHint")}`}>
      <Polyline points={points} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </View>;
}

export function TrendChart({ report, granularity, onGranularityChange }: {
  report: OwnerAnalytics; granularity: AnalyticsFilters["granularity"]; onGranularityChange: (value: AnalyticsFilters["granularity"]) => void;
}) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const [metric, setMetric] = useState<TrendMetric>("revenue"); const [active, setActive] = useState<string | null>(null); const [availableWidth, setAvailableWidth] = useState(288);
  const points = report.trend;
  const metrics: { key: TrendMetric; label: string }[] = [
    { key: "revenue", label: t(key("incomeTitle")) },
    { key: "confirmedBookings", label: t("owner:analytics.metrics.confirmedBookings") },
    { key: "completedTrips", label: t("owner:analytics.metrics.completedTrips") },
    { key: "walletIncome", label: t("owner:analytics.metrics.walletIncome") },
  ];
  const values = points.map(point => trendValue(point, metric));
  const { min, max } = chartDomain(values.filter((value): value is number => value !== null));
  const selectedIndex = active ? points.findIndex(point => point.period === active) : -1;
  const total = values.some(value => value === null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const selected = selectedIndex >= 0 ? points[selectedIndex] : undefined;
  const selectedValue = selected ? values[selectedIndex] : total;
  const isMoney = metric === "revenue" || metric === "walletIncome";
  const format = (value: number | null | undefined) => value == null ? "—" : isMoney ? money(value) : number(value);
  const compact = (value: number) => new Intl.NumberFormat(getFormatLocale(), { notation: "compact", maximumFractionDigits: 1 }).format(value);
  const width = Math.max(availableWidth, 48 + points.length * 40); const plotHeight = 112;
  const columnWidth = (width - 48) / Math.max(points.length, 1);
  const y = (value: number) => 10 + (max - value) / (max - min) * plotHeight;
  const ticks = [...new Set([min, 0, max])];
  return <Panel title={t(key("trendTitle"))}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{metrics.map(item => <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.trend.chartAria", { metric: item.label.toLowerCase() })} accessibilityState={{ selected: metric === item.key }}
      onPress={() => { setMetric(item.key); setActive(null); }} style={({ pressed }) => [styles.chip, metric === item.key && { backgroundColor: theme.brandSoft }, pressed && styles.pressed]}><AppText style={[styles.chipText, metric === item.key && { color: theme.brand }]}>{item.label}</AppText></Pressable>)}</ScrollView>
    <View style={styles.between}><View style={styles.flex}><AppText style={styles.hint}>{selected?.label ?? t("owner:analytics.trend.allPeriod")}</AppText><AppText style={styles.value}>{format(selectedValue)}</AppText></View>
      {active ? <Pressable accessibilityRole="button" accessibilityLabel={t("owner:analytics.trend.allPeriod")} onPress={() => setActive(null)} style={styles.button}><AppText style={styles.link}>{t("owner:analytics.trend.allPeriod")}</AppText></Pressable> : null}</View>
    <View style={[styles.segment, { alignSelf: "stretch" }]}>{(["day", "week", "month"] as const).map(unit => <Pressable key={unit} accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.granularity.groupAria", { unit: t(`mobile:ownerAnalytics.granularity.${unit}`).toLowerCase() })} accessibilityState={{ selected: unit === granularity }}
      onPress={() => { setActive(null); onGranularityChange(unit); }} style={({ pressed }) => [styles.segmentItem, { minWidth: 0, minHeight: 40 }, unit === granularity && styles.segmentActive, pressed && styles.pressed]}><AppText numberOfLines={1} style={[styles.chipText, unit === granularity && { color: theme.brand }]}>{t(`mobile:ownerAnalytics.granularity.${unit}`)}</AppText></Pressable>)}</View>
    <View onLayout={event => { const measured = event.nativeEvent.layout.width; if (measured > 0 && Math.abs(measured - availableWidth) > 1) setAvailableWidth(measured); }}>
    {!points.length ? <AppText style={styles.hint}>{t(key("emptyChart"))}</AppText> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 4 }}>
      <View style={{ width, height: 178 }}><Svg width={width} height={178} accessible={false}>
        {ticks.map(tick => <Line key={`line-${tick}`} x1={48} x2={width} y1={y(tick)} y2={y(tick)} stroke={theme.border} strokeDasharray={tick === 0 ? undefined : "3 5"} strokeWidth={tick === 0 ? 1 : 0.5} />)}
        {ticks.map(tick => <SvgText key={`tick-${tick}`} x={42} y={y(tick) + 4} fill={theme.muted} fontSize={10} textAnchor="end">{compact(tick)}</SvgText>)}
        {points.map((point, index) => { const value = values[index]; const x = 48 + index * columnWidth + (columnWidth - 24) / 2;
          return <Rect key={point.period} x={x} y={value == null ? y(0) : Math.min(y(value), y(0))} width={24} height={value == null ? 0 : Math.max(value === 0 ? 0 : 1, Math.abs(y(value) - y(0)))} rx={5}
            fill={value != null && value < 0 ? theme.danger : theme.brand} opacity={!active || active === point.period ? 1 : 0.35} />;
        })}
      </Svg><View style={{ position: "absolute", top: 0, bottom: 0, left: 48, flexDirection: "row" }}>{points.map((point, index) => <Pressable key={point.period} accessibilityRole="button" accessibilityLabel={`${point.label}: ${format(values[index])}`} accessibilityState={{ selected: point.period === active }} onPress={() => setActive(point.period)}
        style={{ width: columnWidth, alignItems: "center", justifyContent: "flex-end" }}><View style={{ minHeight: 44, width: columnWidth, paddingHorizontal: 2, justifyContent: "center", borderRadius: 8, backgroundColor: point.period === active ? theme.brandSoft : undefined }}><AppText numberOfLines={2} style={[styles.eyebrow, { textAlign: "center" }]}>{point.label}</AppText></View></Pressable>)}</View></View>
    </ScrollView>}</View>
    <AppText style={styles.eyebrow}>{t("mobile:ownerAnalytics.trend.hint")}</AppText>
    {values.some(value => value === null) ? <AppText style={styles.hint}>{t(key("missingRevenue"))}</AppText> : null}
  </Panel>;
}

export function MoneyComposition({ title, hint, slices }: { title: string; hint?: string; slices: { label: string; amount: number; color: string }[] }) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const signed = slices.some(slice => slice.amount < 0); const total = slices.reduce((sum, slice) => sum + slice.amount, 0);
  let cursor = 0; const radius = 50; const circumference = Math.PI * 2 * radius;
  return <Panel title={title} hint={hint}>
    {!slices.some(slice => slice.amount !== 0) ? <AppText style={styles.hint}>{t(key("emptyChart"))}</AppText> : signed ? <>
      <AmountRows rows={slices} /><AppText style={styles.hint}>{t(key("signedComposition"))}</AppText>
    </> : <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      <View accessibilityRole="image" accessibilityLabel={slices.map(slice => `${slice.label}: ${money(slice.amount)}`).join("; ")}>
        <Svg width={108} height={108} viewBox="0 0 142 142" accessible={false}>
          <Circle cx={71} cy={71} r={radius} stroke={theme.border} strokeWidth={18} fill="none" />
          {slices.filter(slice => slice.amount > 0).map(slice => { const length = slice.amount / total * circumference; const offset = cursor; cursor += length;
            return <Circle key={slice.label} cx={71} cy={71} r={radius} fill="none" stroke={slice.color} strokeWidth={18} strokeDasharray={`${length} ${circumference}`} strokeDashoffset={-offset} rotation={-90} origin="71,71" />;
          })}
          <SvgText x={71} y={77} textAnchor="middle" fill={theme.text} fontWeight="700" fontSize={17}>100%</SvgText>
        </Svg>
      </View>
      <View style={[styles.flex, { gap: 10 }]}>{slices.map(slice => <View key={slice.label} style={{ gap: 2 }}><View style={[styles.row, { gap: 6 }]}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: slice.color }} /><AppText style={[styles.eyebrow, styles.flex]}>{slice.label}</AppText></View><AppText style={[styles.amount, { paddingLeft: 12 }]}>{money(slice.amount)}</AppText></View>)}</View>
    </View>}
  </Panel>;
}

const incomeStyles = (theme: Theme) => StyleSheet.create({
  surface: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.brandBorder, borderRadius: 20, padding: 16, paddingBottom: 2, gap: 8, overflow: "hidden" },
  label: { color: theme.muted, fontSize: 12, lineHeight: 18, fontWeight: "600" },
  total: { color: theme.text, fontSize: 27, lineHeight: 36, fontWeight: "800", fontVariant: ["tabular-nums"] },
  note: { color: theme.muted, fontSize: 11, lineHeight: 17 },
  source: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 64, paddingTop: 12, paddingBottom: 5, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
  sourceLabel: { color: theme.muted, fontSize: 11, lineHeight: 18 },
  sourceValue: { color: theme.text, fontSize: 18, lineHeight: 27, fontWeight: "700", fontVariant: ["tabular-nums"] },
  sourceLink: { color: theme.brand, fontSize: 11, lineHeight: 20, fontWeight: "600" },
  channels: { flexDirection: "row", paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
  channel: { flex: 1, gap: 5, paddingHorizontal: 12 },
  channelDivider: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: theme.divider },
  channelLabel: { color: theme.muted, fontSize: 10, lineHeight: 16 },
  channelValue: { color: theme.text, fontSize: 14, lineHeight: 22, fontWeight: "700", fontVariant: ["tabular-nums"] },
  details: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  detailsText: { color: theme.brand, fontSize: 11, lineHeight: 18, fontWeight: "600" },
});

export function CashCharts({ report }: { report: OwnerAnalytics }) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles(); const revenue = report.summary.revenue;
  const colors = [theme.brand, "#38BDF8", theme.success, "#D69A16"] as const;
  const slices = revenue ? [
    { label: t(key("walletRental")), amount: revenueChannels(revenue).walletRental, color: colors[0] },
    { label: t(key("walletSurcharge")), amount: revenue.walletSurcharge, color: colors[1] },
    { label: t(key("directRental")), amount: revenue.directRental, color: colors[2] },
    { label: t(key("externalSurcharge")), amount: revenue.externalSurcharge, color: colors[3] },
  ] : [];
  const vehicles = report.topIncomeVehicles.slice(0, 5).flatMap(vehicle => vehicle.revenue ? [{ ...vehicle, channels: [revenueChannels(vehicle.revenue).wallet, vehicle.revenue.direct] as const }] : []);
  const { min, max } = chartDomain(vehicles.flatMap(vehicle => [vehicle.channels.reduce((sum, value) => sum + Math.min(0, value), 0), vehicle.channels.reduce((sum, value) => sum + Math.max(0, value), 0)]));
  const x = (value: number) => (value - min) / (max - min) * 290;
  return <>
    <MoneyComposition title={t(key("composition"))} hint={t(key("compositionHint"))} slices={slices} />
    <Panel title={t(key("vehicleRevenue"))} hint={t(key("vehicleRevenueHint"))}>
      {!vehicles.length ? <AppText style={styles.hint}>{t(key("emptyChart"))}</AppText> : vehicles.map(vehicle => <View key={vehicle.vehicleId} style={styles.stack}>
        <View style={styles.between}><View style={styles.flex}><AppText style={styles.body}>{vehicle.name}</AppText><AppText style={styles.hint}>{vehicle.licensePlate}</AppText></View><AppText style={styles.amount}>{amountText(vehicle.revenue?.afterFee)}</AppText></View>
        <Svg width="100%" height={16} viewBox="0 0 290 16" accessibilityRole="image" accessibilityLabel={`${vehicle.name}: ${t(key("wallet"))} ${money(vehicle.channels[0])}; ${t(key("direct"))} ${money(vehicle.channels[1])}`}>
          <Rect x={0} y={1} width={290} height={14} rx={4} fill={theme.surfaceAlt} />
          {vehicle.channels.map((amount, index) => { const before = vehicle.channels.slice(0, index).reduce((sum, value) => Math.sign(value) === Math.sign(amount) ? sum + value : sum, 0);
            return <Rect key={index} x={x(Math.min(before, before + amount))} y={1} width={Math.abs(amount) / (max - min) * 290} height={14} fill={index === 0 ? colors[0] : colors[2]} />;
          })}
          {min < 0 ? <Line x1={x(0)} x2={x(0)} y1={0} y2={16} stroke={theme.text} strokeWidth={1} /> : null}
        </Svg>
        <View style={styles.grid}>{vehicle.channels.map((amount, index) => <View key={index} style={{ flex: 1, minWidth: 110 }}><AppText style={[styles.hint, { color: index === 0 ? colors[0] : colors[2] }]}>{t(key(index === 0 ? "wallet" : "direct"))}</AppText><AppText style={styles.body}>{money(amount)}</AppText></View>)}</View>
      </View>)}
    </Panel>
  </>;
}
