import { useEffect, useRef, useState, type ComponentRef } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from "lucide-react-native";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/theme/useTheme";
import { returnTimeISO, vietnamInput } from "../checkoutRules";
import { handoverFont as f, handoverPalette, handoverStyles as s } from "./handoverTheme";

const ROW = 44;
const pad = (value: number) => String(value).padStart(2, "0");
const dayLabel = (value: string) => value.slice(0, 10).split("-").reverse().join("/");
const clamp = (value: string, min: string, max: string) => value < min ? min : value > max ? max : value;

function TimeWheel({ label, values, value, onChange }: { label: string; values: string[]; value: string; onChange: (value: string) => void }) {
  const { theme } = useTheme(); const p = handoverPalette(theme);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const index = Math.max(0, values.indexOf(value));
  const options = values.join(",");
  useEffect(() => { scroll.current?.scrollTo({ y: index * ROW, animated: false }); }, [index, options]);
  return <View style={{ flex: 1, gap: 8 }}>
    <Text style={[s.text, { color: p.muted, textAlign: "center" }]}>{label}</Text>
    <View style={[styles.wheel, { backgroundColor: p.surfaceAlt }]}>
      <View pointerEvents="none" style={[styles.selection, { backgroundColor: p.brandSoft, borderColor: p.brandBorder }]} />
      <ScrollView ref={scroll} accessibilityLabel={label} nestedScrollEnabled showsVerticalScrollIndicator={false} snapToInterval={ROW} decelerationRate="fast" contentContainerStyle={styles.wheelContent}
        onContentSizeChange={() => scroll.current?.scrollTo({ y: index * ROW, animated: false })}
        onMomentumScrollEnd={event => {
          const selected = values[Math.max(0, Math.min(values.length - 1, Math.round(event.nativeEvent.contentOffset.y / ROW)))];
          if (selected) onChange(selected);
        }}>
        {values.map(option => <Pressable key={option} accessibilityRole="button" accessibilityLabel={`${label} ${option}`} accessibilityState={{ selected: option === value }} onPress={() => { onChange(option); scroll.current?.scrollTo({ y: values.indexOf(option) * ROW, animated: true }); }} style={styles.wheelRow}>
          <Text style={{ color: option === value ? p.brand : p.muted, fontFamily: option === value ? f.semibold : f.regular, fontSize: option === value ? 24 : 18 }}>{option}</Text>
        </Pressable>)}
      </ScrollView>
    </View>
  </View>;
}

/** Presentation only. The existing checkout rule still validates the confirmed Vietnam time. */
export default function ReturnTimeField({ value, onChange, startDate, disabled = false }: {
  value: string; onChange: (value: string) => void; startDate: string; disabled?: boolean;
}) {
  const { t, i18n } = useTranslation(); const { theme } = useTheme(); const p = handoverPalette(theme);
  const key = "mobile:inspection.timePicker.";
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"date" | "time">("date");
  const [draft, setDraft] = useState(value);
  const [month, setMonth] = useState(value.slice(0, 7));
  const [error, setError] = useState("");
  const minimum = vietnamInput(startDate);
  const maximum = vietnamInput();
  const day = draft.slice(0, 10), hour = draft.slice(11, 13), minute = draft.slice(14, 16);
  const [year, monthNumber] = month.split("-").map(Number);
  const calendar = new Date(Date.UTC(year || 2000, (monthNumber || 1) - 1, 1));
  const offset = (calendar.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + 1, 0)).getUTCDate();
  const hours = Array.from({ length: 24 }, (_, n) => pad(n)).filter(h => `${day} ${h}:59` >= minimum && `${day} ${h}:00` <= maximum);
  const minutes = Array.from({ length: 60 }, (_, n) => pad(n)).filter(m => `${day} ${hour}:${m}` >= minimum && `${day} ${hour}:${m}` <= maximum);
  function show(nextMode: "date" | "time") {
    if (disabled) return;
    const initial = clamp(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value) ? value : vietnamInput(), minimum, maximum);
    setDraft(initial); setMonth(initial.slice(0, 7)); setMode(nextMode); setError(""); setOpen(true);
  }
  function update(next: string) { setDraft(clamp(next, minimum, maximum)); setError(""); }
  function moveMonth(delta: number) {
    const next = new Date(Date.UTC(calendar.getUTCFullYear(), calendar.getUTCMonth() + delta, 1));
    setMonth(`${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}`);
  }
  function now() { if (!disabled) { onChange(vietnamInput()); setOpen(false); } }
  function confirm() {
    if (disabled) return;
    try { returnTimeISO(draft, startDate); onChange(draft); setOpen(false); }
    catch (cause) { setError(cause instanceof Error ? cause.message : t("mobile:checkout.rules.timeInvalid")); }
  }
  const dateText = dayLabel(value);
  const timeText = value.slice(11, 16);
  return <View style={{ gap: 10 }}>
    <Text style={[s.label, { color: p.text }]}>{t("mobile:inspection.design.returnTime")}</Text>
    <View style={styles.fields}>
      <Pressable accessibilityRole="button" accessibilityLabel={t(`${key}chooseDate`)} accessibilityState={{ disabled }} disabled={disabled} onPress={() => show("date")} style={[styles.field, { flex: 1.35, backgroundColor: p.surface, borderColor: p.border, opacity: disabled ? .5 : 1 }]}><CalendarDays size={18} color={p.brand} /><Text style={[styles.fieldText, { color: p.text }]}>{dateText}</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t(`${key}chooseTime`)} accessibilityState={{ disabled }} disabled={disabled} onPress={() => show("time")} style={[styles.field, { flex: 1, backgroundColor: p.surface, borderColor: p.border, opacity: disabled ? .5 : 1 }]}><Clock size={18} color={p.brand} /><Text style={[styles.fieldText, { color: p.text }]}>{timeText}</Text></Pressable>
    </View>
    <View style={styles.between}><Text style={[s.hint, { color: p.muted, fontSize: 11 }]}>{t(`${key}timezone`)}</Text><Pressable accessibilityRole="button" disabled={disabled} onPress={now} style={{ minHeight: 36, justifyContent: "center" }}><Text style={{ fontFamily: f.medium, fontSize: 11, color: p.brand }}>{t("booking:inspection.useCurrentTime")}</Text></Pressable></View>
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
      <View style={[styles.overlay, { backgroundColor: p.overlay }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t(`${key}close`)} style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
        <SafeAreaView edges={["bottom"]} style={[styles.sheet, { backgroundColor: p.surface }]}>
          <View style={[styles.handle, { backgroundColor: p.border }]} />
          <View style={styles.between}><View style={{ flex: 1, gap: 4 }}><Text style={[s.title, { color: p.text }]}>{t(`${key}title`)}</Text><Text style={[s.hint, { color: p.muted, fontSize: 11 }]}>{t(`${key}range`, { date: dayLabel(minimum), time: minimum.slice(11, 16) })}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={t(`${key}close`)} onPress={() => setOpen(false)} style={[styles.close, { backgroundColor: p.surfaceAlt }]}><X size={20} color={p.text} /></Pressable></View>
          <View style={[styles.tabs, { backgroundColor: p.surfaceAlt }]}>{(["date", "time"] as const).map(tab => <Pressable key={tab} accessibilityRole="button" accessibilityState={{ selected: mode === tab }} onPress={() => setMode(tab)} style={[styles.tab, mode === tab && { backgroundColor: p.surface }]}><Text style={{ color: mode === tab ? p.brand : p.muted, fontFamily: f.medium, fontSize: 13 }}>{tab === "date" ? dayLabel(draft) : draft.slice(11, 16)}</Text></Pressable>)}</View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled">
            {mode === "date" ? <View style={{ gap: 8 }}>
              <View style={styles.between}><Pressable accessibilityRole="button" accessibilityLabel={t(`${key}previousMonth`)} disabled={month <= minimum.slice(0, 7)} onPress={() => moveMonth(-1)} style={styles.monthButton}><ChevronLeft size={19} color={month <= minimum.slice(0, 7) ? p.faint : p.text} /></Pressable><Text style={[s.title, { color: p.text }]}>{calendar.toLocaleDateString(i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN", { month: "long", year: "numeric", timeZone: "UTC" })}</Text><Pressable accessibilityRole="button" accessibilityLabel={t(`${key}nextMonth`)} disabled={month >= maximum.slice(0, 7)} onPress={() => moveMonth(1)} style={styles.monthButton}><ChevronRight size={19} color={month >= maximum.slice(0, 7) ? p.faint : p.text} /></Pressable></View>
              <View style={styles.calendar}>{Array.from({ length: 7 }, (_, index) => <Text key={`week-${index}`} style={[styles.weekday, { color: p.muted }]}>{t(`${key}weekdays.${index}`)}</Text>)}
                {Array.from({ length: offset }, (_, index) => <View key={`empty-${index}`} style={styles.day} />)}
                {Array.from({ length: days }, (_, index) => {
                  const date = `${month}-${pad(index + 1)}`;
                  const unavailable = date < minimum.slice(0, 10) || date > maximum.slice(0, 10);
                  return <Pressable key={date} accessibilityRole="button" accessibilityLabel={dayLabel(date)} accessibilityState={{ selected: date === day, disabled: unavailable }} disabled={unavailable} onPress={() => { update(`${date} ${hour}:${minute}`); setMode("time"); }} style={[styles.day, date === day && { backgroundColor: p.brand, borderRadius: 22 }]}><Text style={{ fontFamily: f.medium, fontSize: 14, color: date === day ? "#fff" : unavailable ? p.faint : p.text }}>{index + 1}</Text></Pressable>;
                })}
              </View>
            </View> : <View style={{ gap: 12 }}><Text style={[s.text, { color: p.muted, textAlign: "center" }]}>{t(`${key}scrollHint`)}</Text><View style={{ flexDirection: "row", gap: 16 }}><TimeWheel label={t(`${key}hour`)} values={hours} value={hour} onChange={h => update(`${day} ${h}:${minute}`)} /><TimeWheel label={t(`${key}minute`)} values={minutes} value={minute} onChange={m => update(`${day} ${hour}:${m}`)} /></View></View>}
            {error ? <Text accessibilityRole="alert" style={[s.text, { color: p.danger }]}>{error}</Text> : null}
          </ScrollView>
          <View style={[styles.summary, { backgroundColor: p.brandSoft }]}><CalendarDays size={16} color={p.brand} /><Text style={{ color: p.brand, fontFamily: f.semibold, fontSize: 13 }}>{dayLabel(draft)} · {draft.slice(11, 16)}</Text></View>
          <Pressable accessibilityRole="button" disabled={disabled} onPress={() => mode === "date" ? setMode("time") : confirm()} style={[s.button, { backgroundColor: p.brand, borderColor: p.brand, opacity: disabled ? .5 : 1 }]}><Text style={[s.buttonText, { color: "#fff" }]}>{t(mode === "date" ? `${key}next` : `${key}apply`)}</Text></Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  fields: { flexDirection: "row", gap: 8 }, field: { minWidth: 0, minHeight: 48, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center" }, fieldText: { fontFamily: f.medium, fontSize: 13, flexShrink: 1 }, between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  overlay: { flex: 1, justifyContent: "flex-end" }, sheet: { maxHeight: "94%", padding: 18, borderTopLeftRadius: 22, borderTopRightRadius: 22, gap: 14 }, handle: { width: 38, height: 4, borderRadius: 3, alignSelf: "center" }, close: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }, tabs: { padding: 4, borderRadius: 10, flexDirection: "row", gap: 4 }, tab: { flex: 1, minHeight: 40, borderRadius: 7, alignItems: "center", justifyContent: "center" }, monthButton: { width: 42, height: 42, alignItems: "center", justifyContent: "center" }, calendar: { flexDirection: "row", flexWrap: "wrap" }, weekday: { width: "14.2857%", textAlign: "center", fontFamily: f.medium, fontSize: 11, paddingVertical: 8 }, day: { width: "14.2857%", height: 42, alignItems: "center", justifyContent: "center" }, summary: { padding: 12, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  wheel: { height: ROW * 5, borderRadius: 12, overflow: "hidden" }, wheelContent: { paddingVertical: ROW * 2 }, wheelRow: { height: ROW, alignItems: "center", justifyContent: "center" }, selection: { position: "absolute", top: ROW * 2, left: 8, right: 8, height: ROW, borderRadius: 9, borderWidth: 1 },
});
