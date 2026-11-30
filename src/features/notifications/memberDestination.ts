import { getAuthUser, getSessionGeneration, getToken, useAuthStore } from "@/features/auth/hooks/useAuth";
import { openReviewPanel } from "@/features/review/reviewNavigation";
import { usePushNavigation } from "./pushNavigation";
import type { NotificationItem } from "./types";
import i18n from "@/i18n";
let navigationSerial = 0;

export type MemberDestination = { kind: "chat"; roomId?: string; bookingId?: number }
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

export async function launchMemberDestination(destination: MemberDestination) {
  const user = getAuthUser(), generation = getSessionGeneration(); const role = useAuthStore.getState().activeRole;
  if (!getToken() || !user || (role !== "Owner" && role !== "Customer") || !user.roles.includes(role)) return;
  const userId = user.userId;
  if (destination.kind === "review") { openReviewPanel(destination); return; }
  if (destination.kind === "booking" && !positiveId(destination.bookingId)
    || destination.kind === "chat" && !destination.roomId && !positiveId(destination.bookingId)) return;
  let bookingId = destination.bookingId, roomId: string | undefined, roleTarget = destination.kind === "booking" ? destination.roleTarget ?? role : role;
  if (destination.kind === "chat") {
    const { getChatRoom, getOrCreateChatRoomByBooking } = await import("@/features/chat/chatService");
    if (generation !== getSessionGeneration() || getAuthUser()?.userId !== userId) return;
    const room = destination.roomId ? await getChatRoom(destination.roomId) : await getOrCreateChatRoomByBooking(destination.bookingId!);
    if (generation !== getSessionGeneration() || getAuthUser()?.userId !== userId) return;
    if (!Number.isSafeInteger(room.bookingId) || room.bookingId <= 0 || !/^[a-f\d]{24}$/i.test(room.id) || !Array.isArray(room.participants)
      || !room.participants.some(participant => participant.userId === userId)) throw new Error(i18n.t("mobile:memberParity.notification.unavailable"));
    roleTarget = room.ownerId === userId ? "Owner" : room.customerId === userId ? "Customer" : role;
    bookingId = room.bookingId; roomId = room.id;
  }
  if (generation !== getSessionGeneration() || getAuthUser()?.userId !== userId || !getAuthUser()?.roles.includes(roleTarget)) return;
  usePushNavigation.setState({ pending: { bookingId: bookingId!, roleTarget, userId, requestId: `notification-${generation}-${++navigationSerial}`, kind: destination.kind === "chat" ? "chat" : "booking", roomId } });
}
