import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Car, Check, ChevronRight, ClipboardCheck, ShieldCheck, type LucideIcon } from "lucide-react-native";
import { Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/theme/useTheme";
import { getPublicVehicleImages } from "@/features/vehicles/services/publicVehicleService";
import { formatVietnamDateTime } from "../bookingDisplay";
import type { BookingResponse } from "../types";
import { handoverFont as f, handoverPalette, handoverStyles as s } from "./handoverTheme";
import InspectionAngleIllustration from "./InspectionAngleIllustration";

export function HandoverHeader({ title, kicker, onBack, right }: { title: string; kicker?: string; onBack: () => void; right?: ReactNode }) {
  const { theme } = useTheme(); const p = handoverPalette(theme); const { t } = useTranslation();
  return <View style={[styles.header, { backgroundColor: p.surface, borderBottomColor: p.border }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("booking:detail.back")} onPress={onBack} style={[styles.back, { backgroundColor: p.surfaceAlt }]}><ArrowLeft size={18} color={p.text} /></Pressable>
    <View style={styles.headerBody}><Text style={[styles.headerTitle, { color: p.text }]}>{title}</Text>{kicker ? <Text style={[styles.kicker, { color: p.muted }]}>{kicker}</Text> : null}</View>
    {right ?? <View style={styles.back} />}
  </View>;
}

export function HandoverTrip({ booking, status }: { booking: BookingResponse; status?: string }) {
  const { theme } = useTheme(); const p = handoverPalette(theme); const { t } = useTranslation();
  const [photo, setPhoto] = useState<{ id: number; uri?: string } | null>(null);
  const [failed, setFailed] = useState(false); const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    let active = true;
    if (!booking.vehicleImage) void getPublicVehicleImages(booking.vehicleId).then(images => {
      const primary = images.filter(image => image.imageUrl).sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder)[0];
      if (active) setPhoto({ id: booking.vehicleId, uri: primary?.imageUrl });
    }).catch(() => {});
    setFailed(false);
    return () => { active = false; };
  }, [booking.vehicleId, booking.vehicleImage]);
  const uri = booking.vehicleImage || (photo?.id === booking.vehicleId ? photo.uri : undefined);
  return <View style={[styles.trip, { borderColor: p.border, backgroundColor: p.surface }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:inspection.design.tripDetails")} accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={styles.tripRow}>
      {uri && !failed ? <Image accessibilityLabel={booking.vehicleName} source={{ uri }} onError={() => setFailed(true)} resizeMode="cover" style={styles.tripImage} /> : <View style={[styles.tripImage, styles.placeholder, { backgroundColor: p.brandSoft }]}>{booking.vehicleType === "Motorbike" ? <View style={{ transform: [{ scale: .7 }] }}><InspectionAngleIllustration category="Left" vehicleType="Motorbike" /></View> : <Car size={36} color={p.brand} strokeWidth={1.3} />}</View>}
      <View style={styles.tripBody}><Text numberOfLines={2} style={[styles.vehicle, { color: p.text }]}>{booking.vehicleName || t("mobile:inspection.form.vehicleFallback", { id: booking.vehicleId })}</Text>
        <Text style={[styles.code, { color: p.muted }]}>{booking.bookingCode}</Text>
        {status ? <Text style={[styles.badge, { color: p.brand, backgroundColor: p.brandSoft }]}>{status}</Text> : null}
      </View><ChevronRight size={16} color={p.faint} />
    </Pressable>
    {expanded ? <View style={[styles.tripDetails, { borderTopColor: p.border }]}>
      {[[t("mobile:inspection.design.pickup"), formatVietnamDateTime(booking.startDate)], [t("mobile:inspection.design.expectedReturn"), formatVietnamDateTime(booking.endDate)], [t("mobile:inspection.design.location"), booking.pickupAddress], [t("booking:detail.owner"), booking.ownerName], [t("booking:detail.customer"), booking.customerName]].filter(([, value]) => value).map(([label, value]) => <View key={label}><Text style={[s.hint, { color: p.muted }]}>{label}</Text><Text style={[s.text, { color: p.text }]}>{value}</Text></View>)}
    </View> : null}
  </View>;
}

export function HandoverSteps({ step, onChange, disabled }: { step: number; onChange: (step: 1 | 2 | 3) => void; disabled: boolean }) {
  const { theme } = useTheme(); const p = handoverPalette(theme); const { t } = useTranslation();
  return <View style={styles.steps}>{["condition", "photos", "review"].map((key, index) => <View key={key} style={styles.stepCell}>
    <Pressable accessibilityRole="button" accessibilityLabel={t(`mobile:inspection.design.steps.${key}`)} accessibilityState={{ selected: step === index + 1, disabled }} disabled={disabled} onPress={() => onChange((index + 1) as 1 | 2 | 3)} style={styles.step}>
      <View style={[styles.stepNumber, { backgroundColor: step === index + 1 ? p.brand : step > index + 1 ? p.successSoft : p.border }]}>{step > index + 1 ? <Check size={12} color={p.success} /> : <Text style={[styles.number, { color: step === index + 1 ? "#fff" : p.muted }]}>{index + 1}</Text>}</View>
      <Text style={[styles.stepText, { color: step === index + 1 ? p.brand : p.muted }]}>{t(`mobile:inspection.design.steps.${key}`)}</Text>
    </Pressable>{index < 2 ? <View style={[styles.line, { backgroundColor: p.border }]} /> : null}
  </View>)}</View>;
}

export function HandoverCard({ title, hint, icon: Icon = ClipboardCheck, tag, children, padded = false }: { title?: string; hint?: string; icon?: LucideIcon; tag?: string; children: ReactNode; padded?: boolean }) {
  const { theme } = useTheme(); const p = handoverPalette(theme);
  return <View style={[s.card, { borderColor: p.border, backgroundColor: p.surface }, padded && s.body]}>
    {title ? <View style={[styles.cardHeading, { borderBottomColor: p.border }]}><View style={[styles.icon, { backgroundColor: p.brandSoft }]}><Icon size={17} color={p.brand} /></View><View style={{ flex: 1 }}><Text style={[s.title, { color: p.text }]}>{title}</Text>{hint ? <Text style={[s.hint, { color: p.muted, marginTop: 3 }]}>{hint}</Text> : null}</View>{tag ? <Text style={[styles.badge, { color: p.brand, backgroundColor: p.brandSoft }]}>{tag}</Text> : null}</View> : null}
    {children}
  </View>;
}
export function HandoverButton({ title, onPress, disabled, secondary = false }: { title: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  const { theme } = useTheme(); const p = handoverPalette(theme);
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={[s.button, { backgroundColor: secondary ? p.surface : p.brand, borderColor: secondary ? p.border : p.brand, opacity: disabled ? .45 : 1 }]}><Text style={[s.buttonText, { color: secondary ? p.text : "#fff" }]}>{title}</Text></Pressable>;
}
export function HandoverActionBar({ children }: { children: ReactNode }) {
  const { theme } = useTheme(); const p = handoverPalette(theme);
  return <View style={{ borderTopWidth: 1, borderTopColor: p.border, backgroundColor: p.surface, paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}>{children}</View>;
}
export function HandoverField(props: { label: string; value: string; onChangeText: (value: string) => void; editable?: boolean; numeric?: boolean; multiline?: boolean; placeholder?: string }) {
  const { theme } = useTheme(); const p = handoverPalette(theme);
  return <View style={s.field}><Text style={[s.label, { color: p.text }]}>{props.label}</Text><TextInput accessibilityLabel={props.label} value={props.value} onChangeText={props.onChangeText} editable={props.editable} keyboardType={props.numeric ? "number-pad" : "default"} multiline={props.multiline} maxLength={props.numeric ? 10 : props.multiline ? 2000 : 500} placeholder={props.placeholder} placeholderTextColor={p.faint} style={[s.input, { borderColor: p.border, backgroundColor: p.input, color: p.text }, props.multiline && { minHeight: 88, textAlignVertical: "top" }]} /></View>;
}
export function HandoverNotice({ children }: { children: ReactNode }) {
  const { theme } = useTheme(); const p = handoverPalette(theme);
  return <View style={[styles.notice, { backgroundColor: p.brandSoft, borderColor: p.brandBorder }]}><ShieldCheck size={16} color={p.brand} /><Text style={[s.hint, { color: p.muted, flex: 1 }]}>{children}</Text></View>;
}
const styles = StyleSheet.create({
  header: { minHeight: 74, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, flexDirection: "row", alignItems: "center", gap: 10 }, back: { width: 34, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  headerBody: { flex: 1, alignItems: "center", gap: 3 }, headerTitle: { fontFamily: f.semibold, fontSize: 16 }, kicker: { fontFamily: f.regular, fontSize: 10 },
  trip: { borderWidth: 1, borderRadius: 13, overflow: "hidden" }, tripRow: { flexDirection: "row", gap: 12, padding: 12, alignItems: "center" }, tripImage: { width: 70, height: 68, borderRadius: 8 }, placeholder: { alignItems: "center", justifyContent: "center" }, tripBody: { flex: 1, gap: 4 }, vehicle: { fontFamily: f.semibold, fontSize: 15, lineHeight: 21 }, code: { fontFamily: f.regular, fontSize: 11 }, badge: { fontFamily: f.medium, fontSize: 10, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 5, alignSelf: "flex-start", overflow: "hidden" }, tripDetails: { borderTopWidth: 1, padding: 12, gap: 10 },
  steps: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36 }, stepCell: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 5 }, step: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36, flexShrink: 1 }, stepNumber: { width: 23, height: 23, borderRadius: 12, alignItems: "center", justifyContent: "center" }, number: { fontFamily: f.semibold, fontSize: 10 }, stepText: { fontFamily: f.medium, fontSize: 11, flexShrink: 1 }, line: { height: 1, flex: 1, minWidth: 3 },
  cardHeading: { padding: 16, gap: 10, flexDirection: "row", alignItems: "center", borderBottomWidth: 1 }, icon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" }, notice: { flexDirection: "row", gap: 8, borderWidth: 1, borderRadius: 9, padding: 12, alignItems: "flex-start" },
});
