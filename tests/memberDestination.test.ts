import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: { userId: 10, roles: ["Owner", "Customer"] }, role: "Owner", generation: 1, token: true, room: vi.fn(), create: vi.fn() }));
vi.mock("@/features/auth/hooks/useAuth", () => ({ getAuthUser: () => mocks.user, getSessionGeneration: () => mocks.generation,
  getToken: () => mocks.token ? "test" : null, useAuthStore: { getState: () => ({ activeRole: mocks.role }) } }));
vi.mock("@/features/chat/chatService", () => ({ getChatRoom: mocks.room, getOrCreateChatRoomByBooking: mocks.create }));
import { memberDestination } from "@/features/notifications/memberDestination";
import { launchMemberDestination } from "@/features/notifications/memberNavigation";
import { usePushNavigation } from "@/features/notifications/pushNavigation";
import { useLicenseRenewalNavigation } from "@/features/driverLicenses/licenseRenewalNavigation";
import { closeReviewPanel, openReviewPanel, useReviewNavigation } from "@/features/review/reviewNavigation";
const roomId = "674000000000000000000001";
const room = { id: roomId, bookingId: 77, ownerId: 10, customerId: 20, participants: [{ userId: 10, role: "Owner" }, { userId: 20, role: "Customer" }] };
beforeEach(() => { vi.clearAllMocks(); usePushNavigation.getState().clear(); closeReviewPanel(); mocks.generation++; mocks.role = "Owner"; mocks.user = { userId: 10, roles: ["Owner", "Customer"] }; mocks.token = true; mocks.room.mockResolvedValue(room); mocks.create.mockResolvedValue(room); });
it("routes chat metadata to chat and review-reply metadata to reviews", () => {
  expect(memberDestination({ type: "Chat", dataJson: JSON.stringify({ roomId, bookingId: 77, action: "OpenChat" }) })).toEqual({ kind: "chat", roomId, bookingId: 77 });
  expect(memberDestination({ type: "ReviewReply", dataJson: '{"bookingId":77,"reviewId":3}' })).toEqual({ kind: "review", bookingId: 77, reviewId: 3 });
  expect(memberDestination({ type: "BookingReminder", dataJson: '{"bookingId":77,"roleTarget":"owner"}' })).toEqual({ kind: "booking", bookingId: 77, roleTarget: "Owner" });
});
it("opens renewal for the vehicle type in an expiry reminder", async () => {
  useLicenseRenewalNavigation.getState().clear();
  const target = memberDestination({ type: "DriverLicenseExpiry", dataJson: '{"vehicleType":"Motorbike","action":"DriverLicenseExpiry"}' });
  expect(target).toEqual({ kind: "driverLicense", vehicleType: "Motorbike" });
  await launchMemberDestination(target!);
  expect(useLicenseRenewalNavigation.getState().pending).toMatchObject({ userId: 10, generation: mocks.generation, vehicleType: "Motorbike" });
  expect(mocks.room).not.toHaveBeenCalled();
  useLicenseRenewalNavigation.getState().clear();
});
it("refuses renewal navigation outside an authenticated member session", async () => {
  useLicenseRenewalNavigation.getState().clear();
  mocks.token = false;
  await launchMemberDestination({ kind: "driverLicense", vehicleType: "Car" });
  expect(useLicenseRenewalNavigation.getState().pending).toBeNull();
  mocks.token = true; mocks.role = "Admin";
  await launchMemberDestination({ kind: "driverLicense", vehicleType: "Car" });
  expect(useLicenseRenewalNavigation.getState().pending).toBeNull();
});
it.each(["invalid", "[]", "null", '{"bookingId":true}', '{"bookingId":0}', '{"bookingId":1.5}', '{"bookingId":"1e3"}', '{"bookingId":9007199254740992}'])("rejects malformed metadata: %s", dataJson => {
  expect(memberDestination({ type: "Booking", dataJson })).toBeNull();
});
it("never navigates arbitrary external paths", () => {
  expect(memberDestination({ type: "Chat", dataJson: '{"roomId":"https://evil.invalid","targetPath":"https://evil.invalid"}' })).toBeNull();
  expect(memberDestination({ type: "ReviewReply", dataJson: '{"bookingId":77,"reviewId":"bad"}' })).toBeNull();
});
it("verifies chat membership and uses the booking role even when another role is active", async () => {
  mocks.role = "Customer";
  await launchMemberDestination({ kind: "chat", roomId });
  expect(mocks.room).toHaveBeenCalledWith(roomId);
  expect(usePushNavigation.getState().pending).toMatchObject({ userId: 10, kind: "chat", roomId, bookingId: 77, roleTarget: "Owner" });
});
it("supports older chat notifications containing only a booking ID", async () => {
  await launchMemberDestination({ kind: "chat", bookingId: 77 }); expect(mocks.create).toHaveBeenCalledWith(77);
  expect(usePushNavigation.getState().pending?.roomId).toBe(roomId);
});
it("rejects inaccessible rooms without opening another account's conversation", async () => {
  mocks.room.mockResolvedValue({ ...room, participants: [{ userId: 99 }] });
  await expect(launchMemberDestination({ kind: "chat", roomId })).rejects.toThrow(); expect(usePushNavigation.getState().pending).toBeNull();
});
it("does not route a delayed response after sign-out or account replacement", async () => {
  let resolve!: (value: unknown) => void; mocks.room.mockReturnValue(new Promise(value => { resolve = value; }));
  const pending = launchMemberDestination({ kind: "chat", roomId }); await vi.waitFor(() => expect(mocks.room).toHaveBeenCalled()); mocks.generation++; mocks.user.userId = 99; resolve(room); await pending;
  expect(usePushNavigation.getState().pending).toBeNull();
});
it("opens a scoped review panel and refuses invalid or unsupported-role entries", async () => {
  await launchMemberDestination({ kind: "review", bookingId: 77, reviewId: 3 });
  expect(useReviewNavigation.getState()).toMatchObject({ userId: 10, generation: mocks.generation, entry: { bookingId: 77, reviewId: 3 } });
  closeReviewPanel(); openReviewPanel({ bookingId: 0 }); expect(useReviewNavigation.getState().entry).toBeNull();
  mocks.role = "Admin"; openReviewPanel({ bookingId: 77 }); expect(useReviewNavigation.getState().entry).toBeNull();
  await launchMemberDestination({ kind: "chat", roomId }); expect(mocks.room).not.toHaveBeenCalled();
});
