import { expect, it } from "vitest";
import mobileVi from "../src/i18n/locales/vi/disputes.json";
import mobileEn from "../src/i18n/locales/en/disputes.json";
import webVi from "../../MoveVN-FrontEnd/src/i18n/locales/vi/disputes.json";
import webEn from "../../MoveVN-FrontEnd/src/i18n/locales/en/disputes.json";
import * as mobile from "@/features/disputes/disputeWorkflow";
import * as web from "../../MoveVN-FrontEnd/src/features/disputes/disputeWorkflow";
import type { DisputeDetailResponse } from "@/features/disputes/types";

const base = { customerId: 1, ownerId: 2, assignedStaffId: 9, adminManaged: false, reportType: "Damage",
  status: "Investigating", auditLogs: [], evidenceSubmissions: [] } as unknown as DisputeDetailResponse;

it("keeps Vietnamese and English dispute labels identical on web and mobile", () => {
  expect(mobileVi).toEqual(webVi);
  expect(mobileEn).toEqual(webEn);
});

it("keeps action eligibility and progress messages identical across the two clients", () => {
  const patches: Partial<DisputeDetailResponse>[] = [
    {}, { status: "Open", assignedStaffId: null },
    { status: "DecisionIssued", resolution: "Đã đối chiếu.", decisionIssuedAt: "2026-12-01T01:00:00Z" },
    { status: "DecisionIssued", resolution: " ", decisionIssuedAt: "2026-12-01T01:00:00Z" },
    { status: "DecisionIssued", resolution: "Đã đối chiếu.", decisionIssuedAt: "2026-12-01T01:00:00Z", adminManaged: true },
    { status: "NeedMoreEvidence", evidenceRequestedFrom: "Owner", evidenceRequestedAt: "2026-12-01T01:00:00Z" },
    { status: "NeedMoreEvidence", evidenceRequestedFrom: "Both", evidenceRequestedAt: "2026-12-01T01:00:00Z", evidenceSubmissions: [{ submittedRole: "Customer", createdAt: "2026-12-01T02:00:00Z" } as never] },
    { status: "Escalated", adminManaged: true }, { status: "Resolved" },
    { status: "Investigating", adminManaged: true }, { status: "AwaitingExternalSettlement", customerExternalConfirmed: true },
    { reportType: "TrafficFine", trafficFine: { status: "ResponsibilityDisputed", verifiedAt: "2026-12-01T01:00:00Z", verificationNote: "Đã kiểm tra." } as never },
    { reportType: "TrafficFine", trafficFine: { status: "ResponsibilityDisputed" } as never },
  ];
  for (const patch of patches) {
    const dispute = { ...base, ...patch };
    for (const [role, id] of [["Customer", 1], ["Owner", 2], ["Staff", 9], ["Admin", 3], ["Customer", 999]] as const) {
      expect(mobile.getDisputeStages(dispute)).toEqual(web.getDisputeStages(dispute));
      expect(mobile.canRequestAdminReview(dispute, id)).toBe(web.canRequestAdminReview(dispute, id));
      expect(mobile.canParticipantEscalate(dispute, id)).toBe(web.canParticipantEscalate(dispute, id));
      expect(mobile.getDisputeNextStep(dispute, role, id)).toBe(web.getDisputeNextStep(dispute, role, id));
    }
    expect(mobile.getDisputeEvidenceProgress(dispute)).toEqual(web.getDisputeEvidenceProgress(dispute));
  }
});

it.each([mobile, web])("prioritizes evidence and distinguishes reimbursement from paying the authority", client => {
  const fine = { status: "PaymentProofSubmitted", paymentMode: "ReimburseOwner", paymentProofs: [{ status: "Pending" }] };
  const dispute = { ...base, reportType: "TrafficFine", trafficFine: fine } as unknown as DisputeDetailResponse;
  expect(client.getFineGuidance(dispute, "Owner")).toBe("trafficFine.next.confirm");
  expect(client.getFineGuidance(dispute, "Customer")).toBe("trafficFine.next.waitOwner");
  expect(client.getFineGuidance(dispute, "Staff")).toBe("trafficFine.next.waitOwner");
  expect(client.getDisputeStages(dispute).current).toBe("pay");
  expect(client.getDisputeStages({ ...dispute, status: "NeedMoreEvidence" }).current).toBe("review");
  fine.paymentMode = "CustomerPaysAuthority";
  expect(client.getFineGuidance(dispute, "Owner")).toBe("trafficFine.next.waitProof");
  expect(client.getFineGuidance(dispute, "Staff")).toBe("trafficFine.next.review");
  expect(client.getDisputeStages({ ...dispute, status: "Resolved", trafficFine: { ...dispute.trafficFine!, status: "Rejected" } }).stages)
    .toEqual(["receive", "review", "finish"]);
});

for (const [platform, workflow] of [["web", web], ["mobile", mobile]] as const) {
  it.each([
    ["Open", "receive", "user.Open", "user.Open"],
    ["Investigating", "review", "user.Investigating", "user.Investigating"],
    ["Escalated", "review", "user.Escalated", "user.Escalated"],
    ["DecisionIssued", "agree", "user.decisionAccepted", "user.DecisionIssued"],
    ["AwaitingExternalSettlement", "pay", "user.AwaitingExternalSettlement", "user.settlementConfirmed"],
    ["Resolved", "finish", "Resolved", "Resolved"],
  ])(`${platform}: %s identifies the current stage and each participant's next task`, (status, stage, customer, owner) => {
    const dispute = { ...base, status, customerAccepted: status === "DecisionIssued", ownerExternalConfirmed: status === "AwaitingExternalSettlement" };
    expect(workflow.getDisputeStages(dispute).current).toBe(stage);
    expect(workflow.getDisputeNextStep(dispute, "Customer", 1)).toBe(customer);
    expect(workflow.getDisputeNextStep(dispute, "Owner", 2)).toBe(owner);
  });

  it.each(["Customer", "Owner", "Both"] as const)(`${platform}: %s evidence ignores previous rounds and duplicate responses`, requested => {
    const dispute = { ...base, status: "NeedMoreEvidence", evidenceRequestedFrom: requested,
      evidenceRequestedAt: "2026-12-13T01:00:00Z", evidenceSubmissions: [
        { submittedRole: "Owner", createdAt: "2026-12-13T00:59:59Z" },
        { submittedRole: "Customer", createdAt: "2026-12-13T01:00:00Z" },
        { submittedRole: "Customer", createdAt: "2026-12-13T01:00:01Z" },
      ] } as DisputeDetailResponse;
    expect(workflow.getDisputeStages(dispute).current).toBe("review");
    expect(workflow.getDisputeEvidenceProgress(dispute).pending).toEqual(requested === "Customer" ? [] : ["Owner"]);
    expect(workflow.getDisputeNextStep(dispute, "Customer", 1)).toBe(requested === "Owner" ? "user.evidenceNotRequested" : "user.evidenceSubmitted");
    expect(workflow.getDisputeNextStep(dispute, "Owner", 2)).toBe(requested === "Customer" ? "user.evidenceNotRequested" : "user.NeedMoreEvidence");
  });
}
