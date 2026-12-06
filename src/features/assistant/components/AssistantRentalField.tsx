import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, X } from "lucide-react-native";
import { Pressable, Text, useAssistantLocale } from "../assistantLocale";
import { rentalInstant, rentalParts } from "../assistantLanguage";
import { useAssistantTheme } from "../assistantTheme";

const pad = (n: number) => String(n).padStart(2, "0");
const monthOf = (date: string) => date.slice(0, 7);
function shiftMonth(month: string, amount: number) {
  const [year = Number.NaN, index = Number.NaN] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + amount, 1)).toISOString().slice(0, 7);
}
/** UTC arithmetic keeps the calendar independent of the phone's time zone. */
export function rentalCalendarDays(month: string): (string | null)[] {
  const [year = Number.NaN, index = Number.NaN] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, index - 1, 1));
  const count = new Date(Date.UTC(year, index, 0)).getUTCDate();
  return [
    ...Array.from({ length: (first.getUTCDay() + 6) % 7 }, () => null),
    ...Array.from({ length: count }, (_, i) => `${month}-${pad(i + 1)}`),
  ];
}

type Props = {
  label: string;
  mode: "date" | "time";
  value: string;
  onChange: (value: string) => void;
  minDate?: string;
  /** Date belonging to a time field, always in Vietnam time. */
  date?: string;
  minInstant?: number;
};

export default function AssistantRentalField({ label, mode, value, onChange, minDate, date, minInstant }: Props) {
  const { theme } = useAssistantTheme();
  const locale = useAssistantLocale();
  const insets = useSafeAreaInsets();
  const en = locale === "en";
  const [visible, setVisible] = useState(false);
  const [selection, setSelection] = useState("");
  const [month, setMonth] = useState("");
  const today = rentalParts(new Date().toISOString()).date;
  const earliestDate = minDate && minDate > today ? minDate : today;
  const Icon = mode === "date" ? CalendarDays : Clock3;
  const display = value ? mode === "date" ? value.split("-").reverse().join("/") : value : en ? mode === "date" ? "Choose date" : "Choose time" : mode === "date" ? "Chọn ngày" : "Chọn giờ";
  function open() {
    let initial = value;
    if (mode === "date") initial = value && value >= earliestDate ? value : earliestDate;
    else if (!initial) {
      const nextHour = rentalParts(new Date((Math.floor(Date.now() / 3600000) + 1) * 3600000).toISOString());
      initial = date === today && nextHour.date === today ? nextHour.time : "08:00";
    }
    setSelection(initial);
    setMonth(monthOf(mode === "date" ? initial : date || today));
    setVisible(true);
  }
  const [hour = "08", minute = "00"] = selection.split(":");
  const instant = mode === "time" && date ? rentalInstant({ date, time: selection }) : null;
  const valid = mode === "date" ? !!selection && selection >= earliestDate : !!instant && +new Date(instant) > Math.max(Date.now(), Number.isFinite(minInstant) ? minInstant! : -Infinity);
  const cell = { minHeight: 48, borderRadius: 12, justifyContent: "center" as const, alignItems: "center" as const };
  const title = { color: theme.text, fontWeight: "700" as const, fontSize: 16 };
  const monthLabel = month ? new Intl.DateTimeFormat(en ? "en-GB" : "vi-VN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`)) : "";
  return <View style={{ flex: 1, gap: 6 }}>
    <Text style={{ color: theme.muted, fontSize: 12 }}>{label}</Text>
    <Pressable accessibilityLabel={label} accessibilityHint={en ? "Opens a picker" : "Mở bộ chọn"} accessibilityState={{ disabled: mode === "time" && !date }} disabled={mode === "time" && !date} onPress={open} style={{ minHeight: 54, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.input, flexDirection: "row", alignItems: "center", gap: 8, opacity: mode === "time" && !date ? .5 : 1 }}>
      <Icon size={18} color={theme.accent} /><Text style={{ color: value ? theme.text : theme.muted, fontSize: 16, fontWeight: "600", flexShrink: 1 }}>{display}</Text>
    </Pressable>
    {visible && <Modal visible transparent animationType="fade" onRequestClose={() => setVisible(false)}>
      <View style={{ flex: 1, backgroundColor: "rgba(17,10,25,0.5)", justifyContent: "flex-end", alignItems: "center" }}>
        <Pressable accessibilityLabel={en ? "Cancel picker" : "Hủy bộ chọn"} onPress={() => setVisible(false)} style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }} />
        <View accessibilityViewIsModal style={{ backgroundColor: theme.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: Math.max(insets.bottom, 16), width: "100%", maxWidth: 480, maxHeight: "90%" }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text accessibilityRole="header" style={title}>{label}</Text>
            <Pressable accessibilityLabel={en ? "Close picker" : "Đóng bộ chọn"} onPress={() => setVisible(false)} style={[cell, { width: 48 }]}><X size={22} color={theme.muted} /></Pressable>
          </View>
          <Text style={{ color: theme.muted, marginBottom: 12 }}>{en ? "Vietnam time (UTC+7)" : "Giờ Việt Nam (UTC+7)"}</Text>
          {mode === "date" ? <ScrollView bounces={false}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <Pressable accessibilityLabel={en ? "Previous month" : "Tháng trước"} disabled={month <= monthOf(earliestDate)} onPress={() => setMonth(shiftMonth(month, -1))} style={[cell, { width: 48, opacity: month <= monthOf(earliestDate) ? .35 : 1 }]}><ChevronLeft size={22} color={theme.accent} /></Pressable>
              <Text accessibilityLiveRegion="polite" style={title}>{monthLabel}</Text>
              <Pressable accessibilityLabel={en ? "Next month" : "Tháng sau"} onPress={() => setMonth(shiftMonth(month, 1))} style={[cell, { width: 48 }]}><ChevronRight size={22} color={theme.accent} /></Pressable>
            </View>
            <View style={{ flexDirection: "row" }}>{(en ? ["M", "T", "W", "T", "F", "S", "S"] : ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]).map((day, i) => <Text key={i} style={{ width: "14.285714%", textAlign: "center", color: theme.muted, paddingVertical: 8 }}>{day}</Text>)}</View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>{rentalCalendarDays(month).map((day, i) => day ? <View key={day} style={{ width: "14.285714%", padding: 2 }}><Pressable accessibilityLabel={day} accessibilityRole="radio" accessibilityState={{ selected: day === selection, checked: day === selection, disabled: day < earliestDate }} disabled={day < earliestDate} onPress={() => setSelection(day)} style={[cell, { backgroundColor: day === selection ? theme.brand : day === today ? theme.brandSoft : theme.surface, opacity: day < earliestDate ? .3 : 1 }]}><Text style={{ color: day === selection ? theme.onBrand : theme.text, fontSize: 16, fontWeight: day === selection ? "800" : "500" }}>{Number(day.slice(-2))}</Text></Pressable></View> : <View key={`blank-${i}`} style={{ width: "14.285714%" }} />)}</View>
          </ScrollView> : <>
            <Text style={{ color: theme.accent, textAlign: "center", fontSize: 32, fontWeight: "800", marginBottom: 12 }}>{selection}</Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              {(["hour", "minute"] as const).map(part => {
                const active = part === "hour" ? hour : minute;
                return <View key={part} style={{ flex: 1, gap: 8 }}>
                  <Text style={{ color: theme.muted, textAlign: "center" }}>{en ? part === "hour" ? "Hour" : "Minute" : part === "hour" ? "Giờ" : "Phút"}</Text>
                  <ScrollView style={{ maxHeight: 240, backgroundColor: theme.input, borderRadius: 16 }} contentOffset={{ x: 0, y: Math.max(0, Number(active) - 1) * 48 }} showsVerticalScrollIndicator>
                    {Array.from({ length: part === "hour" ? 24 : 60 }, (_, n) => pad(n)).map(n => <Pressable key={n} accessibilityLabel={`${en ? part === "hour" ? "Hour" : "Minute" : part === "hour" ? "Giờ" : "Phút"} ${n}`} accessibilityRole="radio" accessibilityState={{ checked: active === n }} onPress={() => setSelection(part === "hour" ? `${n}:${minute}` : `${hour}:${n}`)} style={[cell, { backgroundColor: active === n ? theme.brand : "transparent" }]}><Text style={{ color: active === n ? theme.onBrand : theme.text, fontSize: 18, fontWeight: "700" }}>{n}</Text></Pressable>)}
                  </ScrollView>
                </View>;
              })}
            </View>
            {!valid && <Text accessibilityRole="alert" style={{ color: theme.danger, marginTop: 12 }}>{en ? "Choose a future time. Return must be after pickup." : "Chọn giờ trong tương lai. Giờ trả cần sau giờ nhận."}</Text>}
          </>}
          <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
            <Pressable onPress={() => setVisible(false)} style={[cell, { flex: 1, backgroundColor: theme.input }]}><Text style={{ color: theme.accent, fontWeight: "700" }}>{en ? "Cancel" : "Hủy"}</Text></Pressable>
            <Pressable disabled={!valid} accessibilityState={{ disabled: !valid }} onPress={() => { if (!valid) return; onChange(selection); setVisible(false); }} style={[cell, { flex: 2, backgroundColor: theme.brand, opacity: valid ? 1 : .45 }]}><Text style={{ color: theme.onBrand, fontWeight: "800" }}>{en ? "Apply" : "Áp dụng"}</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>}
  </View>;
}
