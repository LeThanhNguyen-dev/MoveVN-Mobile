import type { DisputeDetailResponse, DisputeEvidenceSubmissionItem } from "./types";

type EvidenceRound = {
  number: number | null;
  requestedAt: string | null;
  message: string | null;
  submissions: DisputeEvidenceSubmissionItem[];
};

function requestMessage(value: string | null) {
  if (!value) return null;
  try {
    const data = JSON.parse(value);
    const message = data?.EvidenceRequestMessage ?? data?.evidenceRequestMessage;
    return typeof message === "string" ? message : null;
  } catch {
    return null;
  }
}

export function getEvidenceRounds(detail: DisputeDetailResponse): EvidenceRound[] {
  const requests = detail.auditLogs
    .filter(log => log.action === "DisputeNeedMoreEvidence" && Number.isFinite(Date.parse(log.createdAt)))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id);
  const rounds: EvidenceRound[] = requests.map((log, index) => ({
    number: index + 1,
    requestedAt: log.createdAt,
    message: requestMessage(log.newValue),
    submissions: [],
  }));

  // The latest request is timestamped before its audit entry is written.
  if (detail.evidenceRequestedAt && Number.isFinite(Date.parse(detail.evidenceRequestedAt))) {
    const latest = rounds[rounds.length - 1];
    if (latest) {
      latest.requestedAt = detail.evidenceRequestedAt;
      latest.message = detail.evidenceRequestMessage ?? latest.message;
    } else {
      rounds.push({ number: 1, requestedAt: detail.evidenceRequestedAt, message: detail.evidenceRequestMessage, submissions: [] });
    }
  }

  rounds.reverse();
  const earlier: EvidenceRound = { number: null, requestedAt: null, message: null, submissions: [] };
  for (const submission of detail.evidenceSubmissions) {
    const sentAt = Date.parse(submission.createdAt);
    const round = rounds.find(item => item.requestedAt && sentAt >= Date.parse(item.requestedAt));
    (round ?? earlier).submissions.push(submission);
  }
  if (earlier.submissions.length) rounds.push(earlier);
  return rounds;
}
