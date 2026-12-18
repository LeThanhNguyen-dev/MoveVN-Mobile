import { Check, ChevronDown, ChevronLeft, ChevronRight, Clock, X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native"
import AppText from "@/components/AppText";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import type { BusyPeriod } from "@/features/vehicles/types";
import { isPeriodUnavailable, isPickupUnavailable, rentalTimestamp } from "@/features/vehicles/utils/rentalAvailability";
import {
  DAYS_VI,
  HOUR_OPTIONS,
  MONTHS_VI,
  calculateRentalDays,
  formatDateValue,
  formatPeriodPart,
  getFirstAvailableHour,
  getHour,
  getRangeError,
  isPastHour,
  parseDateValue,
  withDateAndHour,
} from "@/features/vehicles/utils/rentalPeriod";

type RentalPeriodSheetProps = {
  visible: boolean;
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onClose: () => void;
  busyPeriods?: readonly BusyPeriod[];
  availabilityLoading?: boolean;
  availabilityError?: boolean;
  onRetryAvailability?: () => void;
};

function HourPicker({
  label,
  dateValue,
  value,
  disabled,
  isUnavailable,
  onChange,
}: {
  label: string;
  dateValue: string;
  value: string;
  disabled: boolean;
  isUnavailable: (hour: string) => boolean;
  onChange: (hour: string) => void;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [open, setOpen] = useState(false);
  const now = Date.now();

  return (
    <View style={styles.hourBlock}>
      <AppText style={styles.hourLabel}>
        <Clock color={theme.muted} size={13} /> {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => setOpen((v) => !v)}
        style={[styles.hourButton, disabled && styles.disabled]}
      >
        <AppText style={styles.hourButtonText}>{value}</AppText>
        <ChevronDown color={theme.muted} size={16} />
      </Pressable>
      {open ? (
        <ScrollView style={styles.hourList} nestedScrollEnabled>
          {HOUR_OPTIONS.map((hour) => {
            const hourDisabled = disabled || isPastHour(dateValue, hour, now) || isUnavailable(hour);
            const selected = hour === value;
            return (
              <Pressable
                key={hour}
                disabled={hourDisabled}
                onPress={() => {
                  onChange(hour);
                  setOpen(false);
                }}
                style={[styles.hourOption, selected && styles.hourOptionSelected]}
              >
                <AppText
                  style={[
                    styles.hourOptionText,
                    hourDisabled && styles.hourOptionDisabled,
                    selected && styles.hourOptionSelectedText,
                  ]}
                >
                  {hour}
                </AppText>
                {selected ? <Check color={theme.brand} size={15} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

export default function RentalPeriodSheet({
  visible,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onClose,
  busyPeriods = [],
  availabilityLoading = false,
  availabilityError = false,
  onRetryAvailability,
}: RentalPeriodSheetProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const slideAnim = useRef(new Animated.Value(0)).current;

  const initialDate = parseDateValue(startDate) ?? new Date();
  const [month, setMonth] = useState(initialDate.getMonth());
  const [year, setYear] = useState(initialDate.getFullYear());

  const start = useMemo(() => parseDateValue(startDate), [startDate]);
  const end = useMemo(() => parseDateValue(endDate), [endDate]);
  const startValue = start ? formatDateValue(start) : "";
  const endValue = end ? formatDateValue(end) : "";

  const today = new Date();
  const todayValue = formatDateValue(today);
  const currentMonthValue = today.getFullYear() * 12 + today.getMonth();
  const visibleMonthValue = year * 12 + month;
  const rangeError = getRangeError(startDate, endDate);
  const rentalDays = useMemo(() => calculateRentalDays(startDate, endDate), [startDate, endDate]);
  const periodUnavailable = isPeriodUnavailable(startDate, endDate, busyPeriods);
  const [selectionError, setSelectionError] = useState("");

  useEffect(() => {
    if (visible) {
      setSelectionError("");
      const selectedDate = parseDateValue(startDate) ?? new Date();
      setMonth(selectedDate.getMonth());
      setYear(selectedDate.getFullYear());
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else {
      slideAnim.setValue(0);
    }
  }, [visible, startDate, slideAnim]);

  function handleClose() {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => onClose());
  }

  function selectDate(date: Date) {
    const selectedValue = formatDateValue(date);
    if (availabilityLoading || availabilityError) return;
    setSelectionError("");

    if (!start || end || selectedValue < startValue) {
      const availableHour = firstPickupHour(date);
      if (!availableHour) return;
      onStartDateChange(withDateAndHour(date, availableHour));
      onEndDateChange("");
      return;
    }

    const availableHour = firstReturnHour(date);
    if (!availableHour) {
      setSelectionError(t("mobile:vehicleList.rentalPeriod.rangeBusy"));
      return;
    }
    onEndDateChange(withDateAndHour(date, availableHour));
  }

  function firstPickupHour(date: Date): string | null {
    return getFirstAvailableHour(date, getHour(startDate), (hour) =>
      isPickupUnavailable(withDateAndHour(date, hour), busyPeriods));
  }

  function firstReturnHour(date: Date): string | null {
    return getFirstAvailableHour(date, getHour(endDate), (hour) => {
      const value = withDateAndHour(date, hour);
      return rentalTimestamp(value) <= rentalTimestamp(startDate)
        || isPeriodUnavailable(startDate, value, busyPeriods);
    });
  }

  function moveMonth(offset: number) {
    const next = new Date(year, month + offset, 1);
    setMonth(next.getMonth());
    setYear(next.getFullYear());
  }

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: ({ key: string; empty?: boolean; date?: Date } | null)[] = [];
  for (let i = 0; i < firstDay; i += 1) cells.push({ key: `empty-${i}`, empty: true });
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ key: `day-${day}`, date: new Date(year, month, day) });
  }

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [600, 0],
  });

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={handleClose} accessibilityLabel={t("common:rentalPicker.closeAria")} />
        <Animated.View
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16), transform: [{ translateY }] }]}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <View>
              <AppText display style={styles.headerTitle}>{t("common:rentalPicker.dialogTitle")}</AppText>
              <AppText display style={styles.headerSub}>{t("common:rentalPicker.dialogDescription")}</AppText>
            </View>
            <Pressable onPress={handleClose} style={styles.closeButton} accessibilityLabel={t("common:rentalPicker.closeAria")}>
              <X color={theme.muted} size={18} />
            </Pressable>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.calendarCard}>
              <View style={styles.monthRow}>
                <Pressable
                  disabled={visibleMonthValue <= currentMonthValue}
                  onPress={() => moveMonth(-1)}
                  style={styles.monthButton}
                >
                  <ChevronLeft color={theme.muted} size={18} />
                </Pressable>
                <AppText style={styles.monthLabel}>
                  {MONTHS_VI[month]} {year}
                </AppText>
                <Pressable onPress={() => moveMonth(1)} style={styles.monthButton}>
                  <ChevronRight color={theme.muted} size={18} />
                </Pressable>
              </View>
              <View style={styles.weekRow}>
                {DAYS_VI.map((d) => (
                  <AppText key={d} style={styles.weekLabel}>
                    {d}
                  </AppText>
                ))}
              </View>
              {availabilityLoading && <AppText style={styles.availabilityInfo}>{t("mobile:vehicleList.rentalPeriod.availabilityLoading")}</AppText>}
              {availabilityError && <View style={styles.availabilityRow}><AppText style={styles.error}>{t("mobile:vehicleList.rentalPeriod.availabilityError")}</AppText><Pressable onPress={onRetryAvailability}><AppText style={styles.retryText}>{t("common:retry")}</AppText></Pressable></View>}
              <View style={styles.daysGrid}>
                {cells.map((cell) => {
                  if (!cell || cell.empty || !cell.date) return <View key={cell?.key} style={styles.dayCell} />;
                  const date = cell.date;
                  const dateValue = formatDateValue(date);
                  const isPast =
                    dateValue < todayValue ||
                    (dateValue === todayValue && isPastHour(dateValue, "23:00"));
                  const isBusy = !isPast && (start && !end && dateValue >= startValue
                    ? !firstReturnHour(date) : !firstPickupHour(date));
                  const isStart = dateValue === startValue && !isBusy;
                  const isEnd = dateValue === endValue && !isBusy;
                  const isInRange = Boolean(
                    startValue && endValue && !isBusy && dateValue > startValue && dateValue < endValue,
                  );
                  return (
                    <View key={cell.key} style={styles.dayCell}>
                      <Pressable
                        disabled={isPast || isBusy || availabilityLoading || availabilityError}
                        onPress={() => selectDate(date)}
                        style={[
                          styles.dayButton,
                          (isStart || isEnd) && styles.daySelected,
                          isInRange && styles.dayInRange,
                          isBusy && styles.dayBusy,
                        ]}
                      >
                        <AppText
                          style={[
                            styles.dayText,
                            isPast && styles.dayPast,
                            isBusy && styles.dayBusyText,
                            (isStart || isEnd) && styles.daySelectedText,
                            isInRange && styles.dayInRangeText,
                          ]}
                        >
                          {date.getDate()}
                        </AppText>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
              <View style={styles.legendRow}>
                <AppText style={styles.legend}>{t("mobile:vehicleList.rentalPeriod.legend")}</AppText>
              </View>
            </View>

            <View style={styles.hoursRow}>
              <HourPicker
                label={t("common:rentalPicker.pickupHour")}
                dateValue={startDate}
                value={getHour(startDate)}
                disabled={!startDate || availabilityLoading || availabilityError}
                isUnavailable={(hour) => isPickupUnavailable(`${startValue}T${hour}`, busyPeriods)}
                onChange={(hour) => {
                  setSelectionError("");
                  if (start) onStartDateChange(withDateAndHour(start, hour));
                }}
              />
              <HourPicker
                label={t("common:rentalPicker.returnHour")}
                dateValue={endDate}
                value={getHour(endDate)}
                disabled={!endDate || availabilityLoading || availabilityError}
                isUnavailable={(hour) => rentalTimestamp(`${endValue}T${hour}`) <= rentalTimestamp(startDate)
                  || isPeriodUnavailable(startDate, `${endValue}T${hour}`, busyPeriods)}
                onChange={(hour) => {
                  setSelectionError("");
                  if (end) onEndDateChange(withDateAndHour(end, hour));
                }}
              />
            </View>
            {rangeError ? <AppText style={styles.error}>{rangeError}</AppText> : null}
            {selectionError ? <AppText style={styles.error}>{selectionError}</AppText> : null}
            {periodUnavailable && !rangeError ? <AppText style={styles.error}>{t("mobile:vehicleList.rentalPeriod.rangeBusy")}</AppText> : null}

            <View style={styles.summaryCard}>
              <AppText display style={styles.summaryTitle}>{t("common:rentalPicker.selectedPeriod")}</AppText>
              <View style={styles.summaryRow}>
                <View style={styles.summaryCol}>
                  <AppText style={styles.summaryLabel}>{t("common:rentalPicker.pickup")}</AppText>
                  <AppText style={styles.summaryValue}>{formatPeriodPart(startDate)}</AppText>
                </View>
                <AppText style={styles.summaryArrow}>→</AppText>
                <View style={[styles.summaryCol, styles.summaryColRight]}>
                  <AppText style={styles.summaryLabel}>{t("common:rentalPicker.return")}</AppText>
                  <AppText style={styles.summaryValue}>{formatPeriodPart(endDate)}</AppText>
                </View>
              </View>
              <View style={styles.summaryDaysRow}>
                <AppText style={styles.summaryLabel}>{t("common:rentalPicker.days")}</AppText>
                <AppText style={styles.summaryDays}>
                  {rentalDays > 0 ? t("common:rentalPicker.dayCount", { days: rentalDays }) : "-"}
                </AppText>
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              disabled={!startDate && !endDate}
              onPress={() => {
                onStartDateChange("");
                onEndDateChange("");
              }}
            >
              <AppText style={styles.clearText}>{t("common:rentalPicker.clear")}</AppText>
            </Pressable>
            <Pressable
              disabled={!startDate || !endDate || Boolean(rangeError) || periodUnavailable || availabilityLoading || availabilityError}
              onPress={() => {
                const error = getRangeError(startDate, endDate);
                if (error) setSelectionError(error);
                else handleClose();
              }}
              style={[
                styles.doneButton,
                (!startDate || !endDate || Boolean(rangeError) || periodUnavailable || availabilityLoading || availabilityError) && styles.doneDisabled,
              ]}
            >
              <AppText style={styles.doneText}>{t("common:rentalPicker.done")}</AppText>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: theme.overlay },
    backdrop: { ...StyleSheet.absoluteFill },
    sheet: {
      width: "100%",
      height: "68%",
      backgroundColor: theme.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 16,
    },
    handle: {
      alignSelf: "center",
      width: 44,
      height: 5,
      borderRadius: 3,
      backgroundColor: theme.border,
      marginBottom: 10,
    },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    headerTitle: { color: theme.text, fontSize: 16, fontWeight: "800" },
    headerSub: { color: theme.muted, fontSize: 12, marginTop: 2 },
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
    },
    body: { flex: 1, marginTop: 12 },
    calendarCard: {
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 14,
      padding: 12,
      backgroundColor: theme.surface,
    },
    monthRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    monthButton: { padding: 6 },
    monthLabel: { color: theme.text, fontSize: 14, fontWeight: "800" },
    weekRow: { flexDirection: "row", marginTop: 8 },
    weekLabel: { flex: 1, textAlign: "center", color: theme.faint, fontSize: 11, fontWeight: "700" },
    daysGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 4 },
    dayCell: { width: "14.28%", alignItems: "center", justifyContent: "center", paddingVertical: 2 },
    dayButton: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
    dayText: { color: theme.text, fontSize: 13, fontWeight: "500" },
    dayPast: { color: theme.faint },
    dayBusy: { backgroundColor: theme.dangerSoft },
    dayBusyText: { color: theme.danger, textDecorationLine: "line-through" },
    daySelected: { backgroundColor: theme.brand },
    daySelectedText: { color: theme.onBrand, fontWeight: "800" },
    dayInRange: { backgroundColor: theme.brandSoft, borderRadius: 8 },
    dayInRangeText: { color: theme.brand, fontWeight: "700" },
    legendRow: { marginTop: 8 },
    legend: { color: theme.muted, fontSize: 11 },
    availabilityInfo: { color: theme.muted, fontSize: 12, marginTop: 8 },
    availabilityRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
    retryText: { color: theme.brand, fontSize: 12, fontWeight: "700" },
    hoursRow: { flexDirection: "row", gap: 12, marginTop: 12 },
    hourBlock: { flex: 1 },
    hourLabel: { color: theme.text, fontSize: 12, fontWeight: "700", marginBottom: 6 },
    hourButton: {
      height: 44,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.input,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    hourButtonText: { color: theme.text, fontSize: 14, fontWeight: "700" },
    hourList: {
      maxHeight: 180,
      marginTop: 6,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      backgroundColor: theme.surface,
    },
    hourOption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    hourOptionSelected: { backgroundColor: theme.brandSoft },
    hourOptionText: { color: theme.text, fontSize: 14 },
    hourOptionDisabled: { color: theme.faint },
    hourOptionSelectedText: { color: theme.brand, fontWeight: "800" },
    disabled: { opacity: 0.5 },
    error: { color: theme.danger, fontSize: 12, fontWeight: "600", marginTop: 8 },
    summaryCard: {
      marginTop: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.brandBorder,
      backgroundColor: theme.brandSoft,
      padding: 12,
    },
    summaryTitle: { color: theme.brand, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
    summaryRow: { flexDirection: "row", alignItems: "center", marginTop: 8, gap: 8 },
    summaryCol: { flex: 1 },
    summaryColRight: { alignItems: "flex-end" },
    summaryLabel: { color: theme.muted, fontSize: 11, fontWeight: "600" },
    summaryValue: { color: theme.text, fontSize: 12, fontWeight: "700", marginTop: 2 },
    summaryArrow: { color: theme.brand, fontSize: 16, fontWeight: "800" },
    summaryDaysRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: theme.brandBorder,
    },
    summaryDays: { color: theme.text, fontSize: 14, fontWeight: "800" },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: theme.divider,
      marginTop: 8,
    },
    clearText: { color: theme.muted, fontSize: 13, fontWeight: "700" },
    doneButton: {
      height: 44,
      paddingHorizontal: 22,
      borderRadius: 12,
      backgroundColor: theme.brand,
      alignItems: "center",
      justifyContent: "center",
    },
    doneDisabled: { opacity: 0.4 },
    doneText: { color: theme.onBrand, fontSize: 14, fontWeight: "800" },
  });
