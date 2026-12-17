import type { DisputeDetailResponse, DisputeListItem } from "./types";

export function isAdminDispute(dispute: DisputeListItem) {
  return dispute.adminManaged || !!dispute.escalatedAt || dispute.status === "Escalated";
}

export function canStaffHandle(dispute: DisputeListItem, userId?: number) {
  return dispute.status !== "Resolved" && !isAdminDispute(dispute)
    && (dispute.assignedStaffId == null || dispute.assignedStaffId === userId);
}

export function canStaffEscalate(dispute: DisputeDetailResponse, userId?: number) {
  return canStaffHandle(dispute, userId)
    && dispute.assignedStaffId === userId && hasStaffDisputeReview(dispute);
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

export function canRequestAdminReview(dispute: DisputeDetailResponse, userId?: number) {
  if (!isAdminDispute(dispute) || !hasDisputeDecision(dispute) || dispute.reportType === "TrafficFine") return false;
  return userId != null && ((userId === dispute.customerId && !dispute.customerAccepted)
    || (userId === dispute.ownerId && !dispute.ownerAccepted));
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
  if (dispute.reportType === "TrafficFine" && dispute.status !== "NeedMoreEvidence") return "trafficFine";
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

export function getFineGuidance(dispute: DisputeDetailResponse, role: string) {
  const fine = dispute.trafficFine;
  if (!fine) return "trafficFine.legacyDescription";
  const handler = role === "Staff" || role === "Admin";
  switch (fine.status) {
    case "Submitted":
      if (handler) return "trafficFine.next.verify";
      break;
    case "AwaitingCustomerResponse":
      if (role === "Customer") return "trafficFine.next.respond";
      break;
    case "ResponsibilityDisputed":
      return handler && !isAdminDispute(dispute) ? "trafficFine.next.disputed"
        : handler ? "trafficFine.next.verify" : "trafficFine.next.waitReview";
    case "AwaitingPayment":
      if (role !== "Customer") return "trafficFine.next.waitCustomer";
      if (fine.paymentProofs.some(proof => proof.status === "Rejected")) return "trafficFine.next.retry";
      return fine.paymentMode === "ReimburseOwner" ? "trafficFine.next.reimburse" : "trafficFine.next.direct";
    case "PaymentProofSubmitted":
      if (fine.paymentMode === "ReimburseOwner" && fine.paymentProofs.some(proof => proof.status === "Pending" && !proof.ownerReceiptConfirmedAt))
        return role === "Owner" ? "trafficFine.next.confirm" : "trafficFine.next.waitOwner";
      return handler ? "trafficFine.next.review" : "trafficFine.next.waitProof";
  }
  return `trafficFine.status.${fine.status}`;
}

export function getDisputeStages(dispute: DisputeDetailResponse) {
  const fine = dispute.reportType === "TrafficFine";
  const fineStatus = dispute.trafficFine?.status ?? dispute.trafficFineStatus;
  const closed = dispute.status === "Resolved";
  const payment = fine
    ? fineStatus === "AwaitingPayment" || fineStatus === "PaymentProofSubmitted"
    : dispute.status === "AwaitingExternalSettlement";
  const confirmation = fine
    ? fineStatus === "AwaitingCustomerResponse"
    : dispute.status === "DecisionIssued";
  const confirmationStage = fine ? "responsibility" : "agree";
  const agreed = fine ? fineStatus === "Resolved" : dispute.customerAccepted && dispute.ownerAccepted;
  const paid = fine ? fineStatus === "Resolved" : dispute.customerExternalConfirmed && dispute.ownerExternalConfirmed;
  const requiresPayment = payment || (confirmation && (fine || dispute.externalSettlementAmount > 0));
  const awaitingIntake = dispute.status === "Open" ||
    (dispute.status === "Investigating" && dispute.assignedStaffId == null && !isAdminDispute(dispute));

  // Closed cases may have skipped agreement or payment.
  const stages = ["receive", "review"];
  if (!closed || agreed) stages.push(confirmationStage);
  if (closed ? paid : requiresPayment) stages.push("pay");
  stages.push("finish");

  const current = closed ? "finish" : dispute.status === "NeedMoreEvidence" ? "review" : payment ? "pay" : confirmation ? confirmationStage
    : awaitingIntake ? "receive" : "review";
  return { stages, current };
}
