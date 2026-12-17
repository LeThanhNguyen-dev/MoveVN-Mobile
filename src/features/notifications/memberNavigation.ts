import i18n from "@/i18n";
import { getAuthUser, getSessionGeneration, getToken, useAuthStore } from "@/features/auth/hooks/useAuth";
import { openReviewPanel } from "@/features/review/reviewNavigation";
import type { MemberDestination } from "./memberDestination";
import { usePushNavigation } from "./pushNavigation";
import { useLicenseRenewalNavigation } from "@/features/driverLicenses/licenseRenewalNavigation";

let navigationSerial = 0;

export async function launchMemberDestination(destination: MemberDestination) {
  const user = getAuthUser();
  const generation = getSessionGeneration();
  const role = useAuthStore.getState().activeRole;
  if (!getToken() || !user || (role !== "Owner" && role !== "Customer") || !user.roles.includes(role)) return;

  const userId = user.userId;
  const sessionIsCurrent = () => generation === getSessionGeneration() && getAuthUser()?.userId === userId;

  if (destination.kind === "driverLicense") {
    useLicenseRenewalNavigation.setState({ pending: { userId, generation, vehicleType: destination.vehicleType } });
    return;
  }

  if (destination.kind === "review") {
    openReviewPanel(destination);
    return;
  }

  let bookingId = destination.bookingId;
  let roomId: string | undefined;
  let roleTarget = destination.kind === "booking" ? destination.roleTarget ?? role : role;

  if (destination.kind === "chat") {
    if (destination.roomId) {
      if (!/^[a-f\d]{24}$/i.test(destination.roomId)) return;
    } else if (!Number.isSafeInteger(bookingId) || bookingId! <= 0) return;

    // Load native chat dependencies only when the user opens a conversation.
    const { getChatRoom, getOrCreateChatRoomByBooking } = await import("@/features/chat/chatService");
    if (!sessionIsCurrent()) return;
    const room = destination.roomId
      ? await getChatRoom(destination.roomId)
      : await getOrCreateChatRoomByBooking(bookingId!);
    if (!sessionIsCurrent()) return;

    if (!Number.isSafeInteger(room.bookingId) || room.bookingId <= 0
      || !/^[a-f\d]{24}$/i.test(room.id) || !Array.isArray(room.participants)
      || !room.participants.some(participant => participant.userId === userId)) {
      throw new Error(i18n.t("mobile:memberParity.notification.unavailable"));
    }

    roleTarget = room.ownerId === userId ? "Owner" : room.customerId === userId ? "Customer" : role;
    bookingId = room.bookingId;
    roomId = room.id;
  }

  if (!Number.isSafeInteger(bookingId) || bookingId! <= 0
    || !sessionIsCurrent() || !getAuthUser()?.roles.includes(roleTarget)) return;

  usePushNavigation.setState({
    pending: {
      bookingId: bookingId!, roleTarget, userId,
      requestId: `notification-${generation}-${++navigationSerial}`,
      kind: destination.kind === "chat" ? "chat" : "booking",
      roomId,
    },
  });
}
