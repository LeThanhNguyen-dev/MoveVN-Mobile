import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "@/theme/useTheme";
import { getApiErrorMessage } from "@/services/apiClient";
import type { Theme } from "@/theme/tokens";
import type { CompensationDirection, DisputeDetailResponse, EvidenceRequestedFrom } from "@/features/disputes/types";
import { adminCloseDispute, adminOverrideDispute, escalateDispute, investigateDispute, requestMoreDisputeEvidence, resolveDispute } from "@/features/disputes/disputeService";
import { canStaffEscalate, canStaffHandle, getDisputeEvidenceProgress, hasDisputeReception, isAdminDispute } from "@/features/disputes/disputeWorkflow";
import DisputeCompensationEditor from "./DisputeCompensationEditor";

export default function DisputeOperationsPanel({ dispute, role, userId, onChange, disabled = false }: {
  dispute: DisputeDetailResponse;
  role: "Customer" | "Owner" | "Staff" | "Admin";
  userId?: number;
  onChange: (detail: DisputeDetailResponse) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resolution, setResolution] = useState(dispute.resolution ?? "");
  const [paymentNote, setPaymentNote] = useState(dispute.paymentAdjustmentNote ?? "");
  const [direction, setDirection] = useState<CompensationDirection>(dispute.compensationDirection ?? "NoCompensation");
  const [total, setTotal] = useState(dispute.compensationTotalAmount == null ? "" : String(dispute.compensationTotalAmount));
  const [customerPercent, setCustomerPercent] = useState(String(dispute.customerResponsibilityPercent ?? (dispute.compensationDirection === "OwnerRefundsCustomer" ? 0 : 100)));
  const [ownerPercent, setOwnerPercent] = useState(String(dispute.ownerResponsibilityPercent ?? (dispute.compensationDirection === "OwnerRefundsCustomer" ? 100 : 0)));
  const [contactAuthorities, setContactAuthorities] = useState(dispute.contactAuthoritiesIfUnresolved ?? false);
  const [requestedFrom, setRequestedFrom] = useState<EvidenceRequestedFrom>(dispute.evidenceRequestedFrom ?? "Both");
  const [evidenceMessage, setEvidenceMessage] = useState("");
  const [closeReason, setCloseReason] = useState("");
  const [escalationReason, setEscalationReason] = useState("");

  const operations = role === "Staff" || role === "Admin";
  const adminManaged = isAdminDispute(dispute);
  const canHandle = operations && dispute.reportType !== "TrafficFine" && dispute.status !== "Resolved"
    && (role === "Admin" || canStaffHandle(dispute, userId));
  const hasReception = hasDisputeReception(dispute, role, userId);
  const needsReception = canHandle && !hasReception;
  const evidence = getDisputeEvidenceProgress(dispute);
  const canDecide = canHandle && (role === "Admin" || (["Investigating", "NeedMoreEvidence"].includes(dispute.status) && !evidence.blocking));
  const canEscalate = role === "Staff" && dispute.reportType !== "TrafficFine" && canStaffEscalate(dispute, userId);

  async function perform(action: () => Promise<DisputeDetailResponse>, fallback: string) {
    if (lock.current || disabled) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try { onChange(await action()); }
    catch (cause) { setError(getApiErrorMessage(cause, fallback)); }
    finally { lock.current = false; setBusy(false); }
  }
  const controlsDisabled = busy || disabled;
  const allocation = Number.isSafeInteger(Number(total)) && Number(total) >= 0
    ? Math.round(Number(total) * Number(customerPercent) / 100) : 0;
  const validShares = /^(?:\d+(?:\.\d{1,2})?)$/.test(customerPercent) && /^(?:\d+(?:\.\d{1,2})?)$/.test(ownerPercent)
    && Number(customerPercent) >= 0 && Number(customerPercent) <= 100 && Number(ownerPercent) >= 0 && Number(ownerPercent) <= 100
    && Math.round(Number(customerPercent) * 100) + Math.round(Number(ownerPercent) * 100) === 10000;
  const validDecision = !!resolution.trim() && (dispute.reportType !== "Payment" || !!paymentNote.trim())
    && (direction === "NoCompensation" || (Number.isSafeInteger(Number(total)) && Number(total) >= 0 && Number(total) <= 1_000_000_000_000 && validShares));

  function updateShare(side: "customer" | "owner", value: string) {
    const valid = /^(?:\d+(?:\.\d{1,2})?)?$/.test(value) && (value === "" || (Number(value) >= 0 && Number(value) <= 100));
    const other = valid && value !== "" ? String(Math.round((100 - Number(value)) * 100) / 100) : "";
    if (side === "customer") { setCustomerPercent(value); setOwnerPercent(other); }
    else { setOwnerPercent(value); setCustomerPercent(other); }
    if (value !== "") {
      const owner = side === "owner" ? Number(value) : 100 - Number(value);
      const customer = 100 - owner;
      if (owner === 100) setDirection("OwnerRefundsCustomer");
      else if (customer >= 0) setDirection("CustomerPaysOwner");
    }
  }

  if (!operations) return null;
  return <View style={styles.panel}>
    <Text style={styles.title}>{t("disputes:workspace.handling")}</Text>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error} {t("disputes:handoff.draftPreserved")}</Text> : null}
    {adminManaged && role === "Staff" ? <Text style={styles.muted}>{t("disputes:workflow.next.staffHandoff")}</Text> : null}
    {canHandle && needsReception ? <View style={styles.group}>
      <Text style={styles.muted}>{t(role === "Admin" ? "disputes:reception.adminLockedHint" : "disputes:reception.lockedHint")}</Text>
      <Pressable accessibilityRole="button" disabled={controlsDisabled} onPress={() => void perform(() => investigateDispute(dispute.id), t("disputes:errors.updateFailed"))} style={styles.primary}>
        {busy ? <ActivityIndicator color={theme.onBrand} /> : <Text style={styles.primaryText}>{t(role === "Admin" ? "disputes:detail.adminTakeover" : "disputes:detail.investigate")}</Text>}
      </Pressable>
    </View> : null}
    {canHandle && hasReception ? <>
      {(canDecide || needsReception) ? <View style={styles.group}>
        <Text style={styles.sectionTitle}>{t("disputes:detail.resolutionLabel")}</Text>
        <TextInput accessibilityLabel={t("disputes:detail.resolutionLabel")} editable={!controlsDisabled} value={resolution} onChangeText={setResolution} multiline style={[styles.input, styles.multiline]} placeholder={t("disputes:workspace.resolutionPlaceholder")} placeholderTextColor={theme.placeholder} />
        {dispute.reportType === "Payment" ? <>
          <Text style={styles.sectionTitle}>{t("disputes:detail.paymentNoteLabel")}</Text>
          <TextInput accessibilityLabel={t("disputes:detail.paymentNoteLabel")} editable={!controlsDisabled} value={paymentNote} onChangeText={setPaymentNote} multiline style={[styles.input, styles.multiline]} />
        </> : null}
        <DisputeCompensationEditor
          direction={direction} total={total} customerPercent={customerPercent} ownerPercent={ownerPercent}
          disabled={controlsDisabled}
          onDirection={next => { setDirection(next); if (next === "NoCompensation") setTotal(""); else if (next === "OwnerRefundsCustomer") { setCustomerPercent("0"); setOwnerPercent("100"); } else { setCustomerPercent("100"); setOwnerPercent("0"); } }}
          onTotal={setTotal} onCustomerPercent={value => updateShare("customer", value)} onOwnerPercent={value => updateShare("owner", value)}
        />
        {direction !== "NoCompensation" && total ? <Text style={styles.muted}>{t("disputes:allocation.customerTransfers", { amount: `${allocation.toLocaleString("vi-VN")}đ` })}</Text> : null}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: contactAuthorities, disabled: controlsDisabled }} disabled={controlsDisabled} onPress={() => setContactAuthorities(value => !value)} style={styles.checkboxRow}>
          <Text style={styles.checkbox}>{contactAuthorities ? "☑" : "□"}</Text><Text style={styles.body}>{t("disputes:authorities.label")}</Text>
        </Pressable>
        {evidence.blocking && role !== "Admin" ? <Text style={styles.muted}>{t("disputes:workflow.waitForEvidence")}</Text> : null}
        <Pressable accessibilityRole="button" disabled={controlsDisabled || !canDecide || !validDecision} onPress={() => void perform(() => {
          const customer = direction === "NoCompensation" ? null : Number(customerPercent);
          const owner = direction === "NoCompensation" ? null : Number(ownerPercent);
          const amount = direction === "NoCompensation" ? null : Number(total);
          const customerAmount = amount == null ? null : Math.round(amount * (customer ?? 0) / 100);
          const payload = {
            resolution: resolution.trim(), compensationDirection: direction, settlementMethod: "ExternalOnly" as const,
            compensationAmount: direction === "NoCompensation" ? null : direction === "OwnerRefundsCustomer" ? amount! - customerAmount! : customerAmount,
            compensationTotalAmount: amount, customerResponsibilityPercent: customer, ownerResponsibilityPercent: owner,
            contactAuthoritiesIfUnresolved: contactAuthorities, paymentAdjustmentNote: dispute.reportType === "Payment" ? paymentNote.trim() : null,
            updatedAt: dispute.updatedAt,
          };
          return role === "Admin" ? adminOverrideDispute(dispute.id, payload) : resolveDispute(dispute.id, payload);
        }, t("disputes:errors.updateFailed"))} style={[styles.primary, (!canDecide || !validDecision || controlsDisabled) && styles.disabled]}>
          {busy ? <ActivityIndicator color={theme.onBrand} /> : <Text style={styles.primaryText}>{t(role === "Admin" ? "disputes:detail.adminOverride" : "disputes:detail.resolve")}</Text>}
        </Pressable>
      </View> : null}
      {(role === "Admin" || dispute.status !== "DecisionIssued") ? <View style={styles.group}>
        <Text style={styles.sectionTitle}>{t("disputes:detail.evidenceRequestTitle")}</Text>
        <View style={styles.chips}>{(["Both", "Customer", "Owner"] as const).map(target => <Pressable key={target} accessibilityRole="radio" accessibilityState={{ selected: requestedFrom === target, disabled: controlsDisabled }} disabled={controlsDisabled} onPress={() => setRequestedFrom(target)} style={[styles.chip, requestedFrom === target && styles.chipActive]}><Text style={[styles.chipText, requestedFrom === target && styles.chipTextActive]}>{t(`disputes:party.${target}`)}</Text></Pressable>)}</View>
        <TextInput accessibilityLabel={t("disputes:detail.evidenceRequestTitle")} editable={!controlsDisabled} value={evidenceMessage} onChangeText={setEvidenceMessage} multiline style={[styles.input, styles.multiline]} placeholder={t("disputes:detail.evidenceRequestPlaceholder")} placeholderTextColor={theme.placeholder} />
        <Pressable accessibilityRole="button" disabled={controlsDisabled || !evidenceMessage.trim()} onPress={() => void perform(() => requestMoreDisputeEvidence(dispute.id, { requestedFrom, message: evidenceMessage.trim(), updatedAt: dispute.updatedAt }), t("disputes:errors.requestEvidenceFailed"))} style={[styles.secondary, (controlsDisabled || !evidenceMessage.trim()) && styles.disabled]}>
          <Text style={styles.secondaryText}>{t("disputes:detail.evidenceRequestSubmit")}</Text>
        </Pressable>
      </View> : null}
      {canEscalate ? <View style={styles.group}>
        <Text style={styles.sectionTitle}>{t("disputes:detail.escalate")}</Text>
        <TextInput accessibilityLabel={t("disputes:handoff.reasonLabel")} editable={!controlsDisabled} value={escalationReason} onChangeText={setEscalationReason} multiline style={[styles.input, styles.multiline]} placeholder={t("disputes:handoff.reasonPlaceholder")} placeholderTextColor={theme.placeholder} />
        <Pressable accessibilityRole="button" disabled={controlsDisabled || !escalationReason.trim()} onPress={() => void perform(() => escalateDispute(dispute.id, { resolution: escalationReason.trim(), agreementFailed: true, compensationDirection: "NoCompensation", settlementMethod: "ExternalOnly", updatedAt: dispute.updatedAt }), t("disputes:errors.updateFailed"))} style={[styles.secondary, (controlsDisabled || !escalationReason.trim()) && styles.disabled]}><Text style={styles.secondaryText}>{t("disputes:handoff.submit")}</Text></Pressable>
      </View> : null}
      {role === "Admin" && dispute.status !== "Resolved" ? <View style={styles.group}>
        <Text style={styles.sectionTitle}>{t("disputes:adminClose.title")}</Text>
        <TextInput accessibilityLabel={t("disputes:adminClose.reasonPlaceholder")} editable={!controlsDisabled} value={closeReason} onChangeText={setCloseReason} multiline style={[styles.input, styles.multiline]} placeholder={t("disputes:adminClose.reasonPlaceholder")} placeholderTextColor={theme.placeholder} />
        <Pressable accessibilityRole="button" disabled={controlsDisabled || !closeReason.trim()} onPress={() => void perform(() => adminCloseDispute(dispute.id, closeReason.trim(), dispute.updatedAt), t("disputes:errors.closeFailed"))} style={[styles.danger, (controlsDisabled || !closeReason.trim()) && styles.disabled]}><Text style={styles.primaryText}>{t("disputes:adminClose.submit")}</Text></Pressable>
      </View> : null}
    </> : null}
  </View>;
}

const createStyles = (theme: Theme) => StyleSheet.create({
  panel: { gap: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 14, backgroundColor: theme.surface },
  group: { gap: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border },
  title: { color: theme.text, fontSize: 16, fontWeight: "800" },
  sectionTitle: { color: theme.text, fontSize: 13, fontWeight: "700" },
  body: { color: theme.text, fontSize: 13, lineHeight: 20 },
  muted: { color: theme.muted, fontSize: 12, lineHeight: 19 },
  error: { color: theme.danger, backgroundColor: theme.dangerSoft, padding: 10, borderRadius: 8, fontSize: 12, lineHeight: 18 },
  input: { color: theme.text, backgroundColor: theme.input, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  multiline: { minHeight: 72, textAlignVertical: "top" },
  primary: { minHeight: 46, borderRadius: 10, backgroundColor: theme.brand, padding: 12, alignItems: "center", justifyContent: "center" },
  danger: { minHeight: 46, borderRadius: 10, backgroundColor: theme.danger, padding: 12, alignItems: "center", justifyContent: "center" },
  primaryText: { color: theme.onBrand, fontSize: 13, fontWeight: "700", textAlign: "center" },
  secondary: { minHeight: 44, borderWidth: 1, borderColor: theme.brandBorder, borderRadius: 10, padding: 11, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: theme.brand, fontSize: 13, fontWeight: "700", textAlign: "center" },
  disabled: { opacity: 0.45 },
  checkboxRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  checkbox: { color: theme.brand, fontSize: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipActive: { borderColor: theme.brand, backgroundColor: theme.brandSoft },
  chipText: { color: theme.muted, fontSize: 12, fontWeight: "600" },
  chipTextActive: { color: theme.brand },
});
