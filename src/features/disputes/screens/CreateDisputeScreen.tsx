import PhotoPreview from "@/components/PhotoPreview";
import { useEffect, useMemo, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { showAppAlert } from "@/components/appDialog/dialogStore";
import * as ImagePicker from "expo-image-picker";

import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { getApiErrorMessage } from "@/services/apiClient";
import { MAX_EVIDENCE_IMAGES, isValidDisputeEvidence, toDisputeEvidence, toDisputeUpload, type DisputeEvidence } from "../disputeEvidence";
import { getMyBookings, getOwnerBookings, getBookingById } from "@/features/booking/bookingService";
import type { BookingResponse } from "@/features/booking/types";
import { problemLabels } from "@/features/disputes/components/disputeLabels";
import { createDispute, uploadDisputeEvidenceImages } from "@/features/disputes/disputeService";
import { isDisputeBookingEligible } from "../disputeModel";
import SelectDisputeBookingScreen from "@/features/disputes/screens/SelectDisputeBookingScreen";
import { formatDateTime, formatMoney } from "@/features/booking/utils/format";
import BookingStatusBadge from "@/features/booking/components/BookingStatusBadge";
import TrafficFineCreateFields, {
  canSubmitDispute,
  emptyTrafficFineForm,
  toCreateTrafficFineRequest,
  validateTrafficFineForm,
  validProofAssets,
  type TrafficFineForm,
} from "@/features/disputes/components/TrafficFineCreateFields";

const REPORT_TYPES = ["Damage", "Payment", "LateReturn", "Accident", "TrafficFine", "Other"];

type EvidenceAsset = DisputeEvidence & { id: string };

export type DisputeCreatePrefill = {
  bookingId?: number;
  reportType?: string;
  description?: string;
};

// Port RN của modal tạo tranh chấp trong FrontEnd DisputePage.
export default function CreateDisputeScreen({
  role,
  initial,
  onBack,
  onCreated,
}: {
  role: "Customer" | "Owner";
  initial?: DisputeCreatePrefill | null;
  onBack: () => void;
  onCreated: (id: number) => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [bookingId, setBookingId] = useState(initial?.bookingId ? String(initial.bookingId) : "");
  const [reportType, setReportType] = useState(initial?.reportType ?? "Other");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [paymentScope, setPaymentScope] = useState("BookingDeposit");
  const [fineForm, setFineForm] = useState<TrafficFineForm>({ ...emptyTrafficFineForm });
  const [ownerReceipts, setOwnerReceipts] = useState<EvidenceAsset[]>([]);
  const [evidence, setEvidence] = useState<EvidenceAsset[]>([]);
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [bookingsError, setBookingsError] = useState("");
  const [bookingAttempt, setBookingAttempt] = useState(0);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const submitLock = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // Booking được ghim khi mở form từ chi tiết booking (deep-link).
  const lockedBookingId = initial?.bookingId;
  const [lockedBooking, setLockedBooking] = useState<BookingResponse | null>(null);
  // Mở màn chọn booking riêng thay cho list inline (từng bị tràn đè form).
  const [picking, setPicking] = useState(false);

  // Tải booking được ghim trực tiếp theo id — không phụ thuộc danh sách lọc,
  // tránh trường hợp booking không nằm trong các trạng thái cho phép vẫn mất hút.
  useEffect(() => {
    if (!lockedBookingId) return;
    let cancelled = false;
    void (async () => {
      try {
        const data = await getBookingById(lockedBookingId);
        if (!cancelled) setLockedBooking(data);
      } catch {
        if (!cancelled) setLockedBooking(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lockedBookingId, bookingAttempt]);

  // Tải danh sách 1 lần duy nhất theo role — lọc trạng thái ở client để
  // đổi Loại vấn đề không refetch lại toàn bộ (form nhẹ, không giật).
  useEffect(() => {
    let cancelled = false;
    setBookingsLoading(true);
    setBookingsError("");
    void (async () => {
      try {
        const statuses = ["Completed", "Returned", "Returning", "InProgress"] as const;
        const loaded: BookingResponse[] = [];
        for (const status of statuses) {
          let page = 1;
          let statusLoaded = 0;
          while (true) {
            const result = await (role === "Owner" ? getOwnerBookings : getMyBookings)({ status, page, pageSize: 50 });
            loaded.push(...result.items);
            statusLoaded += result.items.length;
            if (result.items.length === 0 || statusLoaded >= result.totalCount) break;
            page += 1;
          }
        }
        loaded.sort((a, b) => +new Date(b.startDate) - +new Date(a.startDate));
        if (!cancelled) setBookings(loaded);
      } catch (cause) {
        if (!cancelled) setBookingsError(getApiErrorMessage(cause, t("disputes:errors.loadBookingsFailed")));
      } finally {
        if (!cancelled) setBookingsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [role, bookingAttempt, t]);

  // Booking đang chọn (ưu tiên danh sách, fallback sang booking ghim).
  const selectedBooking = useMemo(() => {
    const found = bookings.find((b) => String(b.id) === bookingId);
    if (found) return found;
    if (lockedBooking && String(lockedBooking.id) === bookingId) return lockedBooking;
    return null;
  }, [bookings, lockedBooking, bookingId]);

  async function pickImages() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: MAX_EVIDENCE_IMAGES,
    });
    if (result.canceled) return;
    const picked = result.assets.map((asset, index) => ({ ...toDisputeEvidence(asset), id: String(Date.now()) + "-" + index }));
    if (evidence.length + picked.length > MAX_EVIDENCE_IMAGES || picked.some(file => !isValidDisputeEvidence(file))) {
      setError(t("disputes:toast.invalidImagesLimitMessage"));
      return;
    }
    setEvidence(previous => [...previous, ...picked]);
    setError("");
  }

  const bookingEligible = !!selectedBooking && isDisputeBookingEligible(selectedBooking, reportType);

  async function submit() {
    if (!bookingEligible || !description.trim()) {
      setError(t("mobile:dispute.create.validationRequired"));
      return;
    }
    if (reportType === "TrafficFine") {
      const fineError = validateTrafficFineForm(fineForm, ownerReceipts.length);
      if (fineError || (fineForm.paymentMode === "ReimburseOwner" && !validProofAssets(ownerReceipts))) {
        setError(fineError ?? t("disputes:toast.invalidImagesLimitMessage"));
        return;
      }
    }
    showAppAlert(
      t("disputes:confirmCreate.title"),
      reportType === "TrafficFine"
        ? t("mobile:dispute.create.confirmTrafficFine")
        : t("disputes:confirmCreate.generalDescription"),
      [
        { text: t("common:cancel"), style: "cancel" },
        {
          text: t("disputes:confirmCreate.continue"),
          onPress: () => void doCreate(),
        },
      ],
    );
  }

  async function doCreate() {
    if (submitLock.current || !selectedBooking || !isDisputeBookingEligible(selectedBooking, reportType)) return;
    submitLock.current = true;
    setSubmitting(true);
    setError("");
    try {
      const uploaded =
        evidence.length > 0 ? await uploadDisputeEvidenceImages(evidence.map(toDisputeUpload)) : { urls: [], tokens: [] };
      const ownerReceipt =
        reportType === "TrafficFine" && fineForm.paymentMode === "ReimburseOwner"
          ? await uploadDisputeEvidenceImages(ownerReceipts.map(toDisputeUpload))
          : undefined;
      const dispute = await createDispute({
        bookingId: Number(bookingId),
        reportType,
        paymentScope: reportType === "Payment" ? paymentScope : null,
        description: description.trim(),
        evidenceUrls: uploaded.urls.join("\n") || null,
        evidenceUploadTokens: uploaded.tokens,
        trafficFine: reportType === "TrafficFine" ? toCreateTrafficFineRequest(fineForm, ownerReceipt) : undefined,
      });
      onCreated(dispute.id);
    } catch (err) {
      setError(getApiErrorMessage(err, t("disputes:errors.createFailed")));
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const canSubmit = canSubmitDispute({
    submitting,
    bookingId: bookingEligible ? bookingId : "",
    description,
    reportType,
    evidenceCount: evidence.length,
    paymentMode: fineForm.paymentMode,
    ownerReceiptCount: ownerReceipts.length,
  });

  if (picking) {
    return (
      <SelectDisputeBookingScreen
        role={role === "Owner" ? "Owner" : "Customer"}
        reportType={reportType}
        bookings={bookings}
        loading={bookingsLoading}
        error={bookingsError}
        onRetry={() => setBookingAttempt(value => value + 1)}
        selectedId={bookingId}
        lockedBooking={lockedBooking}
        onBack={() => setPicking(false)}
        onSelect={(b) => {
          setBookingId(String(b.id));
          setPicking(false);
        }}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile:dispute.a11y.back")}
          disabled={submitting} onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t("disputes:create.title")}</Text>
        <View style={styles.backButtonPlaceholder} />
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Text style={styles.label}>{t("mobile:dispute.create.bookingLabel")}</Text>
      {selectedBooking ? (
        <View style={[styles.bookingRow, styles.bookingRowActive]}>
          <View style={styles.bookingInfo}>
            <View style={styles.bookingTopRow}>
              <Text style={[styles.bookingCode, styles.bookingCodeActive]}>
                {selectedBooking.bookingCode}
              </Text>
              <BookingStatusBadge status={selectedBooking.status} />
            </View>
            {selectedBooking.vehicleName ? (
              <Text numberOfLines={1} style={styles.vehicleName}>{selectedBooking.vehicleName}</Text>
            ) : null}
            <Text style={styles.muted}>
              {formatDateTime(selectedBooking.startDate)} → {formatDateTime(selectedBooking.endDate)} · {formatMoney(selectedBooking.totalAmount)}
            </Text>
          </View>
        </View>
      ) : (
        <Text style={styles.muted}>{t("mobile:dispute.create.bookingEmpty")}</Text>
      )}
      {selectedBooking && !bookingEligible ? <Text style={styles.error}>{t(reportType === "Damage" ? "mobile:dispute.selectBooking.hintDamageWindow" : "mobile:dispute.selectBooking.hintCompleted")}</Text> : null}
      {selectedBooking ? <View style={styles.bookingFacts}>
        <Text style={styles.factTitle}>{t("disputes:create.vehicleLabel")}</Text>
        <Text style={styles.factValue}>{selectedBooking.vehicleName || t("disputes:create.vehicleFallback")}{selectedBooking.vehicleDetails?.licensePlate ? ` · ${selectedBooking.vehicleDetails.licensePlate}` : ""}</Text>
        <View style={styles.factRow}>
          <View style={styles.factCell}><Text style={styles.muted}>{t("disputes:create.pickupAt")}</Text><Text style={styles.factValue}>{formatDateTime(selectedBooking.startDate)}</Text></View>
          <View style={styles.factCell}><Text style={styles.muted}>{t("disputes:create.returnAt")}</Text><Text style={styles.factValue}>{formatDateTime(selectedBooking.endDate)}</Text></View>
        </View>
        <View style={styles.factRow}>
          <View style={styles.factCell}><Text style={styles.muted}>{t("disputes:create.bookedAt")}</Text><Text style={styles.factValue}>{formatDateTime(selectedBooking.createdAt)}</Text></View>
          <View style={styles.factCell}><Text style={styles.muted}>{t("disputes:create.pickupAddress")}</Text><Text style={styles.factValue}>{selectedBooking.pickupAddress || "—"}</Text></View>
        </View>
      </View> : null}
      <Pressable disabled={submitting} onPress={() => setPicking(true)} style={styles.pickButton}>
        <Text style={styles.pickText}>
          {selectedBooking ? t("mobile:dispute.create.changeBooking") : t("mobile:dispute.create.pickBooking")}
        </Text>
      </Pressable>

      <Text style={styles.label}>{t("disputes:create.typeLabel")}</Text>
      <View style={styles.chips}>
        {REPORT_TYPES.map((type) => (
          <Pressable
            key={type}
            disabled={submitting} onPress={() => setReportType(type)}
            style={[styles.chip, reportType === type && styles.chipActive]}
          >
            <Text style={[styles.chipText, reportType === type && styles.chipTextActive]}>{problemLabels[type] ?? type}</Text>
          </Pressable>
        ))}
      </View>
      {reportType === "Damage" ? <Text style={styles.warn}>{t("disputes:create.damageHint")}</Text> : null}
      {reportType === "Accident" ? <Text style={styles.muted}>{t("disputes:create.accidentHint")}</Text> : null}
      {reportType === "TrafficFine" ? (
        <TrafficFineCreateFields
          value={fineForm}
          onChange={setFineForm}
          owner={role === "Owner"}
          disabled={submitting}
          receipts={ownerReceipts}
          onReceipts={(files) => setOwnerReceipts(files.map((f, i) => ({ id: `${Date.now()}-r-${i}`, ...f })))}
        />
      ) : null}
      {reportType === "Payment" ? (
        <>
          <Text style={styles.label}>{t("disputes:create.paymentScopeLabel")}</Text>
          <View style={styles.chips}>
            {(["BookingDeposit", "PlatformCommission"] as const).map((scope) => (
              <Pressable
                key={scope}
                accessibilityRole="radio"
                accessibilityState={{ selected: paymentScope === scope, disabled: submitting }}
                disabled={submitting}
                onPress={() => setPaymentScope(scope)}
                style={[styles.chip, paymentScope === scope && styles.chipActive]}
              >
                <Text style={[styles.chipText, paymentScope === scope && styles.chipTextActive]}>
                  {t(scope === "BookingDeposit" ? "disputes:create.paymentScopeDeposit" : "disputes:create.paymentScopeCommission")}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.muted}>{t("disputes:create.paymentScopeHint")}</Text>
        </>
      ) : null}

      <Text style={styles.label}>{t("disputes:create.descriptionLabel")}</Text>
      <TextInput
        editable={!submitting}
        value={description}
        onChangeText={setDescription}
        placeholder={t("disputes:create.descriptionPlaceholder")}
        placeholderTextColor={theme.placeholder}
        multiline
        style={[styles.input, styles.multiline]}
      />

      <Text style={styles.label}>
        {t("disputes:create.evidenceLabel", { count: evidence.length, max: MAX_EVIDENCE_IMAGES })}
      </Text>
      <Text style={styles.muted}>{t("disputes:create.evidenceHint")}</Text>
      <Pressable disabled={submitting} onPress={() => void pickImages()} style={styles.pickButton}>
        <Text style={styles.pickText}>{t("mobile:dispute.create.chooseImages")}</Text>
      </Pressable>
      <PhotoPreview photos={evidence} disabled={submitting} onRemove={index => setEvidence(prev => prev.filter((_, i) => i !== index))} />

      {reportType === "TrafficFine" && evidence.length < 1 ? (
        <Text style={styles.warn}>{t("mobile:dispute.create.trafficFineEvidenceRequired")}</Text>
      ) : null}
      {reportType === "TrafficFine" && fineForm.paymentMode === "ReimburseOwner" && ownerReceipts.length < 1 ? (
        <Text style={styles.warn}>{t("mobile:dispute.create.ownerReceiptRequired")}</Text>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <Pressable disabled={submitting} onPress={onBack} style={styles.ghostButton}>
          <Text style={styles.ghostText}>{t("common:cancel")}</Text>
        </Pressable>
        <Pressable
          disabled={!canSubmit}
          onPress={() => void submit()}
          style={[styles.primaryButton, !canSubmit && styles.disabled]}
        >
          {submitting ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.primaryText}>{t("disputes:create.submit")}</Text>}
        </Pressable>
      </View>
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingTop: 2,
      paddingBottom: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    backButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
    },
    backButtonPlaceholder: { width: 32, height: 32 },
    backText: { color: theme.text, fontSize: 22, fontWeight: "700", marginTop: -2 },
    headerTitle: { color: theme.text, fontSize: 16, fontWeight: "800" },
    body: { padding: 16, gap: 10, paddingBottom: 32 },
    title: { color: theme.text, fontSize: 18, fontWeight: "800" },
    label: { color: theme.text, fontSize: 13, fontWeight: "700", marginTop: 6 },
    input: {
      backgroundColor: theme.input,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: theme.text,
      fontSize: 14,
    },
    multiline: { minHeight: 90, textAlignVertical: "top" },
    muted: { color: theme.muted, fontSize: 13 },
    warn: { color: "#92400e", fontSize: 12, fontWeight: "600" },
    error: { color: theme.danger, fontSize: 13, fontWeight: "600" },
    bookingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    bookingRowActive: { borderColor: theme.brand, backgroundColor: theme.brandSoft },
    bookingFacts: { gap: 8, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surfaceAlt, borderRadius: 12, padding: 12 },
    factTitle: { color: theme.muted, fontSize: 11, fontWeight: "700" },
    factRow: { flexDirection: "row", gap: 10 },
    factCell: { flex: 1, gap: 3 },
    factValue: { color: theme.text, fontSize: 12, lineHeight: 18, fontWeight: "600" },
    bookingInfo: { flex: 1, gap: 4 },
    bookingTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    vehicleName: { color: theme.text, fontSize: 13, fontWeight: "700" },
    bookingCode: { color: theme.text, fontSize: 14, fontWeight: "800" },
    bookingCodeActive: { color: theme.brand },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    chip: { borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    chipActive: { borderColor: theme.brand, backgroundColor: theme.brandSoft },
    chipText: { color: theme.muted, fontSize: 12, fontWeight: "700" },
    chipTextActive: { color: theme.brand },
    pickButton: { borderRadius: 10, backgroundColor: theme.surfaceAlt, paddingVertical: 11, alignItems: "center" },
    pickText: { color: theme.brand, fontSize: 13, fontWeight: "800" },
    fileRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    fileName: { color: theme.text, fontSize: 12, flex: 1 },
    removeText: { color: theme.danger, fontSize: 12, fontWeight: "700" },
    actions: { flexDirection: "row", gap: 8, marginTop: 8 },
    ghostButton: { flex: 1, borderRadius: 12, borderWidth: 1, borderColor: theme.border, paddingVertical: 13, alignItems: "center" },
    ghostText: { color: theme.muted, fontSize: 14, fontWeight: "800" },
    primaryButton: { flex: 2, borderRadius: 12, backgroundColor: theme.brand, paddingVertical: 13, alignItems: "center" },
    primaryText: { color: "#fff", fontSize: 14, fontWeight: "800" },
    disabled: { opacity: 0.4 },
  });
