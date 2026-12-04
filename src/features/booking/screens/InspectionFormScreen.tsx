import { Camera, ClipboardCheck, Gauge, Plus } from "lucide-react-native";
import { Image } from "react-native";
import { HandoverHeader, HandoverTrip, HandoverSteps, HandoverCard, HandoverButton, HandoverField, HandoverNotice } from "../components/HandoverUI";
import HandoverDraftReview from "../components/HandoverDraftReview";
import ReturnTimeField from "../components/ReturnTimeField";
import { handoverFont, handoverPalette, handoverStyles } from "../components/handoverTheme";
import InspectionGuide from "../components/HandoverPhotoGuide";
import { inspectionAngles, missingInspectionAngles, type PhotoCategory } from "../inspectionGuide";
import { PhotoViewer } from "@/components/PhotoPreview";
import CheckoutSurchargePicker from "../components/CheckoutSurchargePicker";
import { appendSurcharges, validateSurchargeSelection } from "../checkoutSurcharges";
import type { CheckoutSurchargeSelection } from "../types";
import { checkoutStartDate } from "../bookingDisplay";
import MileageFeePreview from "../components/MileageFeePreview";
import { returnTimeISO, validateCheckoutKm, vietnamInput } from "../checkoutRules";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { showAppAlert } from "@/components/appDialog/dialogStore";
import { useTheme } from "@/theme/useTheme";
import type { Theme } from "@/theme/tokens";
import { getApiErrorMessage } from "@/services/apiClient";
import { createCheckInReport, createCheckOutReport } from "../bookingService";
import { createInspectionForm } from "../inspectionForm";
import { MAX_INSPECTION_PHOTOS, validateInspectionFields, type InspectionType } from "../bookingDisplay";
import { deleteInspectionPhoto, type CapturedInspectionPhoto } from "../inspectionPhoto";
import type { BookingResponse, InspectionReportResponse } from "../types";
import InspectionCameraModal from "../components/InspectionCameraModal";
import { DetailNotice } from "../components/detail/BookingDetailUI";
import InspectionComparison from "../components/InspectionComparison";

export default function InspectionFormScreen({ booking, reports = [], type, onBack, onSaved }: {
  booking: BookingResponse; reports?: InspectionReportResponse[]; type: InspectionType; onBack: () => void; onSaved: (report: InspectionReportResponse) => void;
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const p = handoverPalette(theme);
  const styles = createStyles(p);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  function changeStep(value: 1 | 2 | 3) { setStep(value); scroll.current?.scrollTo({ y: 0, animated: false }); }
  const [additionalSurcharges, setAdditionalSurcharges] = useState<CheckoutSurchargeSelection[]>([]);
  const [actualReturnAt, setActualReturnAt] = useState(() => type === "CheckOut" ? vietnamInput() : "");
  const [timeEdited, setTimeEdited] = useState(false);
  const previous = type === "CheckIn" ? reports.find(r => r.type === "CheckIn") : undefined;
  const [odometer, setOdometer] = useState(previous?.odometerKm?.toString() ?? "");
  const [fuelLevel, setFuelLevel] = useState(previous?.fuelLevel ?? "");
  const [damageNoted, setDamageNoted] = useState(previous?.damageNoted ?? false);
  const [damageDescription, setDamageDescription] = useState(previous?.damageDescription ?? "");
  const [photos, setPhotos] = useState<CapturedInspectionPhoto[]>([]);
  const photoFiles = useRef<CapturedInspectionPhoto[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const captureTarget = useRef<{ category: PhotoCategory; replaceId?: string }>({ category: "Other" });
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);
  function openCamera(category: PhotoCategory, replaceId?: string) { captureTarget.current = { category, replaceId }; setCameraOpen(true); }
  const [busy, setBusy] = useState(false);
  const saveLock = useRef(false);
  const alive = useRef(true);
  const [error, setError] = useState("");
  const validation = useMemo(() => validateInspectionFields(odometer, damageNoted, damageDescription, photos.length), [odometer, damageNoted, damageDescription, photos.length]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; photoFiles.current.forEach((photo) => deleteInspectionPhoto(photo.uri)); };
  }, []);

  function leave() {
    if (saveLock.current) return;
    if (photos.length || timeEdited || additionalSurcharges.length || odometer || fuelLevel || damageNoted || damageDescription) {
      showAppAlert(t("mobile:inspection.form.discardTitle"), t("mobile:inspection.form.discardMessage"), [
        { text: t("mobile:inspection.form.discardKeep"), style: "cancel" }, { text: t("mobile:inspection.form.discardConfirm"), style: "destructive", onPress: onBack },
      ]);
    } else onBack();
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { if (cameraOpen) return false; leave(); return true; });
    return () => subscription.remove();
  });

  function addPhoto(photo: CapturedInspectionPhoto) {
    const { category, replaceId } = captureTarget.current;
    const old = photoFiles.current.find(p => p.id === replaceId);
    if (!alive.current || (!old && photoFiles.current.length >= MAX_INSPECTION_PHOTOS)) { deleteInspectionPhoto(photo.uri); return; }
    if (photo.source !== "camera") {
      deleteInspectionPhoto(photo.uri);
      setError(t("mobile:inspection.form.cameraOnly"));
      return;
    }
    const next = { ...photo, photoCategory: category };
    photoFiles.current = old ? photoFiles.current.map(p => p.id === old.id ? next : p) : [...photoFiles.current, next];
    setPhotos(photoFiles.current); setError("");
    if (old && old.uri !== photo.uri) deleteInspectionPhoto(old.uri);
  }
  function removePhoto(photo: CapturedInspectionPhoto) {
    deleteInspectionPhoto(photo.uri);
    if (photo.uri.startsWith("blob:")) {
      try {
        URL.revokeObjectURL(photo.uri);
      } catch {
        // URL xem trước có thể đã được thu hồi.
      }
    }
    photoFiles.current = photoFiles.current.filter((item) => item.id !== photo.id); setPhotos(photoFiles.current);
  }

  async function submit(allowMissing = false) {
    if (saveLock.current) return;
    if (validation) { setError(validation); return; }
    const missing = missingInspectionAngles(booking.vehicleType, photos);
    if (!allowMissing && missing.length) {
      showAppAlert(t("bookingGuide:missingTitle", { count: missing.length }), t("bookingGuide:missingMessage", { angles: missing.map(angle => t(`bookingGuide:labels.${angle}`)).join(", ") }), [
        { text: t("bookingGuide:supplement"), style: "cancel", onPress: () => changeStep(2) },
        { text: t("bookingGuide:sendAnyway"), onPress: () => void submit(true) },
      ]);
      return;
    }
    saveLock.current = true; setBusy(true); setError("");
    try {
      validateCheckoutKm(odometer, type === "CheckOut" ? reports.find(r => r.type === "CheckIn")?.odometerKm : undefined);
      const at = type === "CheckOut" ? returnTimeISO(actualReturnAt, checkoutStartDate(booking)) : undefined;
      if (type === "CheckOut") validateSurchargeSelection(booking, additionalSurcharges);
      const data = createInspectionForm({ actualReturnAt: at, odometer, fuelLevel, damageNoted, damageDescription, photos });
      if (type === "CheckIn") data.append("expectedVersion", String(previous?.version ?? 1));
      if (type === "CheckOut") appendSurcharges(data, additionalSurcharges);
      const report = await (type === "CheckIn" ? createCheckInReport : createCheckOutReport)(booking.id, data);
      if (alive.current) onSaved(report);
    } catch (err) {
      if (alive.current) setError(getApiErrorMessage(err, err instanceof Error ? t("mobile:inspection.form.submitErrorWithMessage", { message: err.message }) : t("mobile:inspection.form.submitError")));
    } finally {
      saveLock.current = false;
      if (alive.current) setBusy(false);
    }
  }

  const checkout = type === "CheckOut";
  const headerTitle = t(checkout ? "mobile:inspection.design.returnTitle" : "mobile:inspection.design.pickupTitle");
  const panelTitle = t(step === 1 ? checkout ? "mobile:inspection.design.returnCondition" : "mobile:inspection.design.pickupCondition" : step === 2 ? "mobile:inspection.design.photoTitle" : "mobile:inspection.design.reviewTitle");
  const panelHint = t(step === 1 ? checkout ? "mobile:inspection.design.returnHint" : "mobile:inspection.design.pickupHint" : step === 2 ? "mobile:inspection.design.photoHint" : "mobile:inspection.design.reviewHint");
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: p.background }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <HandoverHeader title={headerTitle} kicker={`${checkout ? "CHECK-OUT" : "CHECK-IN"} · ${t("mobile:inspection.design.owner")}`} onBack={leave} />
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <HandoverTrip booking={booking} status={t(checkout ? "mobile:inspection.design.renting" : "mobile:inspection.design.ready")} />
      <HandoverSteps step={step} onChange={changeStep} disabled={busy} />
      <HandoverCard title={panelTitle} hint={panelHint} icon={step === 1 ? Gauge : step === 2 ? Camera : ClipboardCheck} tag={step === 3 ? checkout ? "CHECK-OUT" : "CHECK-IN" : undefined}>
        <View style={[handoverStyles.body, { display: step === 1 ? "flex" : "none" }]}>
          {checkout ? <View style={styles.returnTime}>
            <ReturnTimeField value={actualReturnAt} onChange={value => { setActualReturnAt(value); setTimeEdited(true); }} startDate={checkoutStartDate(booking)} disabled={busy} />
          </View> : null}
          <HandoverField label={t("mobile:inspection.form.odometerLabel")} value={odometer} onChangeText={setOdometer} numeric editable={!busy} placeholder={t("mobile:inspection.form.odometerPlaceholder")} />
          <Text style={[handoverStyles.hint, { color: p.muted, marginTop: -12 }]}>{t("mobile:inspection.design.odometerHint")}</Text>
          {checkout ? <MileageFeePreview booking={booking} initialKm={reports.find(r => r.type === "CheckIn")?.odometerKm} finalKm={odometer} /> : null}
          <View style={{ gap: 8 }}><Text style={styles.fieldLabel}>{t("mobile:inspection.form.fuelLabel")}</Text>
            <View style={styles.fuels}>{["25%", "50%", "75%", "100%"].map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: fuelLevel === value }} disabled={busy} onPress={() => setFuelLevel(fuelLevel === value ? "" : value)} style={[styles.fuel, { backgroundColor: fuelLevel === value ? p.brandSoft : p.surface, borderColor: fuelLevel === value ? p.brand : p.border }]}><View style={[styles.fuelBar, { backgroundColor: fuelLevel === value ? p.brand : p.border }]} /><Text style={[styles.fuelText, { color: fuelLevel === value ? p.brand : p.text }]}>{value}</Text></Pressable>)}</View>
            <Text style={[handoverStyles.hint, { color: p.muted }]}>{t("mobile:inspection.design.fuelHint")}</Text>
          </View>
          <View style={styles.switchRow}><View style={{ flex: 1, gap: 4 }}><Text style={styles.fieldLabel}>{t("mobile:inspection.form.damageLabel")}</Text><Text style={[handoverStyles.hint, { color: p.muted }]}>{t("mobile:inspection.design.damageHint")}</Text></View><Switch accessibilityLabel={t("mobile:inspection.form.damageAria")} value={damageNoted} onValueChange={setDamageNoted} disabled={busy} trackColor={{ true: p.brand, false: "#dce1e9" }} thumbColor="#fff" /></View>
          {damageNoted ? <HandoverField label={t("mobile:inspection.form.damageDescriptionLabel")} value={damageDescription} onChangeText={setDamageDescription} editable={!busy} multiline placeholder={t("mobile:inspection.form.damageDescriptionPlaceholder")} /> : null}
          {checkout ? <CheckoutSurchargePicker booking={booking} value={additionalSurcharges} onChange={setAdditionalSurcharges} disabled={busy} /> : null}
        </View>
        <View style={[handoverStyles.body, { display: step === 2 ? "flex" : "none" }]}>
          <InspectionGuide vehicleType={booking.vehicleType} photos={photos} disabled={busy} onRemove={removePhoto} references={checkout ? reports.find(r => r.type === "CheckIn")?.images : []} onCapture={openCamera} />
          <View style={styles.photoBottom}><Text style={[handoverStyles.text, { color: p.muted }]}>{t("mobile:inspection.design.extraHint")}<Text style={handoverStyles.hint}>{"\n"}{t("mobile:inspection.design.limit", { count: MAX_INSPECTION_PHOTOS })}</Text></Text>
            {damageNoted ? <HandoverButton secondary title={t("mobile:inspection.design.addDamage")} disabled={busy || photos.length >= MAX_INSPECTION_PHOTOS} onPress={() => openCamera("Damage")} /> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={t("booking:inspection.camera.button")} accessibilityState={{ disabled: busy || photos.length >= MAX_INSPECTION_PHOTOS }} disabled={busy || photos.length >= MAX_INSPECTION_PHOTOS} onPress={() => openCamera("Other")} style={styles.captureButton}><Plus size={16} color={p.text} /><Text style={styles.captureText}>{t("mobile:inspection.design.addExtra")}</Text></Pressable>
          </View>
          <View style={styles.photos}>{photos.filter(photo => !inspectionAngles(booking.vehicleType).some(angle => angle === photo.photoCategory)).map((photo, index) => <View key={photo.id} style={styles.extraPhoto}>
            <Pressable accessibilityRole="button" accessibilityLabel={t("bookingGuide:view", { index: index + 1 })} onPress={() => setViewingPhoto(photo.uri)}><Image source={{ uri: photo.uri }} resizeMode="contain" accessibilityLabel={t("mobile:inspection.form.photoAlt", { index: index + 1 })} style={{ width: "100%", height: 96 }} /></Pressable>
            <Text style={[handoverStyles.hint, { color: p.muted, paddingHorizontal: 8 }]}>{t(`bookingGuide:labels.${photo.photoCategory ?? "Other"}`)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:inspection.form.removePhotoAria", { index: index + 1 })} disabled={busy} onPress={() => removePhoto(photo)} style={{ minHeight: 36, padding: 8 }}><Text style={{ color: p.danger, fontSize: 11, fontFamily: handoverFont.medium }}>{t("mobile:inspection.form.removePhoto")}</Text></Pressable>
          </View>)}</View>
          {checkout && reports.some(report => report.type === "CheckIn") ? <InspectionComparison before={reports.find(report => report.type === "CheckIn")?.images ?? []} after={photos.map(photo => ({ id: photo.id, imageUrl: photo.uri, photoCategory: photo.photoCategory }))} /> : null}
        </View>
        {step === 3 ? <View style={handoverStyles.body}><HandoverDraftReview booking={booking} odometer={odometer} fuel={fuelLevel} damage={damageNoted} description={damageDescription} photos={photos} returnAt={checkout ? actualReturnAt : undefined} initialKm={reports.find(r => r.type === "CheckIn")?.odometerKm} surcharges={additionalSurcharges} onEdit={changeStep} onView={setViewingPhoto} /></View> : null}
      </HandoverCard>
      {error ? <DetailNotice title={t("mobile:inspection.form.errorTitle")} tone="danger">{error}</DetailNotice> : null}
      <HandoverNotice>{t(checkout ? "mobile:inspection.design.checkoutNotice" : "mobile:inspection.design.checkinNotice")}</HandoverNotice>
      <Text style={styles.footer}>{t("mobile:inspection.form.footer")}</Text>
    </ScrollView>
    <View style={styles.dock}>
      <View style={styles.dockCaption}>{step > 1 ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => changeStep((step - 1) as 1 | 2)}><Text style={styles.link}>{t("booking:detail.back")}</Text></Pressable> : null}<Text style={styles.caption}>{t("mobile:inspection.design.stepCaption", { step })}</Text></View>
      {step < 3 ? <HandoverButton title={t(step === 1 ? "mobile:inspection.design.nextPhotos" : "mobile:inspection.design.nextReview")} disabled={busy} onPress={() => changeStep((step + 1) as 2 | 3)} /> : <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:inspection.form.submit")} accessibilityState={{ disabled: busy || photos.length === 0, busy }} disabled={busy || photos.length === 0} onPress={() => void submit()} style={[styles.submitButton, (busy || photos.length === 0) && styles.disabled]}><Text style={styles.submitText}>{busy ? t("mobile:inspection.form.submitting") : t("mobile:inspection.design.send")}</Text></Pressable>}
    </View>
    {viewingPhoto ? <PhotoViewer uri={viewingPhoto} label={t(`bookingGuide:labels.${photos.find(photo => photo.uri === viewingPhoto)?.photoCategory ?? "Other"}`)} onClose={() => setViewingPhoto(null)} /> : null}
    {cameraOpen ? <InspectionCameraModal guidance={t(`bookingGuide:hints.${captureTarget.current.category}`)} bookingCode={booking.bookingCode} type={type} onCaptured={addPhoto} onClose={() => setCameraOpen(false)} /> : null}
  </KeyboardAvoidingView>;
}
const createStyles = (p: Theme) => StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 24 },
  returnTime: { padding: 12, backgroundColor: p.surfaceAlt, borderRadius: 10, gap: 6 },
  fieldLabel: { color: p.text, fontFamily: handoverFont.medium, fontSize: 13, lineHeight: 20 },
  link: { color: p.brand, fontFamily: handoverFont.medium, fontSize: 11, lineHeight: 18 },
  fuels: { flexDirection: "row", gap: 8 }, fuel: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 9, alignItems: "center", justifyContent: "center", gap: 5 }, fuelBar: { width: 20, height: 3, borderRadius: 3 }, fuelText: { fontFamily: handoverFont.medium, fontSize: 12 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 18, borderTopWidth: 1, borderTopColor: p.border },
  photoBottom: { gap: 10, borderTopWidth: 1, borderTopColor: p.border, paddingTop: 16 },
  photos: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }, extraPhoto: { width: "48.5%", borderWidth: 1, borderColor: p.border, borderRadius: 10, overflow: "hidden" },
  captureButton: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderColor: p.border, borderRadius: 10, backgroundColor: p.surface }, captureText: { color: p.text, fontFamily: handoverFont.medium, fontSize: 12 },
  dock: { backgroundColor: p.surface, borderTopWidth: 1, borderTopColor: p.border, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16, gap: 8 }, dockCaption: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16 }, caption: { color: p.muted, fontFamily: handoverFont.regular, fontSize: 10 },
  submitButton: { minHeight: 48, borderRadius: 10, backgroundColor: p.brand, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 }, submitText: { color: "#fff", fontFamily: handoverFont.semibold, fontSize: 13 }, disabled: { opacity: .45 }, footer: { color: p.muted, fontFamily: handoverFont.regular, fontSize: 10, lineHeight: 16 },
});
