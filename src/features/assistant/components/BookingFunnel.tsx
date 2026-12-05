import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useAssistantTheme as useTheme } from "../assistantTheme";
import { Text, TextInput, Pressable, useAssistantLocale } from "../assistantLocale";
import { assistantDate, rentalParts, rentalInstant } from "../assistantLanguage";
import { resolveBookingPeriod, type RentalPeriod } from "../assistantBookingPeriod";
import AddressAutocomplete from "@/features/locations/components/AddressAutocomplete";

import { assistantFailure } from "../assistantService";
import { getConversationState, getDraft, patchDraft, prepareDraft, type BookingDraft, type DraftSlots, type ResourceCard } from "../assistantService";
import { BookingPaymentCard, ConfirmationCard } from "./AssistantBooking";
import AssistantRentalField from "./AssistantRentalField";

export default function BookingFunnel({ conversationId, vehicles, revision, initialPeriod = {}, initialVehicleId, initialPromoCode, onClose, onViewBooking }: {
  conversationId: string; vehicles: ResourceCard[]; revision: number; initialPeriod?: RentalPeriod; initialVehicleId?: number; initialPromoCode?: string; onClose: () => void; onViewBooking?: (id: number) => void;
}) {
  const locale = useAssistantLocale();
  const formatDateTime = (value: string) => assistantDate(value, locale);
  const { theme } = useTheme();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [slots, setSlots] = useState<DraftSlots>({});
  const [step, setStep] = useState(0);
  // A vehicle card opens the same four steps as web. The general entry still
  // allows choosing a vehicle, so existing quick-book and voucher actions work.
  const steps = initialVehicleId ? ["Ngày thuê", "Khuyến mãi", "Nhận xe", "Xác nhận"] : ["Ngày thuê", "Chọn xe", "Khuyến mãi", "Nhận xe", "Xác nhận"];
  const stage = steps[step];
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dates, setDates] = useState({ startAt: rentalParts(null), endAt: rentalParts(null) });
  const savedVersion = useRef(-1);
  const periodHydrated = useRef(false);
  const lock = useRef(false);
  const dirty = useRef(false);
  const openBooking = onViewBooking ? (id: number) => { onClose(); onViewBooking(id); } : undefined;
  useEffect(() => {
    const abort = new AbortController();
    getDraft(conversationId, abort.signal).then(async current => {
      const state = await getConversationState(conversationId, abort.signal).catch(() => null);
      if (abort.signal.aborted || dirty.current || lock.current || (current?.version ?? 0) < savedVersion.current) return;
      savedVersion.current = current?.version ?? 0;
      setDraft(previous => previous?.version === current?.version && previous?.confirmToken ? previous : current);
      const period = resolveBookingPeriod(current?.slots, state?.activeFilters, !state || !periodHydrated.current ? initialPeriod : {}, state?.slotEvidence);
      const fields = { startAt: rentalParts(period.startAt), endAt: rentalParts(period.endAt) };
      setDates(fields);
      periodHydrated.current = true;
      setSlots({ ...current?.slots, startAt: rentalInstant(fields.startAt), endAt: rentalInstant(fields.endAt), vehicleId: initialVehicleId ?? current?.slots.vehicleId ?? state?.focusVehicleId, ...(initialPromoCode ? { promoCode: initialPromoCode } : {}) });
      setLoaded(true);
    }).catch(err => { if (!abort.signal.aborted) setError(assistantFailure(err, "Chưa tải được thông tin đặt xe.", locale)); });
    return () => abort.abort();
  }, [conversationId, revision]);
  function edit(patch: Partial<DraftSlots>) { dirty.current = true; setSlots(value => ({ ...value, ...patch })); }
  function editDate(key: "startAt" | "endAt", part: "date" | "time", value: string) {
    const next = { ...dates, [key]: { ...dates[key], [part]: value } };
    if (key === "startAt" && next.startAt.date && next.endAt.date) {
      if (next.endAt.date < next.startAt.date) next.endAt = { date: "", time: "" };
      else if (next.endAt.date === next.startAt.date && next.startAt.time && next.endAt.time && next.endAt.time <= next.startAt.time) next.endAt = { ...next.endAt, time: "" };
    }
    setDates(next); edit({ startAt: rentalInstant(next.startAt), endAt: rentalInstant(next.endAt) }); setError("");
  }
  function diff(base: BookingDraft | null, pending: DraftSlots) {
    const changed = Object.fromEntries(Object.entries(pending).filter(([key, value]) => (["startAt", "endAt"].includes(key) && typeof value === "string" && typeof base?.slots[key as keyof DraftSlots] === "string" ? Date.parse(value) !== Date.parse(base.slots[key as "startAt" | "endAt"]!) : value !== base?.slots[key as keyof DraftSlots])));
    for (const [address, latitude, longitude] of [["pickupAddress", "pickupLatitude", "pickupLongitude"], ["returnAddress", "returnLatitude", "returnLongitude"]] as const)
      if ([address, latitude, longitude].some(key => key in changed)) { changed[latitude] = pending[latitude] ?? null; changed[longitude] = pending[longitude] ?? null; }
    return changed;
  }
  async function save(base: BookingDraft | null, pending: DraftSlots, mayRetry: boolean) {
    const changed = diff(base, pending);
    try {
      let saved = Object.keys(changed).length || !base ? await patchDraft(conversationId, base?.version ?? 0, changed) : base;
      if (initialVehicleId && saved.slots.vehicleId !== initialVehicleId) throw new Error("Selected vehicle changed");
      if (stage === "Nhận xe") saved = await prepareDraft(conversationId, saved.version);
      if (initialVehicleId && saved.slots.vehicleId !== initialVehicleId) throw new Error("Selected vehicle changed");
      savedVersion.current = saved.version; setDraft(saved); setSlots(saved.slots); dirty.current = false; setStep(value => value + 1);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      const latest = await getDraft(conversationId).catch(() => null);
      // Keep the user's edits on top of a newer server snapshot instead of discarding them.
      const merge = (snapshot: BookingDraft) => {
        const merged = { ...snapshot.slots, ...pending, ...(initialVehicleId ? { vehicleId: initialVehicleId } : {}) };
        savedVersion.current = snapshot.version; setDraft(snapshot); setSlots(merged);
        setDates({ startAt: rentalParts(merged.startAt), endAt: rentalParts(merged.endAt) }); dirty.current = false;
        return merged;
      };
      if (mayRetry && (status === 409 || status === 503) && latest) return save(latest, merge(latest), false);
      setError(assistantFailure(err, "Thông tin đã thay đổi hoặc chưa hợp lệ. Vui lòng kiểm tra lại.", locale, true));
      if (latest && latest.version > savedVersion.current) merge(latest);
    }
  }
  async function next() {
    if (lock.current) return;
    const start = Date.parse(slots.startAt ?? ""), end = Date.parse(slots.endAt ?? "");
    if (step === 0 && (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || start <= Date.now())) { setError("Chọn ngày nhận trong tương lai và ngày trả sau ngày nhận."); return; }
    if (stage === "Chọn xe" && !slots.vehicleId) { setError("Bạn chọn một xe để tiếp tục nhé."); return; }
    if (initialVehicleId && slots.vehicleId !== initialVehicleId) { setError("Xe đã chọn thay đổi. Bạn đóng form và chọn lại xe nhé."); return; }
    if (stage === "Nhận xe" && (!slots.pickupMode || (slots.pickupMode === "delivery" && !slots.pickupAddress?.trim()))) { setError("Chọn cách nhận xe và nhập địa chỉ nếu cần giao xe."); return; }
    if (stage === "Nhận xe" && slots.pickupMode === "delivery" && (slots.pickupLatitude == null || slots.pickupLongitude == null)) { setError("Chọn địa chỉ giao từ danh sách gợi ý để tính phí theo khoảng cách."); return; }
    if (stage === "Nhận xe" && slots.returnAddress?.trim() && (slots.returnLatitude == null || slots.returnLongitude == null)) { setError("Chọn địa chỉ trả từ danh sách gợi ý hoặc để trống để trả tại điểm nhận."); return; }
    if (stage === "Nhận xe" && (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || start <= Date.now())) { setError("Ngày nhận phải ở tương lai và ngày trả sau ngày nhận. Bạn cập nhật lại ngày giờ nhé."); return; }
    lock.current = true; setBusy(true); setError("");
    try { await save(draft, slots, true); } finally { lock.current = false; setBusy(false); }
  }
  const button = { padding: 14, borderRadius: 12, backgroundColor: theme.brandSoft, marginVertical: 4, minHeight: 48 };
  const text = { color: theme.text, fontSize: 14 };
  const input = { color: theme.text, backgroundColor: theme.input, borderWidth: 1, borderColor: theme.border, borderRadius: 14, padding: 12, minHeight: 48, fontSize: 16 };
  const selectedVehicle = vehicles.find(vehicle => vehicle.id === (initialVehicleId ?? slots.vehicleId));
  const completedOtherVehicle = !!draft?.bookingId && !!initialVehicleId && draft.slots.vehicleId !== initialVehicleId;
  return <View style={{ flex: 1, backgroundColor: theme.background }}>
    <View style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: theme.brandSoft, borderBottomWidth: 1, borderBottomColor: theme.divider }}><Text style={[text, { fontSize: 17, fontWeight: "800" }]}>Đặt xe nhanh</Text><Pressable onPress={onClose} style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" }}><Text style={{ color: theme.accent }}>Đóng</Text></Pressable></View>
    {!!initialVehicleId && <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 4 }}><Text style={{ color: theme.muted, fontSize: 12 }}>Xe đã chọn</Text><Text style={{ color: theme.text, fontWeight: "800", fontSize: 16 }}>{selectedVehicle?.vehicleName || `${selectedVehicle?.brandName ?? ""} ${selectedVehicle?.modelName ?? ""}`.trim() || `#${initialVehicleId}`}</Text>{!!selectedVehicle?.areaName && <Text style={{ color: theme.muted }}>{selectedVehicle.areaName}</Text>}</View>}
    <View style={{ flexDirection: "row", paddingHorizontal: 12, paddingVertical: 12, gap: 4 }}>{steps.map((label, index) => <View key={label} accessibilityState={{ selected: step === index }} style={{ flex: 1, alignItems: "center", gap: 5 }}><View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: step === index ? theme.brand : theme.brandSoft, alignItems: "center", justifyContent: "center" }}><Text style={{ color: step === index ? theme.onBrand : theme.accent, fontSize: 12, fontWeight: "800" }}>{index < step ? "✓" : index + 1}</Text></View><Text style={{ color: step === index ? theme.accent : theme.muted, textAlign: "center", fontSize: 11, fontWeight: "700" }}>{label}</Text></View>)}</View>
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
      {!!error && <Text accessibilityRole="alert" style={{ color: theme.danger }}>{error}</Text>}
      {!loaded ? <ActivityIndicator color={theme.brand} /> : completedOtherVehicle ? <Text style={text}>{locale === "en" ? "This conversation already has a booking for another vehicle. Start a new conversation to book this vehicle." : "Cuộc trò chuyện này đã có đơn cho xe khác. Bạn mở cuộc trò chuyện mới để đặt xe này nhé."}</Text> : draft?.bookingId ? <BookingPaymentCard conversationId={conversationId} bookingId={draft.bookingId} onViewBooking={openBooking} /> : <>
        {step === 0 && <><Text style={{ color: theme.text, fontSize: 18, fontWeight: "800" }}>Bạn muốn thuê khi nào?</Text><Text style={{ color: theme.muted }}>{locale === "en" ? "Tap to choose dates and times. Vietnam time (UTC+7)." : "Chạm để chọn ngày và giờ. Giờ Việt Nam (UTC+7)."}</Text>
          {(["startAt", "endAt"] as const).map(key => <View key={key} style={{ gap: 6 }}>
            <Text style={[text, { fontWeight: "800", marginTop: 8 }]}>{key === "startAt" ? "Nhận xe" : "Trả xe"}</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <AssistantRentalField label={locale === "en" ? `${key === "startAt" ? "Pickup" : "Return"} date` : key === "startAt" ? "Ngày nhận" : "Ngày trả"} mode="date" value={dates[key].date} minDate={key === "endAt" ? dates.startAt.date : undefined} onChange={value => editDate(key, "date", value)} />
              <AssistantRentalField label={locale === "en" ? `${key === "startAt" ? "Pickup" : "Return"} time` : key === "startAt" ? "Giờ nhận" : "Giờ trả"} mode="time" value={dates[key].time} date={dates[key].date} minInstant={key === "endAt" ? Date.parse(slots.startAt ?? "") : undefined} onChange={value => editDate(key, "time", value)} />
            </View>
          </View>)}<View style={{ backgroundColor: theme.brandSoft, borderRadius: 14, padding: 12, gap: 4 }}><Text style={{ color: theme.accent, fontSize: 12 }}>{locale === "en" ? "Rental period" : "Thời gian thuê"}</Text><Text style={{ color: theme.text }}>{slots.startAt ? formatDateTime(slots.startAt) : locale === "en" ? "Choose pickup" : "Chọn lúc nhận"} → {slots.endAt ? formatDateTime(slots.endAt) : locale === "en" ? "Choose return" : "Chọn lúc trả"}</Text></View></>}
        {stage === "Chọn xe" && <>{!vehicles.length && <Text style={text}>Nhờ trợ lý tìm xe trong chat; xe tìm được sẽ xuất hiện ở đây.</Text>}{vehicles.map(vehicle => <Pressable key={vehicle.id} onPress={() => edit({ vehicleId: vehicle.id })} accessibilityRole="radio" accessibilityState={{ checked: slots.vehicleId === vehicle.id }} style={[button, { borderWidth: 1, borderColor: slots.vehicleId === vehicle.id ? theme.brand : theme.border }]}><Text style={text}>{vehicle.vehicleName || `${vehicle.brandName ?? ""} ${vehicle.modelName ?? ""}`.trim()} · {vehicle.areaName}</Text></Pressable>)}{!!slots.vehicleId && !vehicles.some(v => v.id === slots.vehicleId) && <Text style={text}>Đã chọn xe #{slots.vehicleId}</Text>}</>}
        {stage === "Khuyến mãi" && <><Text style={text}>Mã khuyến mãi (nếu có)</Text><TextInput accessibilityLabel="Mã khuyến mãi" value={slots.promoCode ?? ""} onChangeText={value => edit({ promoCode: value.toUpperCase() || null })} maxLength={50} autoCapitalize="characters" style={input} /><Text style={{ color: theme.muted }}>Mã sẽ được kiểm tra khi báo giá.</Text></>}
        {stage === "Nhận xe" && <><Text style={text}>Cách nhận xe</Text>{(["self_pickup", "delivery"] as const).map(mode => <Pressable key={mode} accessibilityRole="radio" accessibilityState={{ checked: slots.pickupMode === mode }} style={button} onPress={() => { if (slots.pickupMode !== mode) edit({ pickupMode: mode, pickupAddress: null, pickupLatitude: null, pickupLongitude: null }); }}><Text style={text}>{slots.pickupMode === mode ? "✓ " : ""}{mode === "self_pickup" ? "Tự đến nhận tại chủ xe" : "Giao xe tận nơi — tính phí theo khoảng cách"}</Text></Pressable>)}{slots.pickupMode === "delivery" && <>
          <AddressAutocomplete label={locale === "en" ? "Delivery address" : "Địa chỉ giao xe"} placeholder={locale === "en" ? "House number, street…" : "Số nhà, đường..."} locale={locale} value={slots.pickupAddress ?? ""}
            onChange={value => edit({ pickupAddress: value.slice(0, 500), pickupLatitude: null, pickupLongitude: null })}
            onManualChange={() => edit({ pickupLatitude: null, pickupLongitude: null })}
            onSelect={selected => edit({ pickupAddress: selected.address.slice(0, 500), pickupLatitude: selected.latitude, pickupLongitude: selected.longitude })} />
          <Text style={{ color: theme.muted }}>Phí giao được tính theo cấu hình booking và hiển thị trước khi xác nhận.</Text></>}
          {(slots.pickupMode === "delivery" || slots.returnAddress) && <AddressAutocomplete label={locale === "en" ? "Return address (if different)" : "Địa chỉ trả (nếu khác điểm nhận)"} placeholder={locale === "en" ? "House number, street…" : "Số nhà, đường..."} locale={locale} value={slots.returnAddress ?? ""}
            onChange={value => edit({ returnAddress: value.slice(0, 500) || null, returnLatitude: null, returnLongitude: null })}
            onManualChange={() => edit({ returnLatitude: null, returnLongitude: null })}
            onSelect={selected => edit({ returnAddress: selected.address.slice(0, 500), returnLatitude: selected.latitude, returnLongitude: selected.longitude })} />}
          <TextInput accessibilityLabel="Ghi chú" placeholder="Ghi chú" placeholderTextColor={theme.muted} value={slots.customerNote ?? ""} onChangeText={value => edit({ customerNote: value })} maxLength={500} style={input} /></>}
        {stage === "Xác nhận" && draft && <ConfirmationCard conversationId={conversationId} proposal={draft} onViewBooking={openBooking} />}
      </>}
    </ScrollView>
    {loaded && !draft?.bookingId && <View style={{ flexDirection: "row", justifyContent: "space-between", padding: 16 }}><Pressable disabled={!step || busy} onPress={() => setStep(value => value - 1)} style={{ minHeight: 48, padding: 12, justifyContent: "center" }}><Text style={{ color: !step || busy ? theme.muted : theme.accent }}>Quay lại</Text></Pressable>{step < steps.length - 1 && <Pressable disabled={busy} onPress={() => next()} style={{ minHeight: 48, paddingHorizontal: 20, justifyContent: "center", backgroundColor: theme.brand, borderRadius: 14, opacity: busy ? .5 : 1 }}><Text style={{ color: theme.onBrand, fontSize: 14, fontWeight: "800" }}>{busy ? "Đang lưu…" : "Tiếp tục"}</Text></Pressable>}</View>}
  </View>;
}
