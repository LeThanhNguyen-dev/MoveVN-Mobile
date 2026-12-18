import CheckoutSurchargePicker from "./CheckoutSurchargePicker";
import { validateSurchargeSelection } from "../checkoutSurcharges";
import type { CheckoutSurchargeSelection } from "../types";
import { checkoutStartDate } from "../bookingDisplay";
import MileageFeePreview from "./MileageFeePreview";
import { useRef, useState } from "react";
import { Text, View, Switch } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/theme/useTheme";
import { getApiErrorMessage } from "@/services/apiClient";
import { amendCheckout } from "../bookingService";
import { returnTimeISO, validateCheckoutKm, vietnamInput } from "../checkoutRules";
import type { BookingResponse, InspectionReportResponse } from "../types";
import { BookingButton, BookingField } from "./BookingControls";
import ReturnTimeField from "./ReturnTimeField";

export default function CheckoutEditor({ booking, report, initialKm, onSaved }: { booking: BookingResponse; report: InspectionReportResponse; initialKm?: number; onSaved: () => Promise<void> }) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const [additionalSurcharges, setAdditionalSurcharges] = useState<CheckoutSurchargeSelection[]>([]);
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [at, setAt] = useState(""), [km, setKm] = useState(""), [fuel, setFuel] = useState(""), [reason, setReason] = useState(""), [description, setDescription] = useState("");
  const [damage, setDamage] = useState(false);
  const [applyPolicy, setApplyPolicy] = useState(false);
  const [editingVersion, setEditingVersion] = useState(1);
  const saveLock = useRef(false);
  if ((booking.status !== "Returning" && !(booking.status === "InProgress" && report.requiresRevision)) || report.isCustomerConfirmed) return null;
  async function save() {
    if (saveLock.current) return;
    saveLock.current = true;
    setBusy(true); setError("");
    try {
      if (!reason.trim() || (damage && !description.trim())) throw new Error(t("mobile:checkout.editor.reasonRequired"));
      validateSurchargeSelection(booking, additionalSurcharges);
      await amendCheckout(booking.id, { additionalSurcharges, applyCurrentLateReturnPolicy: applyPolicy, expectedVersion: editingVersion, actualReturnAt: report.actualReturnAt && at === vietnamInput(report.actualReturnAt) ? report.actualReturnAt : returnTimeISO(at, checkoutStartDate(booking)), odometerKm: validateCheckoutKm(km, initialKm), fuelLevel: fuel, reason: reason.trim(), damageNoted: damage, damageDescription: description });
      await onSaved(); setOpen(false);
    } catch (e) { setError(getApiErrorMessage(e, e instanceof Error ? e.message : t("mobile:checkout.editor.saveFallback"))); }
    finally { saveLock.current = false; setBusy(false); }
  }
  return <View style={{ gap: 8 }}>
    <BookingButton secondary={!report.requiresRevision} title={t(report.requiresRevision ? "booking:checkout.revisionEditButton" : "booking:checkout.editButton")} disabled={busy} onPress={() => { setAdditionalSurcharges((report.additionalSurcharges ?? []).map(s => ({ termId: s.termId, quantity: s.quantity, note: s.note ?? "" }))); setApplyPolicy(false); setEditingVersion(report.version ?? 1); setAt(report.actualReturnAt ? vietnamInput(report.actualReturnAt) : vietnamInput()); setKm(report.odometerKm == null ? "" : String(report.odometerKm)); setFuel(report.fuelLevel ?? ""); setDamage(report.damageNoted); setDescription(report.damageDescription ?? ""); setReason(""); setError(""); setOpen(!open); }} />
    {open ? <>
      <ReturnTimeField value={at} onChange={setAt} startDate={checkoutStartDate(booking)} disabled={busy} />
      <BookingField label={t("booking:checkout.editOdometer")} value={km} onChangeText={setKm} numeric editable={!busy} />
      <MileageFeePreview booking={booking} initialKm={initialKm} finalKm={km} />
      <CheckoutSurchargePicker booking={booking} value={additionalSurcharges} onChange={setAdditionalSurcharges} disabled={busy} />
      <BookingField label={t("booking:checkout.editFuel")} value={fuel} onChangeText={setFuel} editable={!busy} />
      <Text style={{ color: theme.text }}>{t("mobile:checkout.editor.damage")}</Text><Switch value={damage} onValueChange={setDamage} disabled={busy} />
      <BookingField label={t("mobile:checkout.editor.damageDescription")} value={description} onChangeText={setDescription} editable={!busy} multiline />
      {report.lateReturnFeeStatus === "MissingPolicy" && report.proposedLateReturnFee != null ? <View style={{ gap: 6 }}><Text style={{ color: theme.text }}>{t("mobile:checkout.editor.applyPolicyBody", { fee: report.proposedLateReturnFee.toLocaleString("vi-VN") })}</Text><Switch accessibilityLabel={t("booking:checkout.editApplyPolicyAria")} value={applyPolicy} onValueChange={setApplyPolicy} disabled={busy} /></View> : null}
      <BookingField label={t("booking:checkout.editReason")} value={reason} onChangeText={setReason} editable={!busy} multiline />
      {error ? <Text accessibilityRole="alert" style={{ color: theme.danger }}>{error}</Text> : null}
      <BookingButton title={t(report.requiresRevision ? "booking:inspection.resendRevised" : "booking:checkout.editSave")} busy={busy} onPress={() => void save()} />
      <BookingButton secondary title={t("mobile:checkout.editor.reloadVersion")} disabled={busy} onPress={() => void onSaved()} />
    </> : null}
  </View>;
}
