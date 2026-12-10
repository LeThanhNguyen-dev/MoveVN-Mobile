import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/useTheme";
import type { Theme } from "@/theme/tokens";
import type { DisputeDetailResponse } from "../types";
import { getDisputeEvidenceProgress, getDisputeNextStep, isAdminDispute } from "../disputeWorkflow";
import { formatDisputeDateTime } from "./disputeLabels";
import DisputeConfirmationStatus from "./DisputeConfirmationStatus";

export default function DisputeWorkflowSummary({ dispute, role, userId }: { dispute: DisputeDetailResponse; role?: string; userId?: number }) {
  const { theme } = useTheme();
  const { t } = useTranslation("disputes");
  const styles = useMemo(() => createStyles(theme), [theme]);
  const adminManaged = isAdminDispute(dispute);
  const nextStep = getDisputeNextStep(dispute, role ?? (userId === dispute.ownerId ? "Owner" : "Customer"), userId);
  const evidence = getDisputeEvidenceProgress(dispute);
  const handoff = [...dispute.auditLogs]
    .filter(log => log.action === "DisputeEscalated" || log.action === "DisputeResponseOverdue")
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  return <View accessibilityLabel={t("workflow.title")} style={styles.card}>
    <View style={styles.heading}>
      <View style={styles.icon}><Text style={styles.iconText}>{dispute.status === "Resolved" ? "✓" : "◷"}</Text></View>
      <View style={styles.intro}>
        <Text style={styles.title}>{t("workflow.title")}</Text>
        <Text style={styles.body}>{t(`workflow.next.${nextStep}`, { defaultValue: t("workflow.next.Investigating") })}</Text>
      </View>
    </View>
    <View style={styles.facts}>
      <View style={styles.fact}><Text style={styles.label}>{t("workflow.handler")}</Text><Text style={styles.value}>{adminManaged ? t("workflow.admin") : dispute.assignedStaffName ?? t("list.unassigned")}</Text></View>
      {dispute.followUpDueAt ? <View style={styles.fact}><Text style={styles.label}>{t("workflow.deadline")}</Text><Text style={[styles.value, dispute.followUpOverdue && styles.overdue]}>{formatDisputeDateTime(dispute.followUpDueAt)}{dispute.followUpOverdue ? ` · ${t("workflow.overdue")}` : ""}</Text></View> : null}
    </View>
    {dispute.followUpOverdue && !adminManaged ? <Text style={styles.body}>{t("workflow.overdueStaffHint")}</Text> : null}
    {dispute.status === "NeedMoreEvidence" ? <View style={styles.extra}>
      <Text style={styles.value}>{evidence.pending.length ? t("workflow.evidenceFrom", { party: t(`party.${evidence.pending.length === 2 ? "Both" : evidence.pending[0]}`) }) : t("workflow.evidenceComplete")}</Text>
      {dispute.evidenceRequestMessage ? <Text style={styles.body}>{dispute.evidenceRequestMessage}</Text> : null}
      {evidence.requested.map(party => <View key={party} style={styles.evidenceRow}><Text style={styles.body}>{t(`party.${party}`)}</Text><Text style={[styles.label, evidence.responded.has(party) && styles.confirmed]}>{t(evidence.responded.has(party) ? "workflow.evidenceReceived" : "workflow.evidencePending")}</Text></View>)}
    </View> : null}
    {dispute.reportType !== "TrafficFine" && ["DecisionIssued", "AwaitingExternalSettlement"].includes(dispute.status) ? <View style={styles.extra}><DisputeConfirmationStatus dispute={dispute} settlement={dispute.status === "AwaitingExternalSettlement"} /></View> : null}
    {handoff || dispute.escalatedAt ? <View style={styles.extra}>
      <Text style={styles.value}>{t("handoff.summaryTitle")}</Text>
      <Text style={styles.body}>{handoff?.action === "DisputeResponseOverdue" ? t("handoff.automaticReason") : handoff?.newValue?.trim() || t("handoff.missingReason")}</Text>
      <Text style={styles.label}>{handoff?.actorName ? `${handoff.actorName} · ` : ""}{formatDisputeDateTime(handoff?.createdAt ?? dispute.escalatedAt)}</Text>
    </View> : null}
  </View>;
}

const createStyles = (theme: Theme) => StyleSheet.create({
  card: { gap: 14, padding: 16, borderWidth: 1, borderColor: theme.border, borderRadius: 14, backgroundColor: theme.surface },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: theme.brandSoft },
  iconText: { color: theme.brand, fontSize: 20, fontWeight: "600" },
  intro: { flex: 1, gap: 6 },
  title: { color: theme.text, fontSize: 14, fontWeight: "600" },
  body: { color: theme.text, fontSize: 13, lineHeight: 21 },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 12 },
  fact: { flex: 1, minWidth: 120, gap: 5 },
  label: { color: theme.muted, fontSize: 12, lineHeight: 18 },
  value: { color: theme.text, fontSize: 13, lineHeight: 20, fontWeight: "500", fontVariant: ["tabular-nums"] },
  overdue: { color: theme.danger },
  extra: { gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 14 },
  evidenceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  confirmed: { color: theme.success, fontWeight: "500" },
});
