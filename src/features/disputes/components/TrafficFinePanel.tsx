import { MAX_EVIDENCE_IMAGES, toDisputeUpload, type DisputeEvidence } from "../disputeEvidence";
import { useDisputePhotoPicker } from "../useDisputePhotoPicker";
import PhotoPreview from "@/components/PhotoPreview";
import VietnamDateTimeField from "@/features/booking/components/VietnamDateTimeField";
import { useMemo, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  evidenceList,
  formatDisputeDateTime,
  formatDisputeMoney,
  trafficFineStatusLabels,
} from "@/features/disputes/components/disputeLabels";
import { getFineStatusStyle } from "@/features/disputes/components/disputeStatusStyles";
import {
  getDisputeById,
  updateTrafficFine,
  uploadDisputeEvidenceImages,
} from "@/features/disputes/disputeService";
import type { DisputeDetailResponse } from "@/features/disputes/types";
import { parseVietnamDateTime, validProofAssets } from "@/features/disputes/components/TrafficFineCreateFields";
import OwnerPaymentCard from "./OwnerPaymentCard";

// Port RN của FrontEnd TrafficFinePanel — chỉ phần khách/chủ xe
// (xác minh/escalate của staff không có trên mobile).
export default function TrafficFinePanel({
  dispute,
  onChange,
  onBusyChange,
  onActionLayout,
  disabled = false,
}: {
  dispute: DisputeDetailResponse;
  onChange: (detail: DisputeDetailResponse) => void;
  onBusyChange?: (busy: boolean) => void;
  onActionLayout?: (y: number) => void;
  disabled?: boolean;
}) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const userId = useAuthStore((state) => state.user?.userId);
  const [note, setNote] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [reference, setReference] = useState("");
  const [files, setFiles] = useState<DisputeEvidence[]>([]);
  const [proofAttempted, setProofAttempted] = useState(false);
  const actionLock = useRef(false);
  const [busy, setBusy] = useState(false);
  const pendingAction = busy || disabled;
  const [error, setError] = useState("");
  const photoPicker = useDisputePhotoPicker(files.length, pendingAction, photos => setFiles(current => [...current, ...photos]), setError);
  const paymentDate = parseVietnamDateTime(paidAt);
  const transactionReference = reference.trim();
  const proofInvalid = !paymentDate || !transactionReference || !validProofAssets(files);

  const fine = dispute.trafficFine;
  if (!fine) {
    return (
      <View style={styles.oldBox}>
        <Text style={styles.title}>{t("disputes:trafficFine.legacyTitle")}</Text>
        <Text style={styles.body}>{t("disputes:trafficFine.legacyDescription")}</Text>
      </View>
    );
  }

  const terminal = dispute.status === "Resolved" || ["Resolved", "Rejected", "Closed"].includes(fine.status);
  const customer = userId === dispute.customerId && !terminal;
  const owner = userId === dispute.ownerId && !terminal;
  const pending = fine.paymentProofs.find((p) => p.status === "Pending");

  async function act(
    action: "respond" | "respond-rejection" | "payment-proof" | "confirm-owner-receipt",
    extra: { acceptResponsibility?: boolean; acceptRejection?: boolean } = {},
  ) {
    if (actionLock.current || disabled) return;
    const current = fine;
    if (!current) return;
    if (action === "payment-proof" && proofInvalid) {
      setError("");
      setProofAttempted(true);
      return;
    }
    actionLock.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      let evidence: { urls: string[]; tokens: string[] } | undefined;
      if (action === "payment-proof") {
        evidence = await uploadDisputeEvidenceImages(
          files.map(toDisputeUpload),
        );
      }
      const updated = await updateTrafficFine(dispute.id, action, {
        expectedVersion: current.version,
        note,
        ...extra,
        ...(evidence && paymentDate
          ? {
              amount: current.amount,
              paidAt: paymentDate,
              transactionReference,
              evidenceUrls: evidence.urls.join("\n"),
              evidenceUploadTokens: evidence.tokens,
            }
          : {}),
      });
      onChange(updated);
      setNote("");
      setFiles([]);
      setPaidAt("");
      setReference("");
      setProofAttempted(false);
    } catch (err) {
      setError(getApiErrorMessage(err, err instanceof Error ? err.message : t("disputes:trafficFine.toastTryAgain")));
      try {
        onChange(await getDisputeById(dispute.id));
      } catch {
        // Giữ chi tiết hiện tại khi mất mạng.
      }
    } finally {
      actionLock.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  }

  return (
    <View style={styles.box} accessibilityLabel={t("disputes:trafficFine.title")}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{t("disputes:trafficFine.title")}</Text>
        {(() => {
          const st = getFineStatusStyle(fine.status, mode);
          return (
            <View style={[styles.badge, { backgroundColor: st.bg, borderColor: st.border }]}>
              <View style={[styles.dot, { backgroundColor: st.dot }]} />
              <Text style={[styles.badgeText, { color: st.text }]}>
                {trafficFineStatusLabels[fine.status] ?? fine.status}
                {fine.isOverdue ? t("disputes:trafficFine.overdueSuffix") : ""}
              </Text>
            </View>
          );
        })()}
      </View>

      <View style={styles.kv}>
        <Text style={styles.label}>{t("disputes:trafficFine.noticeNumber")}</Text>
        <Text style={styles.value}>{fine.noticeNumber}</Text>
      </View>
      <View style={styles.kv}>
        <Text style={styles.label}>{t("disputes:trafficFine.issuingAuthority")}</Text>
        <Text style={styles.value}>{fine.issuingAuthority}</Text>
      </View>
      <View style={styles.kv}>
        <Text style={styles.label}>{t("disputes:trafficFine.licensePlate")}</Text>
        <Text style={styles.value}>{fine.licensePlate}</Text>
      </View>
      <View style={styles.kv}>
        <Text style={styles.label}>{t("disputes:trafficFine.amount")}</Text>
        <Text style={styles.value}>{formatDisputeMoney(fine.amount)}</Text>
      </View>
      <View style={styles.kv}>
        <Text style={styles.label}>{t("disputes:trafficFine.violationAt")}</Text>
        <Text style={styles.value}>{formatDisputeDateTime(fine.violationAt)}</Text>
      </View>
      <View style={styles.kv}>
        <Text style={styles.label}>{t("disputes:trafficFine.dueAt")}</Text>
        <Text style={styles.value}>{formatDisputeDateTime(fine.dueAt)}</Text>
      </View>
      <Text style={styles.muted}>
        <Text style={styles.label}>{t("disputes:trafficFine.rentalPeriod")}:</Text> {formatDisputeDateTime(fine.rentalStartAt)} → {formatDisputeDateTime(fine.rentalEndAt)}
      </Text>
      <Text style={styles.muted}>
        {fine.hasConfirmedRentalTimes
          ? t("disputes:trafficFine.rentalPeriodConfirmed")
          : t("disputes:trafficFine.rentalPeriodEstimated")}{" "}
        {fine.matchesRentalPeriod
          ? t("disputes:trafficFine.rentalPeriodMatch")
          : t("disputes:trafficFine.rentalPeriodMismatch")}
      </Text>
      <Text style={styles.body}>
        {fine.paymentMode === "ReimburseOwner"
          ? t("disputes:trafficFine.paymentModeReimburse")
          : t("disputes:trafficFine.paymentModeDirect")}
        {t("disputes:trafficFine.trackingNote")}
      </Text>
      {fine.ownerPaidAt ? (
        <Text style={styles.body}>
          {t("disputes:trafficFine.ownerPaidAt", { date: formatDisputeDateTime(fine.ownerPaidAt) })}
          {fine.ownerPaymentEvidenceUrls
            ? t("mobile:dispute.fine.receiptPhotos", { count: evidenceList(fine.ownerPaymentEvidenceUrls).length })
            : ""}
        </Text>
      ) : null}
      <PhotoPreview photos={evidenceList(fine.ownerPaymentEvidenceUrls).map(uri => ({ uri }))} />
      {(() => {
        const responseIsOlder = Boolean(
          fine.verifiedAt && fine.customerRespondedAt && new Date(fine.verifiedAt).getTime() > new Date(fine.customerRespondedAt).getTime(),
        );
        const verificationBlock = fine.verificationNote ? (
          <Text key="verification" style={styles.body}>
            <Text style={styles.label}>{t("disputes:trafficFine.verificationResultLabel")}</Text>{" "}{fine.verificationNote} ({formatDisputeDateTime(fine.verifiedAt)})
          </Text>
        ) : null;
        const authorityBlock = dispute.contactAuthoritiesIfUnresolved ? (
          <View key="authorities" style={styles.warn}>
            <Text style={styles.label}>{t("disputes:authorities.label")}</Text>
            <Text style={styles.body}>{t("disputes:authorities.savedHint")}</Text>
          </View>
        ) : null;
        const responseBlock = fine.customerRespondedAt ? (
          <Text key="response" style={styles.body}>
            <Text style={styles.label}>{t("disputes:trafficFine.customerResponseLabel")}</Text>{" "}{fine.customerResponse || t("disputes:trafficFine.responseAccepted")} ({formatDisputeDateTime(fine.customerRespondedAt)})
            {responseIsOlder ? (
              <Text style={styles.muted}>{" "}{t(fine.status === "AwaitingCustomerResponse" ? "disputes:trafficFine.previousResponseWaiting" : "disputes:trafficFine.previousResponse")}</Text>
            ) : null}
          </Text>
        ) : null;
        return responseIsOlder
          ? [responseBlock, verificationBlock, authorityBlock]
          : [verificationBlock, authorityBlock, responseBlock];
      })()}
      {dispute.adminCloseReason ? (
        <View style={styles.warn}>
          <Text style={styles.label}>{t("disputes:adminClose.closedTitle")}</Text>
          <Text style={styles.body}>{dispute.adminCloseReason}</Text>
          <Text style={styles.label}>{t("disputes:adminClose.authoritiesTitle")}</Text>
          <Text style={styles.body}>{t("disputes:adminClose.authoritiesNotice")}</Text>
        </View>
      ) : null}
      {fine.rejectionReason ? (
        <Text style={styles.warn}><Text style={styles.label}>{t("disputes:trafficFine.rejectionReasonLabel")}</Text>{" "}{t("disputes:trafficFine.rejectionReason", { reason: fine.rejectionReason })}</Text>
      ) : null}

      {fine.paymentProofs.length > 0 ? (
        <View style={styles.proofs}>
          <Text style={styles.title}>{t("disputes:trafficFine.proofHistory")}</Text>
          {fine.paymentProofs.map((p) => (
            <View key={p.id} style={styles.proof}>
              <Text style={styles.value}>
                {formatDisputeMoney(p.amount)} · {p.transactionReference} ·{" "}
                {p.status === "Approved"
                  ? t("disputes:trafficFine.proofApproved")
                  : p.status === "Rejected"
                    ? t("disputes:trafficFine.proofRejected")
                    : t("disputes:trafficFine.proofPending")}
              </Text>
              <Text style={styles.muted}><Text style={styles.label}>{t("disputes:trafficFine.proofPaidAtLabel")}</Text>{" "}{formatDisputeDateTime(p.paidAt)}</Text>
              <PhotoPreview photos={evidenceList(p.evidenceUrls).map(uri => ({ uri }))} />
              {p.note ? <Text style={styles.body}>{p.note}</Text> : null}
              {p.ownerReceiptConfirmedAt ? (
                <Text style={styles.body}>
                  <Text style={styles.label}>{t("disputes:trafficFine.ownerReceiptConfirmedAtLabel")}</Text>{" "}{formatDisputeDateTime(p.ownerReceiptConfirmedAt)}
                </Text>
              ) : null}
              {p.reviewNote ? (
                <Text style={styles.body}>
                  <Text style={styles.label}>{t("disputes:trafficFine.reviewResultLabel")}</Text>{" "}{p.reviewNote} ({formatDisputeDateTime(p.reviewedAt)})
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}

      {customer && fine.status === "AwaitingCustomerResponse" ? (
        <View style={styles.actions} onLayout={event => onActionLayout?.(event.nativeEvent.layout.y)}>
          <Text style={styles.body}>{t("disputes:trafficFine.acceptanceHint")}</Text>
          <Text style={styles.label}>{t("mobile:dispute.fine.dissentReasonLabel")}</Text>
          <TextInput editable={!pendingAction} value={note} onChangeText={setNote} maxLength={2000} multiline style={[styles.input, styles.multiline]} />
          <View style={styles.actionRow}>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: pendingAction, busy }} disabled={pendingAction} onPress={() => void act("respond", { acceptResponsibility: true })} style={[styles.primaryButton, styles.rowButton, pendingAction && styles.disabled]}>
              {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.primaryText}>{t("disputes:trafficFine.accept")}</Text>}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: pendingAction || !note.trim(), busy }}
              disabled={pendingAction || !note.trim()}
              onPress={() => void act("respond", { acceptResponsibility: false })}
              style={[styles.secondaryButton, styles.rowButton, (pendingAction || !note.trim()) && styles.disabled]}
            >
              <Text style={styles.secondaryText}>{t("disputes:trafficFine.dispute")}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {customer && fine.status === "AwaitingPayment" ? (
        <View style={styles.actions} onLayout={event => onActionLayout?.(event.nativeEvent.layout.y)}>
          {fine.paymentMode === "ReimburseOwner" ? <OwnerPaymentCard payment={dispute.ownerPayment} /> : null}
          <Text style={styles.title}>
            {t("disputes:trafficFine.submitProofTitle", {
              mode:
                fine.paymentMode === "ReimburseOwner"
                  ? t("disputes:trafficFine.submitProofModeReimburse")
                  : t("disputes:trafficFine.submitProofModeDirect"),
            })}
          </Text>
          <Text style={styles.body}>{t("disputes:trafficFine.amountToProve", { amount: formatDisputeMoney(fine.amount) })}</Text>
          <Text style={styles.label}>{t("disputes:trafficFine.noteLabel")}</Text>
          <TextInput
            accessibilityLabel={t("disputes:trafficFine.noteLabel")}
            editable={!pendingAction}
            value={note}
            onChangeText={setNote}
            maxLength={2000}
            multiline
            style={[styles.input, styles.multiline]}
          />
          <VietnamDateTimeField label={t("mobile:dispute.fine.paidAtLabel")} value={paidAt} onChange={setPaidAt} disabled={pendingAction} />
          <Text style={styles.label}>{t("disputes:trafficFine.referenceLabel")}</Text>
          <TextInput editable={!pendingAction} value={reference} onChangeText={setReference} maxLength={150} style={styles.input} />
          <Pressable accessibilityRole="button" disabled={!photoPicker.canPick} onPress={() => void photoPicker.pick()} style={styles.secondaryButton}>
            <Text style={styles.secondaryText}>{t("mobile:dispute.fine.pickProof", { count: files.length, max: MAX_EVIDENCE_IMAGES })}</Text>
          </Pressable>
          <PhotoPreview photos={files} disabled={pendingAction} onRemove={index => setFiles(prev => prev.filter((_, i) => i !== index))} />
          {proofAttempted && proofInvalid && !error ? <Text accessibilityRole="alert" style={styles.error}>{t("mobile:dispute.fine.proofRequired")}</Text> : null}
          <Pressable
            accessibilityRole="button"
            disabled={pendingAction}
            onPress={() => void act("payment-proof")}
            style={[styles.primaryButton, pendingAction && styles.disabled]}
          >
            {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.primaryText}>{t("disputes:trafficFine.submitProof")}</Text>}
          </Pressable>
        </View>
      ) : null}

      {owner && fine.paymentMode === "ReimburseOwner" && pending && !pending.ownerReceiptConfirmedAt ? (
        <Pressable onLayout={event => onActionLayout?.(event.nativeEvent.layout.y)} accessibilityRole="button" accessibilityState={{ disabled: pendingAction, busy }} disabled={pendingAction} onPress={() => void act("confirm-owner-receipt")} style={[styles.primaryButton, pendingAction && styles.disabled]}>
          {busy ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.primaryText}>{t("disputes:trafficFine.confirmReceipt", { amount: formatDisputeMoney(fine.amount) })}</Text>
          )}
        </Pressable>
      ) : null}

      {owner && fine.status === "AwaitingOwnerRejectionReview" ? (
        <View style={styles.actions} onLayout={event => onActionLayout?.(event.nativeEvent.layout.y)}>
          <Text style={styles.title}>{t("disputes:trafficFine.ownerRejectionReviewTitle")}</Text>
          <Text style={styles.body}>{t("disputes:trafficFine.ownerRejectionReviewHint")}</Text>
          <Text style={styles.label}>{t("disputes:trafficFine.ownerRejectionNoteLabel")}</Text>
          <TextInput
            editable={!pendingAction}
            value={note}
            onChangeText={setNote}
            maxLength={2000}
            multiline
            placeholder={t("disputes:trafficFine.ownerRejectionNotePlaceholder")}
            placeholderTextColor={theme.placeholder}
            style={[styles.input, styles.multiline]}
          />
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: pendingAction, busy }}
              disabled={pendingAction}
              onPress={() => void act("respond-rejection", { acceptRejection: true })}
              style={[styles.primaryButton, styles.rowButton, pendingAction && styles.disabled]}
            >
              {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.primaryText}>{t("disputes:trafficFine.acceptRejection")}</Text>}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: pendingAction || !note.trim(), busy }}
              disabled={pendingAction || !note.trim()}
              onPress={() => void act("respond-rejection", { acceptRejection: false })}
              style={[styles.secondaryButton, styles.rowButton, (pendingAction || !note.trim()) && styles.disabled]}
            >
              <Text style={styles.secondaryText}>{t("disputes:trafficFine.disputeRejection")}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    box: { gap: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, borderRadius: 14, padding: 16 },
    oldBox: { gap: 8, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, borderRadius: 14, padding: 16 },
    headerRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 },
    title: { color: theme.text, fontSize: 14, fontWeight: "800", flex: 1 },
    badge: { flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, flexShrink: 0 },
    dot: { width: 7, height: 7, borderRadius: 4 },
    badgeText: { fontSize: 11, fontWeight: "800" },
    status: { color: "#0284C7", fontSize: 12, fontWeight: "700" },
    kv: { gap: 1 },
    muted: { color: theme.muted, fontSize: 12 },
    value: { color: theme.text, fontSize: 13, fontWeight: "600" },
    body: { color: theme.text, fontSize: 14, lineHeight: 22 },
    warn: { color: theme.text, backgroundColor: theme.surfaceAlt, fontSize: 13, lineHeight: 21, borderRadius: 10, padding: 12 },
    error: { color: theme.danger, fontSize: 12, fontWeight: "600" },
    proofs: { gap: 8 },
    proof: { gap: 4, borderWidth: 1, borderColor: theme.border, borderRadius: 10, padding: 10 },
    actions: { gap: 8, marginTop: 4 },
    label: { color: theme.text, fontSize: 13, fontWeight: "700" },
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
    multiline: { minHeight: 70, textAlignVertical: "top" },
    actionRow: { gap: 10 },
    rowButton: { width: "100%" },
    primaryButton: { minHeight: 48, borderRadius: 10, backgroundColor: theme.brand, paddingHorizontal: 16, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
    primaryText: { color: theme.onBrand, fontSize: 14, fontWeight: "600", textAlign: "center", lineHeight: 20 },
    secondaryButton: { minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: theme.brandBorder, paddingHorizontal: 16, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
    secondaryText: { color: theme.brand, fontSize: 14, fontWeight: "600", textAlign: "center", lineHeight: 20 },
    disabled: { opacity: 0.4 },
  });
