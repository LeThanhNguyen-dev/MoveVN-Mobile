import { Image, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/theme/useTheme";
import type { BookingResponse, CheckoutSurchargeSelection } from "../types";
import type { CapturedInspectionPhoto } from "../inspectionPhoto";
import { formatMoney } from "../bookingDisplay";
import { selectableSurcharges, surchargeAmount } from "../checkoutSurcharges";
import MileageFeePreview from "./MileageFeePreview";
import { handoverPalette, handoverStyles as s } from "./handoverTheme";

export default function HandoverDraftReview({ booking, odometer, fuel, damage, description, photos, returnAt, initialKm, surcharges, onEdit, onView }: {
  booking: BookingResponse; odometer: string; fuel: string; damage: boolean; description: string; photos: CapturedInspectionPhoto[];
  returnAt?: string; initialKm?: number; surcharges: CheckoutSurchargeSelection[]; onEdit: (step: 1 | 2 | 3) => void; onView: (uri: string) => void;
}) {
  const { t } = useTranslation(); const { theme } = useTheme(); const p = handoverPalette(theme);
  const heading = (title: string, step: 1 | 2) => <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}><Text style={[s.title, { color: p.text, flex: 1 }]}>{title}</Text><Pressable accessibilityRole="button" onPress={() => onEdit(step)} style={{ minHeight: 36, justifyContent: "center" }}><Text style={[s.hint, { color: p.brand }]}>{t("mobile:inspection.design.edit")}</Text></Pressable></View>;
  return <View style={{ gap: 18 }}>
    {heading(t("mobile:inspection.design.conditionReview"), 1)}
    <View style={{ flexDirection: "row", gap: 8 }}>{[[t("mobile:inspection.report.odometer"), odometer ? `${Number(odometer).toLocaleString("vi-VN")} km` : "—"], [t("booking:inspection.fuel"), fuel || "—"], [t("booking:inspection.damageStatus"), t(damage ? "booking:inspection.damageRecorded" : "booking:inspection.noDamage")]].map(([label, value]) => <View key={label} style={{ flex: 1, gap: 5 }}><Text style={[s.hint, { color: p.muted }]}>{label}</Text><Text style={[s.title, { color: p.text, fontSize: 13 }]}>{value}</Text></View>)}</View>
    {description ? <Text style={[s.text, { color: p.muted }]}>{description}</Text> : null}
    {returnAt ? <Text style={[s.hint, { color: p.muted }]}>{t("mobile:inspection.design.returnTime")}: {returnAt.replace(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})$/, "$4, $3/$2/$1")}</Text> : null}
    <View style={{ borderTopWidth: 1, borderTopColor: p.border, paddingTop: 12, gap: 10 }}>
      {heading(t("mobile:inspection.design.photoReview", { count: photos.length }), 2)}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{photos.map(photo => <Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={t(`bookingGuide:labels.${photo.photoCategory ?? "Other"}`)} onPress={() => onView(photo.uri)} style={{ width: 55, height: 46, borderRadius: 7, borderWidth: 1, borderColor: p.brandBorder, backgroundColor: p.brandSoft, overflow: "hidden" }}><Image source={{ uri: photo.uri }} resizeMode="contain" style={{ width: "100%", height: "100%" }} /></Pressable>)}</View>
      {!photos.length ? <Text style={[s.hint, { color: p.muted }]}>{t("mobile:inspection.design.noPhotos")}</Text> : null}
    </View>
    {returnAt ? <View style={{ borderTopWidth: 1, borderTopColor: p.border, paddingTop: 12, gap: 10 }}>
      {heading(t("mobile:inspection.design.fees"), 1)}
      <MileageFeePreview booking={booking} initialKm={initialKm} finalKm={odometer} />
      {surcharges.map(selection => { const term = selectableSurcharges(booking).find(item => item.id === selection.termId); return term ? <View key={term.id} style={{ gap: 4 }}><View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}><Text style={[s.text, { color: p.text, flex: 1 }]}>{term.name} × {selection.quantity}</Text><Text style={[s.text, { color: p.text }]}>{Number.isFinite(selection.quantity) ? formatMoney(surchargeAmount(term, selection.quantity)) : "—"}</Text></View><Text style={[s.hint, { color: p.muted }]}>{selection.note}</Text></View> : null; })}
      <Text style={[s.hint, { color: p.muted }]}>{t("mobile:inspection.design.feeHint")}</Text>
    </View> : null}
  </View>;
}
