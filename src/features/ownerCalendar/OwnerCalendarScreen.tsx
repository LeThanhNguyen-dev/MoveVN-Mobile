import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, BackHandler, Modal, Pressable, RefreshControl, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, RefreshCw, SlidersHorizontal } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import type { AuthUser } from "@/features/auth/types";
import { getApiErrorMessage } from "@/services/apiClient";
import { getFleetCalendar } from "./service";
import { calendarDays, calendarStates, dateShift, eventColors, eventKinds, eventsOnDay, instant, periodFor, shortDate, validDates, vietnamToday,
  type CalendarFilters, type CalendarVehicle, type FleetCalendar } from "./calendarModel";

type Props = { user: AuthUser; onBack: () => void; onOpenBooking: (id: number) => void; onOpenVehicle: (id: number) => void };
const DAY_WIDTH = 46, VEHICLE_WIDTH = 124, ROW_HEIGHT = 84;

export default function OwnerCalendarScreen({ user, onBack, onOpenBooking, onOpenVehicle }: Props) {
  const { theme } = useTheme(); const { t, i18n } = useTranslation();
  const [mode, setMode] = useState<"week" | "month">("week");
  const [filters, setFilters] = useState<CalendarFilters>(() => ({ ...periodFor("week", vietnamToday()), keyword: "", vehicleType: "", state: "", page: 1, pageSize: 10 }));
  const [draft, setDraft] = useState(filters); const [showFilters, setShowFilters] = useState(false); const [formError, setFormError] = useState("");
  const [data, setData] = useState<FleetCalendar | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [reload, setReload] = useState(0); const [selection, setSelection] = useState<{ vehicle: CalendarVehicle; day: string } | null>(null);
  const days = useMemo(() => calendarDays(filters.fromDate, filters.toDate), [filters.fromDate, filters.toDate]);
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { onBack(); return true; });
    return () => listener.remove();
  }, [onBack]);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(""); setData(null); setSelection(null);
    void getFleetCalendar(filters, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      const last = Math.max(1, Math.ceil(result.vehicles.totalCount / filters.pageSize));
      if (filters.page > last) { setFilters(value => ({ ...value, page: last })); return; }
      setData(result);
    }).catch(cause => { if (!controller.signal.aborted) setError(getApiErrorMessage(cause, t("owner:calendar.errors.load"))); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, reload, user.userId]);
  const panel = { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 14, gap: 12 } as const;
  const body = { color: theme.text, fontSize: 13, lineHeight: 20 } as const;
  const hint = { color: theme.muted, fontSize: 12, lineHeight: 19 } as const;
  const input = { minHeight: 46, color: theme.text, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, fontSize: 14 } as const;
  const button = (label: string, handler: () => void, selected = false, disabled = false) => <Pressable accessibilityRole="button"
    accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={handler}
    style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: selected ? theme.brand : theme.border,
      borderRadius: 10, backgroundColor: selected ? theme.brand : theme.surface, opacity: disabled ? 0.4 : 1 }}>
    <AppText style={{ color: selected ? theme.onBrand : theme.text, fontWeight: "600", fontSize: 12 }}>{label}</AppText></Pressable>;
  const time = (value: string) => new Date(instant(value)).toLocaleString(i18n.language === "en" ? "en-GB" : "vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });
  function changePeriod(direction: number) {
    const anchor = mode === "week" ? dateShift(filters.fromDate, direction * 7) : (() => {
      const date = new Date(filters.fromDate + "T00:00:00Z"); return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + direction, 1)).toISOString().slice(0, 10);
    })();
    const range = periodFor(mode, anchor);
    if (validDates(range.fromDate, range.toDate)) setFilters(value => ({ ...value, ...range, page: 1 }));
  }
  function applyFilters() {
    if (!validDates(draft.fromDate, draft.toDate) || draft.keyword.trim().length > 100) { setFormError(t("owner:calendar.errors.invalidDates")); return; }
    setFilters({ ...draft, keyword: draft.keyword.trim(), page: 1 }); setShowFilters(false); setFormError("");
  }
  const summary = data?.summary;
  const selectedEvents = selection ? eventsOnDay(selection.vehicle.events, selection.day) : [];
  return <View style={{ flex: 1, backgroundColor: theme.background }}>
    <View style={{ paddingHorizontal: 14, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10, borderBottomWidth: 1, borderBottomColor: theme.border }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("owner:calendar.backToOverview")} onPress={onBack} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><ArrowLeft color={theme.text} size={22} /></Pressable>
      <View style={{ flex: 1 }}><AppText display style={{ color: theme.text, fontWeight: "700", fontSize: 19 }}>{t("owner:calendar.header.title")}</AppText><AppText style={hint}>UTC+7 · {shortDate(filters.fromDate)} – {shortDate(filters.toDate)}</AppText></View>
      <Pressable accessibilityRole="button" accessibilityLabel={t("owner:calendar.actions.refresh")} onPress={() => setReload(value => value + 1)} style={{ padding: 12 }}><RefreshCw color={theme.brand} size={20} /></Pressable>
    </View>
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 32, gap: 14 }} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={() => setReload(value => value + 1)} tintColor={theme.brand} />}>
      <AppText style={hint}>{t("owner:calendar.header.description")}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["week", "month"] as const).map(value => <View key={value}>{button(t(`owner:calendar.period.${value}`), () => { setMode(value); setFilters(old => ({ ...old, ...periodFor(value, filters.fromDate), page: 1 })); }, mode === value)}</View>)}
        {button(t("owner:calendar.period.today"), () => setFilters(value => ({ ...value, ...periodFor(mode, vietnamToday()), page: 1 })))}
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:memberParity.calendar.filters")} onPress={() => { setDraft(filters); setFormError(""); setShowFilters(true); }} style={{ minHeight: 44, paddingHorizontal: 12, flexDirection: "row", gap: 7, alignItems: "center", borderRadius: 10, backgroundColor: theme.surface }}><SlidersHorizontal color={theme.brand} size={17} /><AppText style={body}>{t("mobile:memberParity.calendar.filters")}</AppText></Pressable>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("owner:calendar.period.previous")} onPress={() => changePeriod(-1)} style={{ padding: 12 }}><ChevronLeft color={theme.brand} /></Pressable>
        <AppText style={{ ...body, fontWeight: "700" }}>{filters.fromDate} → {filters.toDate}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t("owner:calendar.period.next")} onPress={() => changePeriod(1)} style={{ padding: 12 }}><ChevronRight color={theme.brand} /></Pressable>
      </View>
      {loading && <View accessibilityRole="progressbar" style={panel}><ActivityIndicator color={theme.brand} /><AppText style={hint}>{t("owner:calendar.errors.loading")}</AppText></View>}
      {error ? <View style={panel}><AppText accessibilityRole="alert" style={{ ...body, color: theme.danger }}>{error}</AppText>{button(t("owner:calendar.actions.retry"), () => setReload(value => value + 1))}</View> : null}
      {summary && <View style={panel}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>{(["available", "rented", "blocked", "overdue", "pickups", "returns"] as const).map(key => <View key={key} style={{ width: "45%", gap: 5 }}><AppText style={hint}>{t(`owner:calendar.summary.${key}`)}</AppText><AppText display style={{ color: key === "overdue" && summary.overdue > 0 ? theme.danger : theme.text, fontSize: 22, fontWeight: "700" }}>{summary[key === "pickups" ? "pickupsNext24Hours" : key === "returns" ? "returnsNext24Hours" : key]}</AppText></View>)}</View>
        <AppText style={hint}>{t("owner:calendar.summary.vehicles", { count: summary.vehicles, time: time(data!.generatedAt) })}</AppText>
      </View>}
      {data && (data.vehicles.items.length ? <View style={{ ...panel, padding: 0, overflow: "hidden" }}>
        <AppText style={{ ...hint, padding: 12 }}>{t("owner:calendar.grid.description")}</AppText>
        <View style={{ flexDirection: "row" }}>
          <View style={{ width: VEHICLE_WIDTH, backgroundColor: theme.surface }}><View style={{ height: 40, justifyContent: "center", paddingHorizontal: 10 }}><AppText style={hint}>{t("owner:calendar.grid.vehicleColumn")}</AppText></View>
            {data.vehicles.items.map(vehicle => <Pressable key={vehicle.vehicleId} accessibilityRole="button" accessibilityLabel={t("mobile:memberParity.calendar.vehicle", { plate: vehicle.licensePlate })} onPress={() => onOpenVehicle(vehicle.vehicleId)}
              style={{ height: ROW_HEIGHT, padding: 10, gap: 4, borderTopWidth: 1, borderTopColor: theme.border, justifyContent: "center" }}>
              <AppText numberOfLines={1} style={{ ...body, fontWeight: "700" }}>{vehicle.licensePlate}</AppText><AppText numberOfLines={1} style={hint}>{vehicle.name}</AppText><AppText numberOfLines={1} style={{ ...hint, color: theme.brand }}>{t(`owner:calendar.states.${vehicle.nowState}`)}</AppText>
            </Pressable>)}
          </View>
          <ScrollView horizontal accessibilityLabel={t("owner:calendar.grid.regionAria")} style={{ flex: 1 }} showsHorizontalScrollIndicator>
            <View><View style={{ height: 40, flexDirection: "row" }}>{days.map(day => <View key={day} style={{ width: DAY_WIDTH, alignItems: "center", justifyContent: "center", backgroundColor: day === vietnamToday() ? theme.brand : theme.background }}><AppText style={{ fontSize: 11, color: day === vietnamToday() ? theme.onBrand : theme.text }}>{shortDate(day)}</AppText></View>)}</View>
              {data.vehicles.items.map(vehicle => <View key={vehicle.vehicleId} style={{ height: ROW_HEIGHT, flexDirection: "row" }}>{days.map(day => {
                const events = eventsOnDay(vehicle.events, day);
                return <Pressable key={day} accessibilityRole="button" accessibilityLabel={t("owner:calendar.grid.cellAria", { plate: vehicle.licensePlate, day, count: events.length })}
                  onPress={() => setSelection({ vehicle, day })} style={{ width: DAY_WIDTH, padding: 4, borderTopWidth: 1, borderLeftWidth: 1, borderColor: theme.border, justifyContent: "center", gap: 5 }}>
                  {events.slice(0, 3).map(event => <View key={event.id} style={{ height: 8, borderRadius: 3, backgroundColor: eventColors[event.kind] }} />)}
                  <AppText style={{ fontSize: 10, color: theme.muted, textAlign: "center" }}>{events.length || "·"}</AppText>
                </Pressable>;
              })}</View>)}
            </View>
          </ScrollView>
        </View>
      </View> : <View style={panel}><CalendarDays color={theme.brand} /><AppText style={{ ...body, fontWeight: "700" }}>{t("owner:calendar.grid.emptyTitle")}</AppText><AppText style={hint}>{t("owner:calendar.grid.emptyDescription")}</AppText></View>)}
      {data && <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:memberParity.calendar.previousPage")} disabled={filters.page <= 1} onPress={() => setFilters(value => ({ ...value, page: value.page - 1 }))} style={{ padding: 12, opacity: filters.page <= 1 ? 0.35 : 1 }}><ChevronLeft color={theme.brand} /></Pressable>
        <AppText style={hint}>{t("mobile:memberParity.calendar.page", { page: filters.page, total: Math.max(1, data.vehicles.totalPages) })}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:memberParity.calendar.nextPage")} disabled={filters.page >= data.vehicles.totalPages} onPress={() => setFilters(value => ({ ...value, page: value.page + 1 }))} style={{ padding: 12, opacity: filters.page >= data.vehicles.totalPages ? 0.35 : 1 }}><ChevronRight color={theme.brand} /></Pressable>
      </View>}
      <View style={panel}><AppText style={{ ...body, fontWeight: "700" }}>{t("mobile:memberParity.calendar.legend")}</AppText><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{eventKinds.map(kind => <View key={kind} style={{ flexDirection: "row", gap: 6, alignItems: "center" }}><View style={{ height: 8, width: 8, borderRadius: 4, backgroundColor: eventColors[kind] }} /><AppText style={hint}>{t(`owner:calendar.events.${kind}`)}</AppText></View>)}</View><AppText style={hint}>{t("owner:calendar.footer", { minutes: data?.turnaroundMinutes ?? 60 })}</AppText></View>
    </ScrollView>
    <Modal visible={showFilters} animationType="slide" onRequestClose={() => setShowFilters(false)}><SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}><ScrollView contentContainerStyle={{ padding: 18, gap: 14 }} keyboardShouldPersistTaps="handled">
      <AppText display style={{ ...body, fontSize: 20, fontWeight: "700" }}>{t("mobile:memberParity.calendar.filters")}</AppText>
      <AppText style={hint}>{t("owner:calendar.filter.search")}</AppText><TextInput accessibilityLabel={t("owner:calendar.filter.search")} value={draft.keyword} onChangeText={keyword => setDraft(value => ({ ...value, keyword }))} maxLength={100} placeholder={t("owner:calendar.filter.searchPlaceholder")} placeholderTextColor={theme.muted} style={input} />
      <AppText style={hint}>{t("mobile:memberParity.calendar.dateHint")}</AppText>
      {(["fromDate", "toDate"] as const).map(field => <View key={field} style={{ gap: 6 }}><AppText style={hint}>{t(`owner:calendar.filter.${field}`)}</AppText><TextInput accessibilityLabel={t(`owner:calendar.filter.${field}`)} value={draft[field]} autoCapitalize="none" maxLength={10} onChangeText={value => setDraft(old => ({ ...old, [field]: value }))} style={input} /></View>)}
      <AppText style={hint}>{t("owner:calendar.filter.vehicleType")}</AppText><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{["", "Car", "Motorbike"].map(type => <View key={type}>{button(t(`owner:calendar.filter.${type === "Car" ? "car" : type === "Motorbike" ? "motorbike" : "all"}`), () => setDraft(value => ({ ...value, vehicleType: type })), draft.vehicleType === type)}</View>)}</View>
      <AppText style={hint}>{t("owner:calendar.summary.statusFilter")}</AppText><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{["", ...calendarStates].map(state => <View key={state}>{button(t(state ? `owner:calendar.states.${state}` : "owner:calendar.filter.all"), () => setDraft(value => ({ ...value, state })), draft.state === state)}</View>)}</View>
      {formError ? <AppText accessibilityRole="alert" style={{ ...body, color: theme.danger }}>{formError}</AppText> : null}
      {button(t("owner:calendar.filter.apply"), applyFilters, true)}
      {button(t("mobile:memberParity.calendar.clear"), () => setDraft({ ...filters, ...periodFor(mode, vietnamToday()), keyword: "", state: "", vehicleType: "", page: 1 }))}
      {button(t("mobile:memberParity.calendar.close"), () => setShowFilters(false))}
    </ScrollView></SafeAreaView></Modal>
    <Modal visible={selection !== null} animationType="slide" onRequestClose={() => setSelection(null)}><SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}><ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
      <AppText display style={{ ...body, fontSize: 19, fontWeight: "700" }}>{selection?.vehicle.licensePlate} · {selection ? shortDate(selection.day) : ""}</AppText>
      {selectedEvents.map(event => <View key={event.id} style={{ ...panel, borderLeftWidth: 4, borderLeftColor: eventColors[event.kind] }}>
        <AppText style={{ ...body, fontWeight: "700" }}>{t(`owner:calendar.events.${event.kind}`)} · {event.bookingCode ?? event.label}</AppText>
        <AppText style={body}>{time(event.startAt)} → {time(event.endAt)}</AppText>
        {event.estimatedReturn && <AppText style={hint}>{t(event.kind === "Finished" ? "owner:calendar.detail.noActualReturn" : "owner:calendar.detail.estimatedReturn")}</AppText>}
        {event.bookingStatus && <AppText style={hint}>{t(`mobile:ownerAnalytics.details.bookingStatus.${event.bookingStatus}`, { defaultValue: event.bookingStatus })}</AppText>}
        {event.bookingId ? button(t("owner:calendar.detail.openBooking", { code: event.bookingCode ?? event.bookingId }), () => { setSelection(null); onOpenBooking(event.bookingId!); }) : null}
      </View>)}
      {!selectedEvents.length && <AppText style={body}>{t("owner:calendar.detail.empty")}</AppText>}
      <AppText style={hint}>{t("owner:calendar.detail.endTimeNote")}</AppText>
      {button(t("owner:calendar.detail.close"), () => setSelection(null))}
    </ScrollView></SafeAreaView></Modal>
  </View>;
}
