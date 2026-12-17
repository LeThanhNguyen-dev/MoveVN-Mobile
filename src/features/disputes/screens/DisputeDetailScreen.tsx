import { getEvidenceRounds } from "@/features/disputes/evidenceRounds";
import { MAX_EVIDENCE_IMAGES, toDisputeUpload, type DisputeEvidence } from "../disputeEvidence";
import { useDisputePhotoPicker } from "../useDisputePhotoPicker";
import { compensationAllocation } from "../compensationAllocation";
import PhotoPreview, { PhotoViewer, PreviewImage } from "@/components/PhotoPreview";
import { useCallback, useEffect, useMemo, useState, useRef, type ComponentRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useNotificationStore } from "@/features/notifications/useNotifications";

import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  compensationDirectionLabels,
  disputeStatusLabels,
  evidenceList,
  formatDisputeDateTime,
  formatDisputeMoney,
  problemLabels,
} from "@/features/disputes/components/disputeLabels";
import { getDisputeStatusStyle } from "@/features/disputes/components/disputeStatusStyles";
import {
  formatAuditAction,
  formatAuditRole,
  parseAuditDetailEntries,
} from "@/features/admin/auditLogLabels";
import BookingAssistance from "@/features/booking/components/BookingAssistance";
import TrafficFinePanel from "@/features/disputes/components/TrafficFinePanel";
import OwnerPaymentCard from "@/features/disputes/components/OwnerPaymentCard";
import DisputeWorkflowSummary from "@/features/disputes/components/DisputeWorkflowSummary";
import DisputePdfButton from "@/features/disputes/components/DisputePdfButton";
import DisputeBookingDocuments from "@/features/disputes/components/DisputeBookingDocuments";
import { canParticipantEscalate, getDisputeEvidenceProgress, canRequestAdminReview, isAdminDispute } from "@/features/disputes/disputeWorkflow";
import {
  acceptDisputeResolution,
  addDisputeEvidence,
  confirmExternalSettlement,
  escalateDispute,
  getDisputeById,
  uploadDisputeEvidenceImages,
} from "@/features/disputes/disputeService";
import type { DisputeDetailResponse } from "@/features/disputes/types";


// Port RN của drawer chi tiết trong FrontEnd DisputePage (chỉ luồng Customer/Owner).
type PendingSection = "decision" | "settlement" | "evidenceRequest" | "trafficFine";

export default function DisputeDetailScreen({
  disputeId,
  onBack,
  role = "Customer",
}: {
  disputeId: number;
  onBack: () => void;
  role?: "Customer" | "Owner";
}) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const userId = useAuthStore((state) => state.user?.userId);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const actionOffsets = useRef<Partial<Record<PendingSection, number>>>({});
  const fineActionOffset = useRef(0);
  const requestId = useRef(0);
  const pendingLoads = useRef(0);
  const loadedDisputeId = useRef<number | null>(null);
  const actionLock = useRef(false);
  const [detail, setDetail] = useState<DisputeDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [expandedRounds, setExpandedRounds] = useState<Record<string, boolean>>({});
  const [openSections, setOpenSections] = useState<Set<string>>(
    () => new Set(["settlement", "evidenceRequest", "resolution"]),
  );
  const [evidenceMessage, setEvidenceMessage] = useState("");
  const [referenceReportId, setReferenceReportId] = useState<number | null>(null);
  const [evidenceFiles, setEvidenceFiles] = useState<DisputeEvidence[]>([]);
  const photoPicker = useDisputePhotoPicker(evidenceFiles.length, busy, photos => setEvidenceFiles(current => [...current, ...photos]), setError);
  const [objection, setObjection] = useState<string | null>(null);
  const [escalationReason, setEscalationReason] = useState("");
  const [viewingImage, setViewingImage] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    const current = ++requestId.current;
    const background = silent && loadedDisputeId.current === disputeId;
    pendingLoads.current++;
    if (!background) { setLoading(true); setError(""); }
    try {
      const result = await getDisputeById(disputeId);
      if (current === requestId.current) {
        loadedDisputeId.current = disputeId;
        setDetail(result);
      }
    } catch (err) {
      // Không retry đệ quy trong catch: mất mạng sẽ thành vòng lặp vô hạn và
      // giữ spinner mãi vì requestId đổi liên tục. Lần load im lặng giữ dữ liệu cũ,
      // lần load đầu hiện lỗi để người dùng chủ động bấm thử lại.
      if (current === requestId.current && !background) setError(getApiErrorMessage(err, t("disputes:errors.loadDetailFailed")));
    } finally {
      pendingLoads.current--;
      if (current === requestId.current) setLoading(false);
    }
  }, [disputeId, t]);

  useEffect(() => {
    actionOffsets.current = {};
    fineActionOffset.current = 0;
    loadedDisputeId.current = null;
    setDetail(null);
    setObjection(null);
    setEscalationReason("");
    setEvidenceMessage("");
    setReferenceReportId(null);
    setEvidenceFiles([]);
    void load();
    const sync = () => { if (AppState.currentState === "active" && !actionLock.current && pendingLoads.current === 0) void load(true); };
    const interval = setInterval(sync, 15000);
    const appState = AppState.addEventListener("change", state => { if (state === "active") sync(); });
    const unsubscribe = useNotificationStore.subscribe((state, previous) => {
      if (state.revision === previous.revision) return;
      const relevant = Object.values(state.updates).some(update => {
        if (update.revision <= previous.revision || previous.updates[update.item.id]) return false;
        try { return JSON.parse(update.item.dataJson ?? "{}").disputeId === disputeId; } catch { return false; }
      });
      if (relevant) sync();
    });
    return () => { requestId.current++; clearInterval(interval); appState.remove(); unsubscribe(); };
  }, [load, disputeId]);

  function toggleSection(id: string) {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function acceptResult() {
    if (!detail || detail.reportType === "TrafficFine" || detail.status !== "DecisionIssued"
      || (detail.customerId === userId ? detail.customerAccepted : detail.ownerId === userId ? detail.ownerAccepted : true)) return;
    if (actionLock.current) return;
    actionLock.current = true; requestId.current++;
    setError("");
    setBusy(true);
    try {
      setDetail(await acceptDisputeResolution(detail.id, detail.updatedAt));
    } catch (err) {
      setError(getApiErrorMessage(err, t("disputes:errors.acceptResultFailed")));
      await load(true);
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function confirmExternal() {
    if (!detail || detail.reportType === "TrafficFine" || detail.status !== "AwaitingExternalSettlement"
      || (detail.customerId === userId ? detail.customerExternalConfirmed : detail.ownerId === userId ? detail.ownerExternalConfirmed : true)) return;
    if (actionLock.current) return;
    actionLock.current = true; requestId.current++;
    setError("");
    setBusy(true);
    try {
      setDetail(await confirmExternalSettlement(detail.id, detail.updatedAt));
    } catch (err) {
      setError(getApiErrorMessage(err, t("disputes:errors.confirmSettlementFailed")));
      await load(true);
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function submitEscalate() {
    if (!detail || !escalationReason.trim()) return;
    const review = canRequestAdminReview(detail, userId);
    if (!review && !canParticipantEscalate(detail, userId)) return;
    if (actionLock.current) return;
    actionLock.current = true; requestId.current++;
    setError("");
    setBusy(true);
    try {
      setDetail(
        await escalateDispute(detail.id, {
          resolution: escalationReason.trim(),
          ...(review && { requestAdminReview: true }),
          compensationDirection: "NoCompensation",
          settlementMethod: "ExternalOnly",
          updatedAt: detail.updatedAt,
        }),
      );
      setObjection(null);
      setEscalationReason("");
    } catch (err) {
      setError(getApiErrorMessage(err, t("mobile:dispute.errors.escalateFailed")));
      await load(true);
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function submitEvidence() {
    if (!detail || detail.status !== "NeedMoreEvidence") return;
    const reference = detail.inspectionReports.find(report => report.id === referenceReportId);
    if (!evidenceMessage.trim() && evidenceFiles.length === 0 && !reference) return;
    const actor = detail.customerId === userId ? "Customer" : detail.ownerId === userId ? "Owner" : null;
    if (!actor || ![actor, "Both"].includes(detail.evidenceRequestedFrom ?? "")) return;
    if (actionLock.current) return;
    actionLock.current = true; requestId.current++;
    setError("");
    setBusy(true);
    try {
      const uploaded =
        evidenceFiles.length > 0
          ? await uploadDisputeEvidenceImages(evidenceFiles.map(toDisputeUpload))
          : { urls: [], tokens: [] };
      setDetail(
        await addDisputeEvidence(detail.id, {
          message: [evidenceMessage.trim(), reference && t("disputes:evidenceSubmit.referenceMessage", { type: reference.type === "CheckIn" ? "check-in" : "check-out", date: formatDisputeDateTime(reference.createdAt) })].filter(Boolean).join("\n"),
          evidenceUrls: uploaded.urls.join("\n") || null,
          evidenceUploadTokens: uploaded.tokens,
          updatedAt: detail.updatedAt,
        }),
      );
      setEvidenceFiles([]);
      setEvidenceMessage("");
      setReferenceReportId(null);
    } catch (err) {
      setError(getApiErrorMessage(err, t("disputes:errors.submitEvidenceFailed")));
      await load(true);
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.brand} size="large" />
      </View>
    );
  }

  if (error && !detail) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <Pressable onPress={() => void load()} style={styles.retryButton}>
          <Text style={styles.retryText}>{t("common:retry")}</Text>
        </Pressable>
        <Pressable onPress={onBack} style={styles.ghostButton}>
          <Text style={styles.ghostText}>{t("booking:detail.back")}</Text>
        </Pressable>
      </View>
    );
  }

  if (!detail) return null;

  const partyRole = detail.customerId === userId ? "Customer" : detail.ownerId === userId ? "Owner" : null;
  const allocation = detail.compensationTotalAmount != null && detail.customerResponsibilityPercent != null
    ? compensationAllocation(detail.compensationTotalAmount, detail.customerResponsibilityPercent) : null;
  const referenceReport = detail.inspectionReports.find(report => report.id === referenceReportId);
  const requestedParty =
    partyRole && (detail.evidenceRequestedFrom === "Both" || detail.evidenceRequestedFrom === partyRole);
  const myAccepted = partyRole === "Customer" ? detail.customerAccepted : detail.ownerAccepted;
  const myExternalConfirmed =
    partyRole === "Customer" ? detail.customerExternalConfirmed : detail.ownerExternalConfirmed;
  const evidenceRounds = getEvidenceRounds(detail);
  const evidenceProgress = getDisputeEvidenceProgress(detail);
  const pendingActions: { section: PendingSection; label: string }[] = [];
  if (partyRole) {
    if (detail.status === "NeedMoreEvidence" && requestedParty && !evidenceProgress.responded.has(partyRole)) {
      pendingActions.push({ section: "evidenceRequest", label: t("mobile:dispute.pending.evidence") });
    }
    if (detail.reportType !== "TrafficFine") {
      if (detail.status === "DecisionIssued" && !myAccepted) {
        pendingActions.push({ section: "decision", label: t("mobile:dispute.pending.decision") });
      }
      if (detail.status === "AwaitingExternalSettlement" && !myExternalConfirmed) {
        pendingActions.push({ section: "settlement", label: t("mobile:dispute.pending.settlement") });
      }
    } else if (detail.status !== "Resolved" && detail.trafficFine) {
      const fine = detail.trafficFine;
      const pendingProof = fine.paymentProofs.find(proof => proof.status === "Pending");
      if (partyRole === "Customer" && fine.status === "AwaitingCustomerResponse") {
        pendingActions.push({ section: "trafficFine", label: t("mobile:dispute.pending.fineResponse") });
      } else if (partyRole === "Customer" && fine.status === "AwaitingPayment") {
        pendingActions.push({ section: "trafficFine", label: t("mobile:dispute.pending.fineProof") });
      } else if (partyRole === "Owner" && !["Resolved", "Rejected"].includes(fine.status) && fine.paymentMode === "ReimburseOwner"
        && pendingProof && !pendingProof.ownerReceiptConfirmedAt) {
        pendingActions.push({ section: "trafficFine", label: t("mobile:dispute.pending.fineReceipt") });
      }
    }
  }

  function showPendingAction(section: PendingSection) {
    if (section !== "trafficFine") {
      const expandedSection = section === "decision" ? "resolution" : section;
      setOpenSections(previous => new Set([...previous, expandedSection]));
    }
    const y = actionOffsets.current[section];
    if (y != null) {
      const offset = section === "trafficFine" ? fineActionOffset.current : 0;
      scrollRef.current?.scrollTo({ y: Math.max(0, y + offset - 12), animated: true });
    }
  }

  const awaitingDecision = detail.reportType !== "TrafficFine" && detail.status === "DecisionIssued";
  const review = canRequestAdminReview(detail, userId);
  const canObject = (review || canParticipantEscalate(detail, userId)) && (!myAccepted || detail.reportType === "TrafficFine");
  const proposalKey = detail.decisionIssuedAt || "fine";
  const disagreeing = canObject && objection === proposalKey;
  const payer = (partyRole === "Customer") === (detail.compensationDirection === "CustomerPaysOwner");
  const feedback = canObject ? (
    !disagreeing ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => setObjection(proposalKey)} style={styles.secondaryButton}>
      <Text style={styles.secondaryText}>{t("disputes:guide.disagree")}</Text>
    </Pressable> : <View style={styles.stack}>
      <Text style={styles.body}>{t("disputes:guide.reviewHint")}</Text>
      <Text style={styles.label}>{t(review ? "disputes:guide.reason" : "disputes:decision.escalateReasonLabel")}</Text>
      <TextInput accessibilityLabel={t(review ? "disputes:guide.reason" : "disputes:decision.escalateReasonLabel")} editable={!busy} value={escalationReason} onChangeText={setEscalationReason} multiline placeholder={t("disputes:decision.reasonPlaceholder")} placeholderTextColor={theme.placeholder} style={[styles.input, styles.multiline]} />
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => setObjection(null)} style={styles.secondaryButton}>
        <Text style={styles.secondaryText}>{t("disputes:guide.reset")}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy || !escalationReason.trim(), busy }} disabled={busy || !escalationReason.trim()} onPress={() => void submitEscalate()} style={[styles.primaryButton, (busy || !escalationReason.trim()) && styles.disabled]}>
        {busy ? <ActivityIndicator color={theme.onBrand} /> : <Text style={styles.primaryText}>{t(review ? "disputes:guide.review" : "disputes:decision.escalateDisagree")}</Text>}
      </Pressable>
    </View>
  ) : null;
  const isPending = (section: PendingSection) => pendingActions.some(action => action.section === section);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile:dispute.a11y.back")}
          disabled={busy}
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t("disputes:detail.title")}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("disputes:detail.refresh")} disabled={busy} onPress={() => void load(true)} style={styles.refreshButton}><Text style={styles.link}>{t("mobile:dispute.detail.refresh")}</Text></Pressable>
      </View>
       <ScrollView ref={scrollRef} contentContainerStyle={styles.scrollBody} keyboardShouldPersistTaps="handled">
      <View style={styles.headerCard}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>
            {problemLabels[detail.reportType] ?? detail.reportType}
          </Text>
          {(() => {
            const st = getDisputeStatusStyle(detail.status, mode);
            return (
              <View style={[styles.badge, { backgroundColor: st.bg, borderColor: st.border }]}>
                <View style={[styles.dot, { backgroundColor: st.dot }]} />
                <Text style={[styles.badgeText, { color: st.text }]}>
                  {disputeStatusLabels[detail.status] ?? detail.status}
                </Text>
              </View>
            );
          })()}
        </View>
        <View style={styles.tagRow}>
          <View style={styles.typeChip}>
            <Text style={styles.typeChipText}>{detail.bookingCode} · #{detail.id}</Text>
          </View>
          {isAdminDispute(detail) ? (
            <View style={styles.adminChip}>
              <Text style={styles.adminChipText}>{t("disputes:detail.adminManaged")}</Text>
            </View>
          ) : null}
          {detail.reportType === "TrafficFine" && detail.trafficFine?.isOverdue ? (
            <View style={styles.overdueChip}>
              <Text style={styles.overdueChipText}>{t("mobile:dispute.detail.overdue")}</Text>
            </View>
          ) : null}
        </View>
         {!openSections.has("info") && <Text numberOfLines={2} style={styles.descriptionPreview}>{detail.description}</Text>}
       </View>
       <DisputeWorkflowSummary dispute={detail} role={role} userId={userId} />
      {error ? <View accessibilityRole="alert" style={styles.errorBox}><Text style={styles.error}>{error}</Text><Text style={styles.muted}>{t("disputes:handoff.draftPreserved")}</Text></View> : null}

      {detail.resolution || awaitingDecision ? (
        <View onLayout={event => { actionOffsets.current.decision = event.nativeEvent.layout.y; }}
          style={isPending("decision") ? styles.pendingOutline : undefined}>
          <Collapsible
            title={t(detail.adminCloseReason || ["Investigating", "NeedMoreEvidence", "Escalated"].includes(detail.status) ? "disputes:guide.old" : detail.resolution ? "disputes:detail.resolutionTitle" : "disputes:decision.title")}
            icon="✓"
            accent={theme.brand}
            open={openSections.has("resolution")}
            onToggle={() => toggleSection("resolution")}
          >
            {detail.resolution ? <>
              <View style={styles.resultBox}>
                <Text style={styles.body}>{detail.resolution}</Text>
              </View>
              {detail.reportType === "Payment" && detail.paymentAdjustmentNote ? (
                <Text style={styles.body}><Text style={styles.resultLabel}>{t("disputes:detail.paymentAdjustmentNote")}</Text> {detail.paymentAdjustmentNote}</Text>
              ) : null}
              {detail.reportType !== "TrafficFine" ? (
                <>
                  <Text style={styles.resultLabel}>{compensationDirectionLabels[detail.compensationDirection]}</Text>
                  {detail.compensationDirection !== "NoCompensation" && <Text style={styles.resultLabel}>{t("disputes:detail.referenceCompensation")} {formatDisputeMoney(detail.finalCompensationAmount)}</Text>}
                   {allocation && detail.compensationTotalAmount != null && detail.customerResponsibilityPercent != null && detail.ownerResponsibilityPercent != null ? <View style={styles.allocation}>
                     {detail.customerResponsibilityPercent > 0 && detail.ownerResponsibilityPercent > 0 ? <Text style={styles.resultLabel}>{t("disputes:allocation.bothParties")}</Text> : null}
                    <Text style={styles.resultLabel}>{t("disputes:allocation.total")}</Text><Text style={styles.amount}>{formatDisputeMoney(detail.compensationTotalAmount)}</Text>
                    <View style={styles.partyRow}><View style={styles.partyBox}><Text style={styles.resultLabel}>{t("disputes:allocation.customerShare", { percent: detail.customerResponsibilityPercent })}</Text><Text style={styles.value}>{formatDisputeMoney(allocation.customerAmount)}</Text></View>
                      <View style={styles.partyBox}><Text style={styles.resultLabel}>{t("disputes:allocation.ownerShare", { percent: detail.ownerResponsibilityPercent })}</Text><Text style={styles.value}>{formatDisputeMoney(allocation.ownerAmount)}</Text></View></View>
                  </View> : null}
                  {detail.contactAuthoritiesIfUnresolved ? <View style={styles.notice}><Text style={styles.value}>{t("disputes:authorities.label")}</Text><Text style={styles.body}>{t("disputes:authorities.savedHint")}</Text></View> : null}
                  <Text style={styles.body}>{t("disputes:detail.proposalOnly")}</Text>
                </>
              ) : null}
            </> : null}
            {awaitingDecision ? (
              <View style={styles.decisionBlock}>
                {detail.resolution ? <Text style={styles.sectionTitle}>{t("disputes:decision.title")}</Text> : null}
                <Text style={styles.body}>{t(myAccepted ? "disputes:guide.done" : "disputes:decision.reviewHint")}</Text>
                {detail.externalSettlementAmount > 0 ? <View style={styles.resultBox}>
                  <Text style={styles.label}>{t(payer ? "disputes:guide.paid" : "disputes:guide.received")}</Text>
                  <Text style={styles.amount}>{formatDisputeMoney(detail.externalSettlementAmount)}</Text>
                </View> : <Text style={styles.body}>{t("disputes:guide.noTransfer")}</Text>}
                {feedback}
                {partyRole && !myAccepted && !disagreeing ? (
                  <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy || myAccepted, busy }} disabled={busy || myAccepted} onPress={() => void acceptResult()} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, (busy || myAccepted) && styles.disabled]}>
                    {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.primaryText}>{t("disputes:decision.accept")}</Text>}
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </Collapsible>
        </View>
      ) : null}

      {detail.reportType !== "TrafficFine" && detail.status === "AwaitingExternalSettlement" ? (
        <View onLayout={event => { actionOffsets.current.settlement = event.nativeEvent.layout.y; }}
          style={isPending("settlement") ? styles.pendingOutline : undefined}>
          <Collapsible
            title={t("disputes:settlementConfirm.title")}
            icon="₫"
            accent={theme.brand}
            open={openSections.has("settlement")}
            onToggle={() => toggleSection("settlement")}
          >
            {detail.compensationDirection === "CustomerPaysOwner" && partyRole === "Customer" && !detail.customerExternalConfirmed ? (
              <OwnerPaymentCard payment={detail.ownerPayment} />
            ) : null}
            {detail.compensationDirection === "CustomerPaysOwner" && partyRole === "Customer" && !detail.customerExternalConfirmed ? (
              <Text style={styles.body}>
                {t("disputes:settlementConfirm.externalFullAmount", { amount: formatDisputeMoney(detail.externalSettlementAmount) })}
              </Text>
            ) : null}
            <Text style={styles.body}>{t("disputes:guide.settlement")}</Text>
            {partyRole && !myExternalConfirmed ? (
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={() => void confirmExternal()} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, busy && styles.disabled]}>
                {busy ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.primaryText}>
                    {(partyRole === "Customer") === (detail.compensationDirection === "CustomerPaysOwner")
                      ? t("disputes:settlementConfirm.confirmPaid")
                      : t("disputes:settlementConfirm.confirmReceived")}
                  </Text>
                )}
              </Pressable>
            ) : null}
          </Collapsible>
        </View>
      ) : null}

      {detail.reportType === "TrafficFine" ? (
        <View onLayout={event => { actionOffsets.current.trafficFine = event.nativeEvent.layout.y; }}
          style={isPending("trafficFine") ? styles.pendingOutline : undefined}>
        <TrafficFinePanel dispute={detail} disabled={busy} onActionLayout={y => { fineActionOffset.current = y; }} onBusyChange={pending => { actionLock.current = pending; if (pending) requestId.current++; setBusy(pending); }} onChange={updated => { requestId.current++; setDetail(updated); }} />
        </View>
      ) : null}

      {detail.reportType === "TrafficFine" ? feedback : null}

      {requestedParty && detail.status === "NeedMoreEvidence" ? (
        <View onLayout={event => { actionOffsets.current.evidenceRequest = event.nativeEvent.layout.y; }}
          style={isPending("evidenceRequest") ? styles.pendingOutline : undefined}>
          <Collapsible
            title={t("disputes:evidenceSubmit.title")}
            icon="↑"
            accent={theme.brand}
            open={openSections.has("evidenceRequest")}
            onToggle={() => toggleSection("evidenceRequest")}
          >
            {detail.evidenceRequestMessage ? <Text style={styles.warn}>{detail.evidenceRequestMessage}</Text> : null}
            {partyRole && evidenceProgress.responded.has(partyRole) ? <Text style={styles.muted}>{t("disputes:workflow.evidenceAlreadySent")}</Text> : null}
            {detail.inspectionReports.length > 0 ? <View style={styles.stack}>
              <Text style={styles.label}>{t("disputes:evidenceSubmit.referenceReport")}</Text>
              {detail.inspectionReports.map(report => <Pressable key={report.id} accessibilityRole="button" accessibilityState={{ selected: referenceReportId === report.id, disabled: busy }} disabled={busy} onPress={() => setReferenceReportId(current => current === report.id ? null : report.id)} style={[styles.secondaryButton, referenceReportId === report.id && { borderColor: theme.brand, backgroundColor: theme.brandSoft }]}>
                <Text style={styles.secondaryText}>{referenceReportId === report.id ? "✓ " : ""}{report.type === "CheckIn" ? "Check-in" : "Check-out"} · {formatDisputeDateTime(report.createdAt)}</Text>
              </Pressable>)}
              <Text style={styles.muted}>{t("disputes:evidenceSubmit.referenceHint")}</Text>
            </View> : null}
            <Text style={styles.label}>{t("mobile:dispute.detail.responseLabel")}</Text>
            <TextInput accessibilityLabel={t("mobile:dispute.detail.responseLabel")} editable={!busy} value={evidenceMessage} onChangeText={setEvidenceMessage} multiline placeholder={t("disputes:evidenceSubmit.messagePlaceholder")} placeholderTextColor={theme.placeholder} style={[styles.input, styles.multiline]} />
            <Pressable accessibilityRole="button" disabled={!photoPicker.canPick} onPress={() => void photoPicker.pick()} style={styles.secondaryButton}>
              <Text style={styles.secondaryText}>{t("mobile:dispute.detail.pickEvidence", { count: evidenceFiles.length, max: MAX_EVIDENCE_IMAGES })}</Text>
            </Pressable>
            <PhotoPreview photos={evidenceFiles} disabled={busy} onRemove={index => setEvidenceFiles(prev => prev.filter((_, i) => i !== index))} />
             <Pressable
              accessibilityRole="button"
               accessibilityState={{ disabled: busy || (!evidenceMessage.trim() && evidenceFiles.length === 0 && !referenceReport), busy }}
               disabled={busy || (!evidenceMessage.trim() && evidenceFiles.length === 0 && !referenceReport)}
              onPress={() => void submitEvidence()}
               style={[styles.primaryButton, (busy || (!evidenceMessage.trim() && evidenceFiles.length === 0 && !referenceReport)) && styles.disabled]}
            >
              {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.primaryText}>{t("disputes:evidenceSubmit.submit")}</Text>}
            </Pressable>
          </Collapsible>
        </View>
      ) : null}

      {evidenceRounds.length > 0 ? (
        <View style={styles.stack}>
          <Text accessibilityRole="header" style={styles.resultLabel}>{t("disputes:detail.submissionsTitle")}</Text>
          {evidenceRounds.map((round, index) => {
            const key = `${detail.id}-${round.requestedAt ?? "earlier"}`;
            const open = expandedRounds[key] ?? (index === 0);
            const title = round.number ? t("disputes:detail.evidenceRound", { number: round.number }) : t("disputes:detail.unmatchedEvidence");
            return (
              <Collapsible
                key={key}
                title={`${title} · ${t("disputes:detail.responseCount", { count: round.submissions.length })}`}
                icon="✉"
                accent={theme.brand}
                open={open}
                onToggle={() => setExpandedRounds(current => ({ ...current, [key]: !open }))}
              >
                {round.requestedAt && <Text style={styles.muted}>{formatDisputeDateTime(round.requestedAt)}</Text>}
                {round.message ? <Text style={styles.body}>{round.message}</Text> : null}
                {!round.submissions.length && <Text style={styles.muted}>{t("disputes:detail.noEvidenceResponses")}</Text>}
                {round.submissions.map((submission) => (
                  <View key={submission.id} style={styles.submission}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.value}>{submission.submittedByName}</Text>
                      <Text style={styles.muted}>{formatAuditRole(submission.submittedRole)}</Text>
                    </View>
                    <Text style={styles.body}>{submission.message}</Text>
                    <View style={styles.grid}>
                      {evidenceList(submission.evidenceUrls).map((url) => (
                        <Pressable key={url} style={{ width: 140 }} onPress={() => setViewingImage(url)}>
                          <PreviewImage uri={url} label={t("bookingGuide:view", { index: 1 })} />
                        </Pressable>
                      ))}
                    </View>
                    <Text style={styles.muted}>{formatDisputeDateTime(submission.createdAt)}</Text>
                  </View>
                ))}
              </Collapsible>
            );
          })}
        </View>
      ) : null}

      {evidenceList(detail.evidenceUrls).length > 0 ? (
        <Collapsible
          title={`${t("disputes:detail.initialEvidence")} · ${evidenceList(detail.evidenceUrls).length}`}
          icon="▣"
          accent={theme.brand}
          open={openSections.has("evidence")}
          onToggle={() => toggleSection("evidence")}
        >
          <View style={styles.grid}>
            {evidenceList(detail.evidenceUrls).map((url) => (
              <Pressable key={url} style={{ width: 140 }} onPress={() => setViewingImage(url)}>
                <PreviewImage uri={url} label={t("bookingGuide:view", { index: 1 })} />
              </Pressable>
            ))}
          </View>
        </Collapsible>
      ) : null}

      <Collapsible
        title={t("mobile:dispute.detail.infoTitle")}
        icon="◉"
        accent={theme.brand}
        open={openSections.has("info")}
        onToggle={() => toggleSection("info")}
      >
        <View style={styles.partyRow}>
          <View style={styles.partyBox}>
            <Text style={styles.partyLabel}>{t("mobile:dispute.detail.customerUpper")}</Text>
            <Text style={styles.value}>{detail.customerName}</Text>
          </View>
          <View style={styles.partyBox}>
            <Text style={styles.partyLabel}>{t("mobile:dispute.detail.ownerUpper")}</Text>
            <Text style={styles.value}>{detail.ownerName}</Text>
          </View>
        </View>
        <View style={styles.descBox}>
          <Text style={styles.body}>{detail.description}</Text>
        </View>
        <Text style={styles.muted}>{t("mobile:dispute.detail.openedAt", { date: formatDisputeDateTime(detail.createdAt) })}</Text>
      </Collapsible>

       <Collapsible title={t("disputes:guide.documents")} icon="▤" open={openSections.has("documents")} onToggle={() => toggleSection("documents")}>
         <DisputeBookingDocuments bookingId={detail.bookingId} userId={userId} reports={detail.inspectionReports} />
       </Collapsible>
       {partyRole ? <BookingAssistance key={detail.bookingId} bookingId={detail.bookingId} bookingCode={detail.bookingCode} /> : null}

      {detail.auditLogs.length > 0 ? (
        <Collapsible
          title={`${t("disputes:audit.title")} · ${detail.auditLogs.length}`}
          icon="◷"
          accent={theme.muted}
          open={openSections.has("audit")}
          onToggle={() => toggleSection("audit")}
        >
          <View style={styles.timeline}>
            {detail.auditLogs.map((log, index) => {
              const entries = parseAuditDetailEntries(log.newValue, "Dispute");
              const isLast = index === detail.auditLogs.length - 1;
              return (
                <View key={log.id} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View style={styles.timelineDot} />
                    {!isLast ? <View style={styles.timelineLine} /> : null}
                  </View>
                  <View style={styles.timelineContent}>
                    <Text style={styles.value}>{formatAuditAction(log.action)}</Text>
                    <Text style={styles.muted}>
                      {log.actorName} · {formatAuditRole(log.actorRole)} · {formatDisputeDateTime(log.createdAt)}
                    </Text>
                    {entries.length > 0 && !(entries.length === 1 && !entries[0]?.label && entries[0]?.value === "—") ? (
                      <View style={styles.auditDetailBox}>
                        {entries.map((entry, entryIndex) => (
                          <Text key={`${log.id}-${entryIndex}`} style={styles.auditDetailText}>
                            {entry.label ? (
                              <Text style={styles.auditDetailLabel}>{entry.label}: </Text>
                            ) : null}
                            {entry.value}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </Collapsible>
      ) : null}

      {viewingImage ? <PhotoViewer uri={viewingImage} onClose={() => setViewingImage(null)} /> : null}
       <DisputePdfButton disputeId={detail.id} disabled={busy} />
       </ScrollView>
       {pendingActions.length > 0 ? (
         <View style={styles.pendingBox} accessibilityLiveRegion="polite">
           <Text style={styles.pendingTitle}>{t("mobile:dispute.pending.title")}</Text>
           {pendingActions.map(action => (
             <Pressable
               key={action.section}
               accessibilityRole="button"
               onPress={() => showPendingAction(action.section)}
               style={({ pressed }) => [styles.pendingLink, pressed && styles.pressed]}
             >
               <Text style={styles.pendingLabel}>{action.label}</Text>
             </Pressable>
           ))}
         </View>
       ) : null}
    </View>
  );
}

function Collapsible({
  title,
  icon,
  accent,
  open,
  onToggle,
  children,
}: {
  title: string;
  icon?: string;
  accent?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const tint = accent ?? theme.brand;
  return (
    <View style={styles.section}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle} style={({ pressed }) => [styles.sectionHeader, pressed && styles.pressed]}>
        <View style={styles.sectionTitleRow}>
          {icon ? <Text style={[styles.sectionIcon, { color: tint }]}>{icon}</Text> : null}
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
        <View style={styles.chevronCircle}>
          <Text style={styles.sectionChevron}>{open ? "▲" : "▼"}</Text>
        </View>
      </Pressable>
      {open ? <View style={styles.sectionBody}>{children}</View> : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    pendingBox: { backgroundColor: theme.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingVertical: 8, paddingHorizontal: 16, gap: 5 },
    pendingTitle: { color: theme.muted, fontSize: 12, fontWeight: "700" },
    pendingLabel: { color: theme.onBrand, fontSize: 14, fontWeight: "600", flex: 1, textAlign: "center" },
    pendingLink: { minHeight: 44, paddingHorizontal: 12, borderRadius: 10, backgroundColor: theme.brand, flexDirection: "row", alignItems: "center" },
    pendingOutline: { borderRadius: 14 },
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
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: theme.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
    },
    backButtonPlaceholder: { width: 32, height: 32 },
    refreshButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
    backText: { color: theme.text, fontSize: 22, fontWeight: "600", marginTop: -2 },
    headerTitle: { color: theme.text, fontSize: 16, fontWeight: "700" },
    scrollBody: { padding: 16, gap: 12, paddingBottom: 40, backgroundColor: theme.background },
    body: { color: theme.text, fontSize: 14, lineHeight: 22 },
    resultLabel: { color: theme.text, fontSize: 14, lineHeight: 22, fontWeight: "700" },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 20 },
    link: { color: theme.brand, fontSize: 13, fontWeight: "600" },
    descriptionPreview: { color: theme.muted, fontSize: 13, lineHeight: 20 },
    headerCard: { gap: 6, paddingHorizontal: 2 },
    title: { color: theme.text, fontSize: 15, fontWeight: "700", flex: 1, lineHeight: 20 },
    titleRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 },
    badge: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5, flexShrink: 1 },
    dot: { width: 7, height: 7, borderRadius: 4 },
    badgeText: { fontSize: 11, fontWeight: "600" },
    tagRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
    typeChip: { backgroundColor: theme.surfaceAlt, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
    typeChipText: { color: theme.text, fontSize: 12, fontWeight: "700" },
    adminChip: { backgroundColor: theme.brandSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
    adminChipText: { color: theme.brand, fontSize: 12, fontWeight: "600" },
    overdueChip: { backgroundColor: theme.dangerSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
    overdueChipText: { color: theme.danger, fontSize: 12, fontWeight: "600" },
    status: { color: theme.brand, fontSize: 12, fontWeight: "600" },
    problem: { color: theme.text, fontSize: 14, fontWeight: "700" },
    muted: { color: theme.muted, fontSize: 12 },
    value: { color: theme.text, fontSize: 13, fontWeight: "600" },
    error: { color: theme.danger, fontSize: 13, fontWeight: "600" },
    warn: { color: theme.text, backgroundColor: theme.surfaceAlt, borderRadius: 10, padding: 12, fontSize: 13, lineHeight: 21 },
    errorBox: { gap: 6, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.dangerBorder, backgroundColor: theme.dangerSoft },
    retryButton: { borderWidth: 1, borderColor: theme.brandBorder, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10 },
    retryText: { color: theme.brand, fontSize: 14, fontWeight: "600" },
    ghostButton: { borderRadius: 12, borderWidth: 1, borderColor: theme.border, paddingVertical: 12, alignItems: "center" },
    ghostText: { color: theme.muted, fontSize: 14, fontWeight: "600" },
    stack: { gap: 10 },
    partyRow: { flexDirection: "row", gap: 8 },
    partyBox: { flex: 1, gap: 4, borderRadius: 12, backgroundColor: theme.surfaceAlt, padding: 12 },
    partyLabel: { color: theme.muted, fontSize: 11, fontWeight: "600", letterSpacing: 0.5 },
    descBox: { borderLeftWidth: 3, borderLeftColor: theme.brandBorder, backgroundColor: theme.surfaceAlt, borderRadius: 10, padding: 12 },
    decisionBlock: { gap: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
    resultBox: { borderRadius: 12, backgroundColor: theme.surfaceAlt, padding: 14 },
    allocation: { gap: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
    amount: { color: theme.text, fontSize: 22, fontWeight: "600", fontVariant: ["tabular-nums"] },
    notice: { gap: 8, padding: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.surface },
    section: { borderWidth: 1, borderColor: theme.border, borderRadius: 12, overflow: "hidden", backgroundColor: theme.surface },
    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 13, backgroundColor: "transparent" },
    sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
    sectionIcon: { fontSize: 14, fontWeight: "600" },
    sectionTitle: { color: theme.text, fontSize: 14, fontWeight: "700", flex: 1 },
    chevronCircle: { width: 26, height: 26, borderRadius: 13, backgroundColor: theme.surfaceAlt, alignItems: "center", justifyContent: "center" },
    sectionChevron: { color: theme.muted, fontSize: 10 },
    sectionBody: { gap: 10, padding: 14, paddingTop: 4 },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    thumb: { width: 104, height: 104, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border },
    label: { color: theme.text, fontSize: 13, fontWeight: "600" },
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
    multiline: { minHeight: 80, textAlignVertical: "top" },
    fileRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    fileName: { color: theme.text, fontSize: 12, flex: 1 },
    removeText: { color: theme.danger, fontSize: 12, fontWeight: "600" },
    actionBox: { gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 14, padding: 16, backgroundColor: theme.surface },
    primaryButton: { minHeight: 48, borderRadius: 10, backgroundColor: theme.brand, paddingHorizontal: 16, paddingVertical: 13, alignItems: "center", justifyContent: "center" },
    primaryText: { color: theme.onBrand, fontSize: 14, fontWeight: "600", textAlign: "center", lineHeight: 20 },
    secondaryButton: { minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: theme.brandBorder, backgroundColor: theme.surface, paddingHorizontal: 16, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
    secondaryText: { color: theme.brand, fontSize: 14, fontWeight: "600", textAlign: "center", lineHeight: 20 },
    pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
    disabled: { opacity: 0.4 },
    rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    submission: { gap: 6, borderRadius: 12, backgroundColor: theme.surfaceAlt, padding: 12 },
    auditRow: { gap: 2, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: theme.brandBorder },
    timeline: { gap: 0 },
    timelineRow: { flexDirection: "row", gap: 10 },
    timelineRail: { alignItems: "center", width: 14 },
    timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.brand, marginTop: 4 },
    timelineLine: { width: 2, flex: 1, backgroundColor: theme.border, borderRadius: 1, marginVertical: 4 },
    timelineContent: { flex: 1, gap: 3, paddingBottom: 16 },
    auditDetailBox: { gap: 3, borderRadius: 10, backgroundColor: theme.surfaceAlt, padding: 10, marginTop: 4 },
    auditDetailText: { color: theme.text, fontSize: 12, lineHeight: 17 },
    auditDetailLabel: { fontWeight: "700" },
    viewer: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center", padding: 16 },
    fullImage: { width: "100%", height: "80%" },
    viewerHint: { color: "#fff", fontSize: 12, marginTop: 10 },
  });
