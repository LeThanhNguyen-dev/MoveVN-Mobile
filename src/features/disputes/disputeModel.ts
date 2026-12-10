export const validDisputeId = (id: unknown): id is number =>
  typeof id === "number" && Number.isSafeInteger(id) && id > 0;

// Backend chỉ nhận tranh chấp hư hại trong 48h kể từ khi hoàn tất trả xe
// (DisputeWorkflowRules.IsDamageDisputeWindowOpen): ưu tiên completedAt rồi returnedAt.
// Thiếu cả hai mốc thì để backend quyết định theo biên bản checkout.
export const DAMAGE_DISPUTE_WINDOW_HOURS = 48;
export function isDamageDisputeWindowOpen(completedAt: string | null | undefined, now: number): boolean {
  if (!completedAt) return true;
  const anchor = new Date(completedAt).getTime();
  if (!Number.isFinite(anchor)) return true;
  return now >= anchor && now <= anchor + DAMAGE_DISPUTE_WINDOW_HOURS * 60 * 60 * 1000;
}

export function isDisputeBookingEligible(
  booking: { status: string; completedAt?: string | null; returnedAt?: string | null },
  reportType: string,
  now = Date.now(),
) {
  if (booking.status === "InProgress") return reportType === "TrafficFine";
  if (booking.status === "Returning") return true;
  if (booking.status !== "Completed" && booking.status !== "Returned") return false;
  return reportType !== "Damage" || isDamageDisputeWindowOpen(booking.completedAt ?? booking.returnedAt, now);
}

// Thông báo Dispute của backend có cả disputeId và targetPath; push cũ có thể chỉ có một.
export function disputeFromNotification(dataJson?: string | null): number | null {
  try {
    const data = JSON.parse(dataJson || "{}");
    if (typeof data?.targetPath === "string" && /^\/(staff|admin)\/disputes(?:[/?#]|$)/i.test(data.targetPath)) return null;
    const rawId = data?.disputeId;
    const direct = typeof rawId === "number" || (typeof rawId === "string" && /^\d+$/.test(rawId)) ? Number(rawId) : null;
    if (validDisputeId(direct)) return direct;
    const match =
      typeof data?.targetPath === "string" &&
      data.targetPath.match(/^\/(?:customer|owner)\/disputes\?disputeId=(\d+)$/i);
    if (match) {
      const id = Number(match[1]);
      if (validDisputeId(id)) return id;
    }
    return null;
  } catch {
    return null;
  }
}
