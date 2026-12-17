import { useEffect, useRef, useState } from "react";
import type { ElementRef } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Search,
} from "lucide-react-native";
import i18n from "@/i18n";
import { useTheme } from "@/theme/useTheme";
import type { BookingListRequest } from "../types";
import { BOOKING_STATUS_FILTERS } from "../constants";

export type BookingDateBasis = NonNullable<BookingListRequest["dateBasis"]>;
export type SearchFilters = {
  keyword: string;
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
  dateBasis: BookingDateBasis;
  vehicleType: string;
  depositStatus: string;
};

export const EMPTY_SEARCH: SearchFilters = {
  keyword: "", fromDate: "", fromTime: "00:00", toDate: "", toTime: "23:59",
  dateBasis: "RentalPeriod", vehicleType: "", depositStatus: "",
};

export const DATE_BASES: BookingDateBasis[] = [
  "RentalPeriod", "ScheduledPickup", "ScheduledReturn", "RecordedRental", "PickupConfirmed", "ActualReturn", "Created",
];

type Option = { value: string; label: string };
type SelectorProps = {
  label: string;
  value: string;
  placeholder?: string;
  options: Option[];
  expanded: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
  compact?: boolean;
  menuPlacement?: "above" | "below";
  renderMenu?: boolean;
};

function Selector({ label, value, placeholder, options, expanded, onToggle, onSelect, compact, menuPlacement = "below", renderMenu = true }: SelectorProps) {
  const { theme } = useTheme();
  const selected = options.find(option => option.value === value);
  // Regular filter menus stay in the layout flow. This lets the sheet's outer
  // ScrollView grow and scroll instead of clipping an absolutely positioned
  // menu behind the next field. Time selectors opt out and render their own
  // compact grid below the time row.
  return <View style={{ gap: 5, flex: 1, minWidth: 0 }}>
    {label ? <Text style={{ color: theme.muted, fontSize: 10, fontWeight: "600" }}>{label}</Text> : null}
    <Pressable accessibilityRole="button" accessibilityLabel={label || placeholder}
      accessibilityValue={{ text: selected?.label || placeholder }} accessibilityState={{ expanded }} onPress={onToggle}
      style={{ minHeight: compact ? 38 : 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 11,
        borderRadius: 11, borderWidth: 1, borderColor: expanded ? theme.brand : theme.border, backgroundColor: theme.input }}>
      <Text numberOfLines={1} style={{ flex: 1, color: selected ? theme.text : theme.faint, fontSize: compact ? 11 : 12, fontWeight: selected ? "600" : "400" }}>
        {selected?.label || placeholder}
      </Text>
      <ChevronDown color={expanded ? theme.brand : theme.muted} size={15} strokeWidth={2.2} />
    </Pressable>
    {expanded && renderMenu ? <View pointerEvents="auto" style={{ height: Math.min(216, Math.max(38, options.length * 38)),
      overflow: "hidden", borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface,
      shadowColor: theme.shadow, shadowOpacity: 0.12, shadowRadius: 8, elevation: 3 }}>
      <ScrollView style={{ flex: 1 }} nestedScrollEnabled removeClippedSubviews={false} keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={options.length > 5}>
        {options.map(option => {
          const active = option.value === value;
          return <Pressable key={option.value || "all"} accessibilityRole="button" accessibilityState={{ selected: active }}
            onPress={() => onSelect(option.value)} style={{ minHeight: 38, paddingHorizontal: 11, flexDirection: "row", alignItems: "center", gap: 8,
              backgroundColor: active ? theme.brandSoft : "transparent", borderBottomWidth: 1, borderBottomColor: theme.border }}>
            <Text numberOfLines={1} style={{ flex: 1, color: active ? theme.brand : theme.text, fontSize: 11.5, fontWeight: active ? "700" : "500" }}>{option.label}</Text>
            {active ? <Check color={theme.brand} size={14} strokeWidth={2.5} /> : null}
          </Pressable>;
        })}
      </ScrollView>
    </View> : null}
  </View>;
}

function todayInVietnam() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
}

function pad(value: number) { return String(value).padStart(2, "0"); }
function dateLabel(value: string, locale: string) {
  if (!value) return "";
  const [year = 1970, month = 1, day = 1] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day)));
}

function DateTimePickerSheet({ visible, value, label, defaultTime, min, max, onClose, onChange }: {
  visible: boolean;
  value: string;
  label: string;
  defaultTime: "00:00" | "23:59";
  min?: string;
  max?: string;
  onClose: () => void;
  onChange: (value: string) => void;
}) {
  const { theme } = useTheme();
  const { t, i18n: currentI18n } = useTranslation();
  const locale = currentI18n.resolvedLanguage?.startsWith("en") ? "en-US" : "vi-VN";
  const [date, setDate] = useState("");
  const [time, setTime] = useState<string>(defaultTime);
  const [month, setMonth] = useState({ year: 2000, month: 0 });
  const [openTimeSelect, setOpenTimeSelect] = useState("");

  useEffect(() => {
    if (!visible) return;
    const initialDate = value.slice(0, 10) || min?.slice(0, 10) || max?.slice(0, 10) || todayInVietnam();
    const [year = 2000, monthNumber = 1] = initialDate.split("-").map(Number);
    setDate(value.slice(0, 10));
    setTime(value.slice(11, 16) || defaultTime);
    setMonth({ year, month: monthNumber - 1 });
    setOpenTimeSelect("");
  }, [visible, value, defaultTime, min, max]);

  const startWeekday = (new Date(Date.UTC(month.year, month.month, 1)).getUTCDay() + 6) % 7;
  const dayCount = new Date(Date.UTC(month.year, month.month + 1, 0)).getUTCDate();
  const days = Array.from({ length: startWeekday + dayCount }, (_, index) => index < startWeekday ? "" : String(index - startWeekday + 1));
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(2026, 0, 5 + index))));
  const selectedAt = date ? `${date}T${time}` : "";
  const invalidRange = Boolean(selectedAt && (min && selectedAt < min || max && selectedAt > max));
  const monthOptions = Array.from({ length: 12 }, (_, monthIndex) => ({
    value: String(monthIndex),
    label: new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, monthIndex, 1))),
  }));
  const currentYear = Number(todayInVietnam().slice(0, 4));
  const yearOptions = Array.from({ length: 21 }, (_, index) => currentYear - 10 + index).map(year => ({ value: String(year), label: String(year) }));
  const hourOptions = Array.from({ length: 24 }, (_, hour) => ({ value: pad(hour), label: pad(hour) }));
  const minuteOptions = Array.from({ length: 60 }, (_, minute) => ({ value: pad(minute), label: pad(minute) }));
  const timeOptions = openTimeSelect === "hour" ? hourOptions : minuteOptions;
  const timeLabel = openTimeSelect === "hour"
    ? t("mobile:bookingList.search.datePicker.hour")
    : t("mobile:bookingList.search.datePicker.minute");

  function moveMonth(delta: number) {
    const next = new Date(Date.UTC(month.year, month.month + delta, 1));
    setMonth({ year: next.getUTCFullYear(), month: next.getUTCMonth() });
  }

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={{ flex: 1, justifyContent: "center", padding: 18, backgroundColor: theme.overlay, position: "relative" }}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("common:closeAction")} onPress={onClose} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
      <View style={{ backgroundColor: theme.background, borderColor: theme.border, borderWidth: 1, borderRadius: 20, padding: 16,
        maxHeight: "92%", shadowColor: theme.shadow, shadowOpacity: 0.18, shadowRadius: 22, elevation: 8 }}>
        <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 14, paddingBottom: 2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: theme.text, fontSize: 15, fontWeight: "700" }}>{label}</Text>
            <Text style={{ color: theme.muted, fontSize: 10.5 }}>{t("mobile:bookingList.search.datePicker.hint")}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7, backgroundColor: theme.brandSoft }}>
            <Clock3 color={theme.brand} size={13} /><Text style={{ color: theme.brand, fontSize: 11, fontWeight: "700" }}>{time}</Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:bookingList.search.datePicker.previousMonth")} onPress={() => moveMonth(-1)}
            style={{ width: 32, height: 36, borderRadius: 10, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}>
            <ChevronLeft color={theme.text} size={16} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Selector label="" value={String(month.month)} options={monthOptions} expanded={openTimeSelect === "month"}
              onToggle={() => setOpenTimeSelect(current => current === "month" ? "" : "month")}
              onSelect={next => { setMonth(current => ({ ...current, month: Number(next) })); setOpenTimeSelect(""); }} compact />
          </View>
          <View style={{ width: 82 }}>
            <Selector label="" value={String(month.year)} options={yearOptions} expanded={openTimeSelect === "year"}
              onToggle={() => setOpenTimeSelect(current => current === "year" ? "" : "year")}
              onSelect={next => { setMonth(current => ({ ...current, year: Number(next) })); setOpenTimeSelect(""); }} compact />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:bookingList.search.datePicker.nextMonth")} onPress={() => moveMonth(1)}
            style={{ width: 32, height: 36, borderRadius: 10, borderWidth: 1, borderColor: theme.border, alignItems: "center", justifyContent: "center" }}>
            <ChevronRight color={theme.text} size={16} />
          </Pressable>
        </View>

        <View>
          <View style={{ flexDirection: "row", marginBottom: 6 }}>
            {weekdays.map((weekday, index) => <Text key={`${weekday}-${index}`} style={{ width: `${100 / 7}%`, textAlign: "center", color: theme.faint, fontSize: 9.5, fontWeight: "600" }}>{weekday}</Text>)}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {days.map((day, index) => {
              if (!day) return <View key={`blank-${index}`} style={{ width: `${100 / 7}%`, height: 40 }} />;
              const dateValue = `${month.year}-${pad(month.month + 1)}-${pad(Number(day))}`;
              const disabled = Boolean(min && dateValue < min.slice(0, 10) || max && dateValue > max.slice(0, 10));
              const active = dateValue === date;
              const today = dateValue === todayInVietnam();
              return <View key={dateValue} style={{ width: `${100 / 7}%`, height: 40, alignItems: "center", justifyContent: "center" }}>
                <Pressable accessibilityRole="button" accessibilityLabel={dateLabel(dateValue, locale)} accessibilityState={{ selected: active, disabled }} disabled={disabled}
                  onPress={() => setDate(dateValue)} style={{ width: 35, height: 35, borderRadius: 11, alignItems: "center", justifyContent: "center",
                    backgroundColor: active ? theme.brand : "transparent", borderWidth: today && !active ? 1 : 0, borderColor: theme.brandBorder, opacity: disabled ? 0.3 : 1 }}>
                  <Text style={{ color: active ? theme.onBrand : today ? theme.brand : theme.text, fontSize: 11.5, fontWeight: active || today ? "700" : "500" }}>{day}</Text>
                </Pressable>
              </View>;
            })}
          </View>
        </View>

        <View style={{ borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 12, gap: 7 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Clock3 color={theme.muted} size={13} /><Text style={{ color: theme.muted, fontSize: 10.5, fontWeight: "600", flex: 1 }}>{t("mobile:bookingList.search.datePicker.time")}</Text>
            <Pressable onPress={() => setTime(defaultTime)}><Text style={{ color: theme.brand, fontSize: 10.5, fontWeight: "600" }}>{t("mobile:bookingList.search.datePicker.defaultTime", { time: defaultTime })}</Text></Pressable>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Selector label={t("mobile:bookingList.search.datePicker.hour")} value={time.slice(0, 2)}
              options={hourOptions} expanded={openTimeSelect === "hour"}
              onToggle={() => setOpenTimeSelect(current => current === "hour" ? "" : "hour")}
              onSelect={hour => { setTime(`${hour}:${time.slice(3, 5)}`); setOpenTimeSelect(""); }} compact renderMenu={false} /></View>
            <View style={{ flex: 1 }}><Selector label={t("mobile:bookingList.search.datePicker.minute")} value={time.slice(3, 5)}
              options={minuteOptions} expanded={openTimeSelect === "minute"}
              onToggle={() => setOpenTimeSelect(current => current === "minute" ? "" : "minute")}
              onSelect={minute => { setTime(`${time.slice(0, 2)}:${minute}`); setOpenTimeSelect(""); }} compact renderMenu={false} /></View>
          </View>
          {openTimeSelect ? <View style={{ borderWidth: 1, borderColor: theme.brandBorder, borderRadius: 14, backgroundColor: theme.surface,
            padding: 8, gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 }}>
              <Text style={{ color: theme.text, fontSize: 11, fontWeight: "700" }}>{timeLabel}</Text>
              <Text style={{ color: theme.brand, fontSize: 11, fontWeight: "700" }}>{time}</Text>
            </View>
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="always" showsVerticalScrollIndicator
              style={{ height: 174 }} contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap" }}>
              {timeOptions.map(option => {
                const active = option.value === (openTimeSelect === "hour" ? time.slice(0, 2) : time.slice(3, 5));
                return <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: active }}
                  onPress={() => {
                    if (openTimeSelect === "hour") setTime(`${option.value}:${time.slice(3, 5)}`);
                    else setTime(`${time.slice(0, 2)}:${option.value}`);
                    setOpenTimeSelect("");
                  }} style={{ width: "25%", minHeight: 40, paddingHorizontal: 3, paddingVertical: 3 }}>
                  <View style={{ flex: 1, borderRadius: 9, alignItems: "center", justifyContent: "center",
                    backgroundColor: active ? theme.brandSoft : theme.surfaceAlt }}>
                    <Text style={{ color: active ? theme.brand : theme.text, fontSize: 12, fontWeight: active ? "700" : "500" }}>{option.label}</Text>
                  </View>
                </Pressable>;
              })}
            </ScrollView>
          </View> : null}
          <Text style={{ color: theme.faint, fontSize: 9.5 }}>{t("mobile:bookingList.search.timezone")}</Text>
          {invalidRange ? <Text accessibilityRole="alert" style={{ color: theme.danger, fontSize: 10.5 }}>{t("mobile:bookingList.search.validationRange")}</Text> : null}
        </View>

        <View style={{ flexDirection: "row", gap: 8, paddingTop: 2 }}>
          <Pressable accessibilityRole="button" onPress={() => { onChange(""); onClose(); }}
            style={{ flex: 1, minHeight: 42, borderRadius: 11, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: theme.muted, fontSize: 11, fontWeight: "600" }}>{t("mobile:bookingList.search.datePicker.clear")}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={!date || invalidRange} onPress={() => { onChange(selectedAt); onClose(); }}
            style={{ flex: 1.3, minHeight: 42, borderRadius: 11, backgroundColor: theme.brand, alignItems: "center", justifyContent: "center", opacity: !date || invalidRange ? 0.45 : 1 }}>
            <Text style={{ color: theme.onBrand, fontSize: 11, fontWeight: "700" }}>{t("mobile:bookingList.search.datePicker.done")}</Text>
          </Pressable>
        </View>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

function DateTimeField({ label, value, defaultTime, min, max, placeholder, onChange }: {
  label: string; value: string; defaultTime: "00:00" | "23:59"; min?: string; max?: string;
  placeholder: string; onChange: (value: string) => void;
}) {
  const { theme } = useTheme();
  const { t, i18n: currentI18n } = useTranslation();
  const locale = currentI18n.resolvedLanguage?.startsWith("en") ? "en-US" : "vi-VN";
  const [open, setOpen] = useState(false);
  const displayDate = value ? dateLabel(value.slice(0, 10), locale) : "";
  return <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
    <Text style={{ color: theme.muted, fontSize: 10, fontWeight: "600" }}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${displayDate || placeholder} ${value.slice(11, 16) || defaultTime}`}
      onPress={() => { Keyboard.dismiss(); setOpen(true); }} style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 10,
        borderWidth: 1, borderColor: theme.border, borderRadius: 11, backgroundColor: theme.input }}>
      <CalendarDays color={theme.brand} size={15} strokeWidth={2} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text numberOfLines={1} style={{ color: value ? theme.text : theme.faint, fontSize: 10.5, fontWeight: value ? "600" : "400" }}>{displayDate || placeholder}</Text>
        <Text style={{ color: theme.muted, fontSize: 9.5 }}>{value.slice(11, 16) || defaultTime}</Text>
      </View>
      <ChevronDown color={theme.muted} size={13} />
    </Pressable>
    <DateTimePickerSheet visible={open} value={value} label={label} defaultTime={defaultTime} min={min} max={max}
      onClose={() => setOpen(false)} onChange={onChange} />
  </View>;
}

export function validateSearchFilters(filters: SearchFilters): string | null {
  for (const value of [filters.fromDate, filters.toDate]) {
    if (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value)
      || !Number.isFinite(Date.parse(`${value}T00:00:00Z`))
      || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value)) {
      return i18n.t("mobile:bookingList.search.validationDate");
    }
  }
  const validTime = (value: string) => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (filters.fromDate && !validTime(filters.fromTime) || filters.toDate && !validTime(filters.toTime)) {
    return i18n.t("mobile:bookingList.search.validationTime");
  }
  if (filters.fromDate && filters.toDate && `${filters.fromDate}T${filters.fromTime}` > `${filters.toDate}T${filters.toTime}`) {
    return i18n.t("mobile:bookingList.search.validationRange");
  }
  return null;
}

function toUtc(date: string, time: string, end: boolean) {
  if (!date) return undefined;
  return new Date(`${date}T${time}:${end ? "59.999" : "00"}+07:00`).toISOString();
}

export function toBookingSearchRequest(filters: SearchFilters): Pick<BookingListRequest, "keyword" | "fromAt" | "toAt" | "dateBasis" | "vehicleType" | "depositStatus"> {
  return {
    keyword: filters.keyword.trim() || undefined,
    dateBasis: filters.dateBasis,
    fromAt: toUtc(filters.fromDate, filters.fromTime, false),
    toAt: toUtc(filters.toDate, filters.toTime, true),
    ...(filters.vehicleType ? { vehicleType: filters.vehicleType } : {}),
    ...(filters.depositStatus ? { depositStatus: filters.depositStatus } : {}),
  };
}

export default function BookingSearchFilters({ onApply, initial = EMPTY_SEARCH, initialStatus = "", initialFocus = false, variant }: {
  onApply: (filters: SearchFilters, status: string) => void;
  initial?: SearchFilters;
  initialStatus?: string;
  initialFocus?: boolean;
  variant: "customer" | "owner";
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const [draft, setDraft] = useState<SearchFilters>(() => ({ ...EMPTY_SEARCH, ...initial }));
  const [draftStatus, setDraftStatus] = useState(initialStatus);
  const [error, setError] = useState("");
  const [expandedSelect, setExpandedSelect] = useState("");
  const [preset, setPreset] = useState("");
  const keywordRef = useRef<ElementRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!initialFocus) return;
    const timer = setTimeout(() => keywordRef.current?.focus(), 180);
    return () => clearTimeout(timer);
  }, [initialFocus]);
  const set = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => {
    setDraft(current => ({ ...current, [key]: value }));
    if (key === "fromDate" || key === "toDate") setPreset("");
  };
  const availableDateBases = variant === "customer"
    ? DATE_BASES.filter(basis => ["RentalPeriod", "ScheduledPickup", "ScheduledReturn", "Created"].includes(basis))
    : DATE_BASES;
  const dateBasisOptions = availableDateBases.map(basis => ({ value: basis, label: t(`mobile:bookingList.dateBasis.${basis}`) }));
  const statusOptions: Option[] = [
    { value: "", label: t("booking:status.all") },
    ...(variant === "owner" ? [{ value: "ReturnQueue", label: t("mobile:bookingList.filterStatus.returnQueue") }] : []),
    ...BOOKING_STATUS_FILTERS.filter(option => option.key !== "").map(option => ({ value: option.key, label: option.label })),
  ];
  const vehicleOptions = [
    { value: "", label: t("mobile:bookingList.search.allVehicleTypes") },
    { value: "Car", label: t("mobile:bookingList.search.car") },
    { value: "Motorbike", label: t("mobile:bookingList.search.motorbike") },
  ];
  const depositOptions = [
    { value: "", label: t("mobile:bookingList.search.allPayments") },
    { value: "Paid", label: t("mobile:bookingList.search.depositPaid") },
    { value: "Partial", label: t("mobile:bookingList.search.depositPartial") },
    { value: "Unpaid", label: t("mobile:bookingList.search.depositUnpaid") },
  ];

  function toggleSelect(key: string) { Keyboard.dismiss(); setExpandedSelect(current => current === key ? "" : key); }
  function applyPreset(key: "today" | "week" | "month") {
    const today = todayInVietnam();
    let fromDate = today;
    let toDate = today;
    if (key === "week") {
      const end = new Date(`${today}T00:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 6);
      toDate = end.toISOString().slice(0, 10);
    } else if (key === "month") {
      fromDate = `${today.slice(0, 8)}01`;
      const [year = 2000, month = 1] = today.split("-").map(Number);
      toDate = `${today.slice(0, 8)}${pad(new Date(Date.UTC(year, month, 0)).getUTCDate())}`;
    }
    setDraft(current => ({ ...current, fromDate, fromTime: "00:00", toDate, toTime: "23:59" }));
    setPreset(key);
  }

  function handleApply() {
    const validation = validateSearchFilters(draft);
    setError(validation ?? "");
    if (validation) return;
    const nextStatus = draft.dateBasis === "RecordedRental" ? "" : draftStatus;
    onApply({ ...draft, keyword: draft.keyword.trim() }, nextStatus);
  }

  return <View style={{ paddingHorizontal: 16, paddingBottom: 6, gap: 16 }}>
    <View style={{ gap: 6 }}>
      <Text style={{ color: theme.muted, fontSize: 10, fontWeight: "600" }}>{t("mobile:bookingList.search.field")}</Text>
      <View style={{ minHeight: 45, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12,
        borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.input }}>
        <Search color={theme.faint} size={16} strokeWidth={2} />
        <TextInput ref={keywordRef} accessibilityLabel={t("mobile:bookingList.search.field")} value={draft.keyword} maxLength={200}
          onChangeText={value => set("keyword", value)} placeholder={t(variant === "owner" ? "mobile:bookingList.search.keywordPlaceholderOwner" : "mobile:bookingList.search.keywordPlaceholderCustomer")}
          placeholderTextColor={theme.placeholder} returnKeyType="search" style={{ flex: 1, color: theme.text, fontSize: 12, paddingVertical: 9 }} />
      </View>
      <Text style={{ color: theme.faint, fontSize: 9.5 }}>{t("mobile:bookingList.search.plateHint")}</Text>
    </View>

    <View style={{ height: 1, backgroundColor: theme.border }} />
    <View style={{ gap: 10 }}>
      <Text style={{ color: theme.text, fontSize: 12, fontWeight: "700" }}>{t("mobile:bookingList.search.bookingDetails")}</Text>
      <Selector label={t("mobile:bookingList.search.status")} value={draftStatus} placeholder={t("booking:status.all")} options={statusOptions}
        expanded={expandedSelect === "status"} onToggle={() => toggleSelect("status")}
        onSelect={value => { setDraftStatus(value); setExpandedSelect(""); }} />
      <View style={{ flexDirection: "row", gap: 9 }}>
        <Selector label={t("mobile:bookingList.search.vehicleType")} value={draft.vehicleType} options={vehicleOptions}
          expanded={expandedSelect === "vehicleType"} onToggle={() => toggleSelect("vehicleType")}
          onSelect={value => { set("vehicleType", value); setExpandedSelect(""); }} />
        <Selector label={t("mobile:bookingList.search.depositStatus")} value={draft.depositStatus} options={depositOptions}
          expanded={expandedSelect === "depositStatus"} onToggle={() => toggleSelect("depositStatus")}
          onSelect={value => { set("depositStatus", value); setExpandedSelect(""); }} />
      </View>
    </View>

    <View style={{ height: 1, backgroundColor: theme.border }} />
    <View style={{ gap: 10 }}>
      <Text style={{ color: theme.text, fontSize: 12, fontWeight: "700" }}>{t("mobile:bookingList.search.timeRange")}</Text>
      <Selector label={t("mobile:bookingList.search.dateBasis")} value={draft.dateBasis} options={dateBasisOptions}
        expanded={expandedSelect === "dateBasis"} onToggle={() => toggleSelect("dateBasis")}
        onSelect={value => {
          const dateBasis = value as BookingDateBasis;
          setDraft(current => ({ ...current, dateBasis }));
          if (dateBasis === "RecordedRental") setDraftStatus("");
          setExpandedSelect("");
        }} />
      {draft.dateBasis === "RecordedRental" ? <View style={{ borderRadius: 10, padding: 10, backgroundColor: theme.brandSoft }}>
        <Text style={{ color: theme.brand, fontSize: 10.5, lineHeight: 15 }}>{t("mobile:bookingList.search.recordedHelp")}</Text>
      </View> : null}
      <View style={{ flexDirection: "row", gap: 9 }}>
        <DateTimeField label={t("mobile:bookingList.search.fromDate")} value={draft.fromDate ? `${draft.fromDate}T${draft.fromTime}` : ""}
          defaultTime="00:00" max={draft.toDate ? `${draft.toDate}T${draft.toTime}` : undefined} placeholder={t("mobile:bookingList.search.datePicker.chooseDate")}
          onChange={value => { set("fromDate", value.slice(0, 10)); if (value) set("fromTime", value.slice(11, 16)); }} />
        <DateTimeField label={t("mobile:bookingList.search.toDate")} value={draft.toDate ? `${draft.toDate}T${draft.toTime}` : ""}
          defaultTime="23:59" min={draft.fromDate ? `${draft.fromDate}T${draft.fromTime}` : undefined} placeholder={t("mobile:bookingList.search.datePicker.chooseDate")}
          onChange={value => { set("toDate", value.slice(0, 10)); if (value) set("toTime", value.slice(11, 16)); }} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <CalendarDays color={theme.faint} size={12} /><Text style={{ color: theme.faint, fontSize: 9.5 }}>{t("mobile:bookingList.search.quickRange")}</Text>
        {(["today", "week", "month"] as const).map(key => <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: preset === key }} onPress={() => applyPreset(key)}
          style={{ paddingHorizontal: 8, paddingVertical: 5, borderRadius: 7, backgroundColor: preset === key ? theme.brandSoft : theme.surfaceAlt }}>
          <Text style={{ color: preset === key ? theme.brand : theme.muted, fontSize: 9.5, fontWeight: preset === key ? "700" : "500" }}>{t(`mobile:bookingList.search.presets.${key}`)}</Text>
        </Pressable>)}
      </View>
      <Text style={{ color: theme.faint, fontSize: 9.5 }}>{t("mobile:bookingList.search.timezone")}</Text>
    </View>

    {error ? <Text accessibilityRole="alert" style={{ color: theme.danger, fontSize: 11 }}>{error}</Text> : null}
    <View style={{ flexDirection: "row", gap: 9, paddingTop: 1 }}>
      <Pressable accessibilityRole="button" onPress={() => { setDraft(EMPTY_SEARCH); setDraftStatus(""); setError(""); setPreset(""); onApply(EMPTY_SEARCH, ""); }}
        style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: theme.muted, fontSize: 11, fontWeight: "600" }}>{t("mobile:bookingList.search.clear")}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={handleApply}
        style={{ flex: 1.35, minHeight: 44, borderRadius: 12, backgroundColor: theme.brand, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: theme.onBrand, fontSize: 11.5, fontWeight: "700" }}>{t("mobile:bookingList.search.apply")}</Text>
      </Pressable>
    </View>
  </View>;
}
