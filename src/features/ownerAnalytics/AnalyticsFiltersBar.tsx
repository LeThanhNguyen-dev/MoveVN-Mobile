import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { CalendarDays, CarFront } from "lucide-react-native";
import AppText from "@/components/AppText";
import { Action, Sheet, useAnalyticsStyles } from "./AnalyticsUi";
import { datePreset, presetLabels, shortDate, validateDates, type AnalyticsFilters, type AnalyticsPreset, type OwnerAnalytics } from "./types";

export default function AnalyticsFiltersBar({ filters, report, loading, onUpdate }: {
  filters: AnalyticsFilters; report: OwnerAnalytics | null; loading: boolean; onUpdate: (values: Partial<AnalyticsFilters>) => void;
}) {
  const { t } = useTranslation(); const { theme, styles } = useAnalyticsStyles();
  const [periodOpen, setPeriodOpen] = useState(false); const [vehicleOpen, setVehicleOpen] = useState(false);
  const [search, setSearch] = useState(""); const [error, setError] = useState("");
  const [activePreset, setActivePreset] = useState<AnalyticsPreset | undefined>("30");
  const [draft, setDraft] = useState({ fromDate: filters.fromDate, toDate: filters.toDate, granularity: filters.granularity });
  useEffect(() => {
    setDraft({ fromDate: filters.fromDate, toDate: filters.toDate, granularity: filters.granularity }); setError("");
  }, [filters.fromDate, filters.toDate, filters.granularity]);
  const selected = report?.vehicleOptions.find(vehicle => vehicle.vehicleId === filters.vehicleId);
  const chooseVehicle = (vehicleId?: number) => { onUpdate({ vehicleId }); setVehicleOpen(false); setSearch(""); };
  const openPeriod = () => { setDraft({ fromDate: filters.fromDate, toDate: filters.toDate, granularity: filters.granularity }); setError(""); setPeriodOpen(true); };
  const apply = () => {
    const issue = validateDates(draft.fromDate, draft.toDate); setError(issue);
    if (!issue) { onUpdate(draft); setActivePreset(undefined); setPeriodOpen(false); }
  };
  return <>
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.period.customizeAria")} accessibilityValue={{ text: `${shortDate(filters.fromDate)} – ${shortDate(filters.toDate)}` }} accessibilityState={{ expanded: periodOpen }} onPress={openPeriod}
          style={({ pressed }) => [styles.filterControl, { flex: 1.15 }, pressed && styles.pressed]}>
          <CalendarDays size={16} color={theme.brand} /><View style={styles.flex}><AppText style={styles.eyebrow}>{t("owner:analytics.period.title")}</AppText><AppText numberOfLines={1} style={styles.controlText}>{shortDate(filters.fromDate).slice(0, 5)} – {shortDate(filters.toDate).slice(0, 5)}</AppText></View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.period.vehiclePickerAria")} accessibilityState={{ disabled: !report || loading, expanded: vehicleOpen }} disabled={!report || loading} onPress={() => setVehicleOpen(true)}
          style={({ pressed }) => [styles.filterControl, { flex: 1 }, pressed && styles.pressed, (!report || loading) && styles.disabled]}>
          <CarFront size={17} color={theme.brand} /><View style={styles.flex}><AppText style={styles.eyebrow}>{t("owner:analytics.period.vehicle")}</AppText><AppText numberOfLines={1} style={styles.controlText}>{selected?.licensePlate ?? (filters.vehicleId ? `#${filters.vehicleId}` : t("mobile:ownerAnalytics.ui.allVehicles"))}</AppText></View>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {presetLabels.map(preset => {
          const dates = datePreset(preset.key);
          const active = activePreset === preset.key && dates.fromDate === filters.fromDate && dates.toDate === filters.toDate;
          return <Pressable key={preset.key} accessibilityRole="button" accessibilityLabel={preset.label} accessibilityState={{ selected: active }}
            onPress={() => { onUpdate(dates); setActivePreset(preset.key); }} style={({ pressed }) => [styles.periodChip, active && { backgroundColor: theme.brandSoft }, pressed && styles.pressed]}>
            <AppText style={[styles.chipText, active && { color: theme.brand, fontWeight: "800" }]}>{preset.label}</AppText>
          </Pressable>;
        })}
      </ScrollView>
      {filters.vehicleId ? <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.period.viewAll")} onPress={() => chooseVehicle()} style={{ alignSelf: "flex-start", minHeight: 32, justifyContent: "center" }}><AppText style={styles.link}>{t("mobile:ownerAnalytics.period.viewAll")}</AppText></Pressable> : null}
    </View>
    {periodOpen ? <Sheet title={t("mobile:ownerAnalytics.ui.periodTitle")} onClose={() => setPeriodOpen(false)} footer={<Action primary label={t("owner:analytics.actions.apply")} onPress={apply} />}>
      <AppText style={styles.hint}>{t("mobile:ownerAnalytics.period.timezone")} · UTC+7</AppText>
      {(["fromDate", "toDate"] as const).map(field => <View key={field} style={{ gap: 6 }}><AppText style={styles.body}>{t(`owner:analytics.period.${field}`)}</AppText>
        <TextInput accessibilityLabel={t(`owner:analytics.period.${field}`)} value={draft[field]} onChangeText={value => setDraft(current => ({ ...current, [field]: value }))} placeholder="YYYY-MM-DD" placeholderTextColor={theme.placeholder} maxLength={10} autoCapitalize="none" keyboardType="numbers-and-punctuation" style={styles.input} />
      </View>)}
      <AppText style={styles.body}>{t("owner:analytics.period.granularity")}</AppText>
      <View style={styles.segment}>{(["day", "week", "month"] as const).map(unit => <Pressable key={unit} accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.granularity.groupAria", { unit: t(`mobile:ownerAnalytics.granularity.${unit}`).toLowerCase() })} accessibilityState={{ selected: draft.granularity === unit }} onPress={() => setDraft(current => ({ ...current, granularity: unit }))}
        style={({ pressed }) => [styles.segmentItem, draft.granularity === unit && styles.segmentActive, pressed && styles.pressed]}><AppText style={[styles.chipText, draft.granularity === unit && { color: theme.brand }]}>{t(`mobile:ownerAnalytics.granularity.${unit}`)}</AppText></Pressable>)}</View>
      {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
    </Sheet> : null}
    {vehicleOpen ? <Sheet title={t("mobile:ownerAnalytics.picker.title")} onClose={() => setVehicleOpen(false)}>
      <TextInput accessibilityLabel={t("mobile:ownerAnalytics.picker.searchAria")} value={search} onChangeText={setSearch} placeholder={t("mobile:ownerAnalytics.picker.searchPlaceholder")} placeholderTextColor={theme.placeholder} style={styles.input} />
      <Action label={t("owner:analytics.period.allVehicles")} onPress={() => chooseVehicle()} />
      {report?.vehicleOptions.filter(vehicle => `${vehicle.name} ${vehicle.licensePlate}`.toLowerCase().includes(search.trim().toLowerCase())).map(vehicle => <Pressable key={vehicle.vehicleId} accessibilityRole="button" accessibilityLabel={t("mobile:ownerAnalytics.picker.selectAria", { plate: vehicle.licensePlate })} accessibilityState={{ selected: filters.vehicleId === vehicle.vehicleId }} onPress={() => chooseVehicle(vehicle.vehicleId)} style={({ pressed }) => [styles.listRow, pressed && styles.pressed]}>
        <View style={styles.iconTile}><CarFront size={20} color={theme.brand} /></View><View style={styles.flex}><AppText style={styles.body}>{vehicle.name}</AppText><AppText style={styles.hint}>{vehicle.licensePlate}</AppText></View>
      </Pressable>)}
    </Sheet> : null}
  </>;
}
