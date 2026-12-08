import type { DisputeDetailResponse, DisputeListItem } from "./types";

export function isAdminDispute(dispute: DisputeListItem) {
  return dispute.adminManaged || !!dispute.escalatedAt || dispute.status === "Escalated";
}

export function hasDisputeDecision(dispute: DisputeListItem) {
  return dispute.status === "DecisionIssued" && !!dispute.decisionIssuedAt && !!dispute.resolution?.trim();
}

export function hasStaffDisputeReview(dispute: DisputeDetailResponse) {
  if (dispute.reportType !== "TrafficFine") return hasDisputeDecision(dispute);
  return dispute.status === "Investigating" && dispute.trafficFine?.status === "ResponsibilityDisputed"
    && !!dispute.trafficFine.verifiedAt && !!dispute.trafficFine.verificationNote?.trim();
}

export function canParticipantEscalate(dispute: DisputeDetailResponse, userId?: number) {
  return userId != null && (dispute.customerId === userId || dispute.ownerId === userId)
    && !isAdminDispute(dispute) && hasStaffDisputeReview(dispute);
}

export function hasDisputeReception(dispute: DisputeDetailResponse, role: string, userId?: number) {
  if (userId == null) return false;
  if (role === "Admin") return dispute.auditLogs.some(log => log.actorId === userId
    && log.actorRole === "Admin" && log.action === "DisputeInvestigating");
  return role === "Staff" && dispute.status !== "Open" && dispute.assignedStaffId === userId;
}

export function getDisputeEvidenceProgress(dispute: DisputeDetailResponse) {
  const requestedAt = dispute.evidenceRequestedAt ? +new Date(dispute.evidenceRequestedAt) : null;
  const requested = (["Customer", "Owner"] as const).filter(party => dispute.evidenceRequestedFrom === "Both" || dispute.evidenceRequestedFrom === party);
  const responded = new Set(dispute.evidenceSubmissions
    .filter(item => requestedAt === null || +new Date(item.createdAt) >= requestedAt)
    .map(item => item.submittedRole));
  const pending = requested.filter(party => !responded.has(party));
  return { requested, responded, pending, blocking: dispute.status === "NeedMoreEvidence" && requestedAt !== null && pending.length > 0 };
}

export function getDisputeNextStep(dispute: DisputeDetailResponse, role: string, userId?: number) {
  if (dispute.status === "Resolved") return "Resolved";
  const adminManaged = isAdminDispute(dispute);
  if (role === "Staff" && adminManaged) return "staffHandoff";
  if ((role === "Staff" || role === "Admin") && !hasDisputeReception(dispute, role, userId))
    return role === "Admin" ? "adminReception" : "staffReception";
  if (dispute.reportType === "TrafficFine") return "trafficFine";
  if (role === "Staff" || role === "Admin") return dispute.status;
  const party = userId === dispute.customerId ? "Customer" : userId === dispute.ownerId ? "Owner" : null;
  if (!party) return dispute.status;
  if (dispute.status === "NeedMoreEvidence") {
    const evidence = getDisputeEvidenceProgress(dispute);
    return !evidence.requested.includes(party) ? "user.evidenceNotRequested"
      : evidence.responded.has(party) ? "user.evidenceSubmitted" : "user.NeedMoreEvidence";
  }
  if (dispute.status === "DecisionIssued" && (party === "Customer" ? dispute.customerAccepted : dispute.ownerAccepted)) return "user.decisionAccepted";
  if (dispute.status === "AwaitingExternalSettlement" && (party === "Customer" ? dispute.customerExternalConfirmed : dispute.ownerExternalConfirmed)) return "user.settlementConfirmed";
  if (dispute.status === "Investigating" && adminManaged) return "user.adminInvestigating";
  return `user.${dispute.status}`;
}
