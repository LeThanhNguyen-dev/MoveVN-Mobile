import type { NotificationItem } from "./types";

export type MemberDestination = { kind: "chat"; roomId?: string; bookingId?: number }
  | { kind: "driverLicense"; vehicleType?: "Car" | "Motorbike" }
  | { kind: "review"; bookingId: number; reviewId?: number }
  | { kind: "booking"; bookingId: number; roleTarget?: "Owner" | "Customer" };
const positiveId = (value: unknown): number | undefined => {
  if (typeof value !== "number" && typeof value !== "string" || typeof value === "string" && !/^\d+$/.test(value)) return;
  const id = Number(value); return Number.isSafeInteger(id) && id > 0 ? id : undefined;
};
export function memberDestination(item?: Pick<NotificationItem, "type" | "dataJson"> | null): MemberDestination | null {
  try {
    const data: unknown = JSON.parse(item?.dataJson ?? "null");
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const meta = data as Record<string, unknown>; const type = item?.type?.toLowerCase() ?? "";
    if (type === "driverlicenseexpiry" || meta.action === "DriverLicenseExpiry") {
      return { kind: "driverLicense", vehicleType: meta.vehicleType === "Car" || meta.vehicleType === "Motorbike" ? meta.vehicleType : undefined };
    }
    const bookingId = positiveId(meta.bookingId ?? meta.booking_id);
    if (type === "chat" || meta.action === "OpenChat") {
      const roomId = typeof meta.roomId === "string" && /^[a-f\d]{24}$/i.test(meta.roomId) ? meta.roomId : undefined;
      return roomId || bookingId ? { kind: "chat", roomId, bookingId } : null;
    }
    if (type === "reviewreply" || meta.reviewId !== undefined) {
      const reviewId = positiveId(meta.reviewId);
      return bookingId && (meta.reviewId === undefined || reviewId) ? { kind: "review", bookingId, reviewId } : null;
    }
    if (!bookingId) return null;
    const role = typeof meta.roleTarget === "string" ? meta.roleTarget.toLowerCase() : "";
    return { kind: "booking", bookingId, roleTarget: role === "owner" ? "Owner" : role === "customer" ? "Customer" : undefined };
  } catch { return null; }
}
