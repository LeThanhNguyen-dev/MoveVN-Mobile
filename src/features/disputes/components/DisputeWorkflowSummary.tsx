import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/useTheme";
import type { Theme } from "@/theme/tokens";
import type { DisputeDetailResponse } from "../types";
import { getDisputeEvidenceProgress, getDisputeNextStep, getDisputeStages, getFineGuidance, isAdminDispute } from "../disputeWorkflow";
import { formatDisputeDateTime, formatDisputeMoney } from "./disputeLabels";
import DisputeConfirmationStatus from "./DisputeConfirmationStatus";

export default function DisputeWorkflowSummary({ dispute, role, userId }: { dispute: DisputeDetailResponse; role?: "Customer" | "Owner"; userId?: number }) {
  const { theme } = useTheme();
  const { t } = useTranslation("disputes");
  const styles = useMemo(() => createStyles(theme), [theme]);
  const adminManaged = isAdminDispute(dispute);
  const party = userId === dispute.ownerId ? "Owner" : userId === dispute.customerId ? "Customer" : role ?? "Customer";
  const nextStep = getDisputeNextStep(dispute, party, userId);
  const evidence = getDisputeEvidenceProgress(dispute);
  const handoff = [...dispute.auditLogs]
    .filter(log => log.action === "DisputeReviewRequested" || log.action === "DisputeEscalated" || log.action === "DisputeResponseOverdue")
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  const { stages, current } = getDisputeStages(dispute);
  const index = stages.indexOf(current);
  const closed = current === "finish";
  const review = handoff?.action === "DisputeReviewRequested";
  const payer = (userId === dispute.customerId) === (dispute.compensationDirection === "CustomerPaysOwner");
  const guidance = closed && dispute.adminCloseReason ? t("guide.closed")
    : nextStep === "user.adminInvestigating" && review ? t("guide.waitAdmin")
    : nextStep === "user.DecisionIssued" && adminManaged ? t("guide.reviewProposal")
    : nextStep === "user.AwaitingExternalSettlement" ? t(payer ? "guide.pay" : "guide.receive", { amount: formatDisputeMoney(dispute.externalSettlementAmount) })
    : nextStep === "trafficFine" ? t(getFineGuidance(dispute, party))
    : t(`workflow.next.${nextStep}`, { defaultValue: t("workflow.next.Investigating") });
  return <View style={styles.card}>
    <View accessibilityLabel={t("workflow.title")} style={styles.steps}>
      {stages.map((stage, i) => <View key={stage} style={styles.step}>
        {i > 0 && <View style={[styles.track, { left: 0 }, i <= index && styles.activeTrack]} />}
        {i < stages.length - 1 && <View style={[styles.track, { right: 0 }, i < index && styles.activeTrack]} />}
        <View style={[styles.dot, i < index && styles.completed, i === index && styles.active]}>
          <Text style={[styles.number, i < index && styles.highlight, i === index && styles.onBrand]}>{i < index || closed ? "✓" : i + 1}</Text>
        </View>
        <Text style={[styles.stepName, i === index && styles.highlight]}>{t(`workflow.steps.${stage}`)}</Text>
      </View>)}
    </View>
    <View style={styles.extra} accessibilityLiveRegion="polite">
      <Text accessibilityRole="header" style={styles.title}>{t("workflow.steps.now", { step: index + 1, stage: t(`workflow.steps.${current}`) })}</Text>
      <Text style={styles.body}>{guidance}</Text>
      {closed && dispute.adminCloseReason ? <><Text style={styles.value}>{t("guide.closure")}</Text><Text style={styles.body}>{dispute.adminCloseReason}</Text></> : null}
    </View>
    <View style={styles.facts}>
      <View style={styles.fact}><Text style={styles.label}>{t("workflow.handler")}</Text><Text style={styles.value}>{adminManaged ? t("workflow.admin") : dispute.assignedStaffName ?? t("list.unassigned")}</Text></View>
      {!closed && dispute.followUpDueAt ? <View style={styles.fact}><Text style={styles.label}>{t("workflow.deadline")}</Text><Text style={[styles.value, dispute.followUpOverdue && styles.overdue]}>{formatDisputeDateTime(dispute.followUpDueAt)}{dispute.followUpOverdue ? ` · ${t("workflow.overdue")}` : ""}</Text></View> : null}
    </View>
    {!closed && current !== "agree" && current !== "pay" && dispute.followUpOverdue && !adminManaged ? <Text style={styles.body}>{t("workflow.overdueStaffHint")}</Text> : null}
    {dispute.status === "NeedMoreEvidence" ? <View style={styles.extra}>
      <Text style={styles.value}>{evidence.pending.length ? t("workflow.evidenceFrom", { party: t(`party.${evidence.pending.length === 2 ? "Both" : evidence.pending[0]}`) }) : t("workflow.evidenceComplete")}</Text>
      {dispute.evidenceRequestMessage ? <Text style={styles.body}>{dispute.evidenceRequestMessage}</Text> : null}
      {evidence.requested.map(party => <View key={party} style={styles.evidenceRow}><Text style={styles.body}>{t(`party.${party}`)} · {party === "Customer" ? dispute.customerName : dispute.ownerName}</Text><Text style={[styles.label, evidence.responded.has(party) && styles.confirmed]}>{t(evidence.responded.has(party) ? "workflow.evidenceReceived" : "workflow.evidencePending")}</Text></View>)}
    </View> : null}
    {dispute.reportType !== "TrafficFine" && ["DecisionIssued", "AwaitingExternalSettlement"].includes(dispute.status) ? <View style={styles.extra}><DisputeConfirmationStatus dispute={dispute} settlement={dispute.status === "AwaitingExternalSettlement"} /></View> : null}
    {current === "review" && (handoff || dispute.escalatedAt) ? <View style={styles.extra}>
      <Text style={styles.value}>{t(review ? "guide.reviewTitle" : "handoff.summaryTitle")}</Text>
      <Text style={styles.body}>{handoff?.action === "DisputeResponseOverdue" ? t("handoff.automaticReason") : handoff?.newValue?.trim() || t("handoff.missingReason")}</Text>
      <Text style={styles.label}>{handoff?.actorName ? `${handoff.actorName} · ` : ""}{formatDisputeDateTime(handoff?.createdAt ?? dispute.escalatedAt)}</Text>
    </View> : null}
  </View>;
}

const createStyles = (theme: Theme) => StyleSheet.create({
  card: { gap: 12, padding: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 14, backgroundColor: theme.surface },
  steps: { flexDirection: "row", marginHorizontal: -10 },
  step: { flex: 1, alignItems: "center", gap: 5 },
  track: { position: "absolute", top: 13, width: "50%", height: 2, backgroundColor: theme.border },
  activeTrack: { backgroundColor: theme.brand },
  dot: { borderRadius: 14, width: 28, height: 28, alignItems: "center", justifyContent: "center", backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1 },
  number: { fontSize: 13, color: theme.muted, fontWeight: "500" },
  completed: { backgroundColor: theme.brandSoft, borderColor: theme.brandBorder },
  active: { backgroundColor: theme.brand, borderColor: theme.brand },
  onBrand: { color: theme.onBrand },
  stepName: { fontSize: 11, lineHeight: 16, textAlign: "center", color: theme.muted },
  highlight: { color: theme.brand, fontWeight: "600" },
  title: { color: theme.text, fontSize: 16, fontWeight: "700" },
  body: { color: theme.text, fontSize: 14, lineHeight: 21 },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 12 },
  fact: { flex: 1, minWidth: 120, gap: 5 },
  label: { color: theme.muted, fontSize: 12, lineHeight: 18 },
  value: { color: theme.text, fontSize: 13, lineHeight: 20, fontWeight: "500", fontVariant: ["tabular-nums"] },
  overdue: { color: theme.danger },
  extra: { gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 14 },
  evidenceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  confirmed: { color: theme.success, fontWeight: "500" },
});
