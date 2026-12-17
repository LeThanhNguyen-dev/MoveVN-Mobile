import { expect, it } from "vitest";
import { getEvidenceRounds as mobile } from "@/features/disputes/evidenceRounds";
import { getEvidenceRounds as web } from "../../MoveVN-FrontEnd/src/features/disputes/evidenceRounds";
import type { DisputeDetailResponse } from "@/features/disputes/types";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 14, 9, minute)).toISOString();
const request = (id: number) => ({
  id, action: "DisputeNeedMoreEvidence", createdAt: at(id * 10),
  newValue: JSON.stringify({ EvidenceRequestMessage: "Request " + id }),
});
const response = (id: number, submittedRole = "Owner") => ({ id, submittedRole, createdAt: at(id) });

for (const group of [web, mobile]) {
  it("groups both parties by request and keeps the newest request first", () => {
    const detail = {
      auditLogs: [request(2), { ...request(1), action: "DisputeEscalated" }, request(1)],
      evidenceRequestedAt: at(19), evidenceRequestMessage: "Latest",
      evidenceSubmissions: [response(11), response(12, "Customer"), response(19)],
    } as unknown as DisputeDetailResponse;
    const rounds = group(detail);
    expect(rounds.map(r => [r.number, r.message, r.submissions.map(s => s.id)])).toEqual([
      [2, "Latest", [19]], [1, "Request 1", [11, 12]],
    ]);
  });

  it("keeps earlier evidence separate from an unanswered request", () => {
    const detail = { auditLogs: [], evidenceRequestedAt: at(20), evidenceSubmissions: [response(1)] } as unknown as DisputeDetailResponse;
    expect(group(detail).map(r => [r.number, r.submissions.length])).toEqual([[1, 0], [null, 1]]);
    expect(group({ ...detail, evidenceRequestedAt: null, evidenceSubmissions: [] })).toEqual([]);
  });
}
