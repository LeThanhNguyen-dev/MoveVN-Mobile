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
      expect(mobile.canParticipantEscalate(dispute, id)).toBe(web.canParticipantEscalate(dispute, id));
      expect(mobile.getDisputeNextStep(dispute, role, id)).toBe(web.getDisputeNextStep(dispute, role, id));
    }
    expect(mobile.getDisputeEvidenceProgress(dispute)).toEqual(web.getDisputeEvidenceProgress(dispute));
  }
});
