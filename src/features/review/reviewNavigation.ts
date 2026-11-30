import { create } from "zustand";
import { getAuthUser, getSessionGeneration, getToken, useAuthStore } from "@/features/auth/hooks/useAuth";

export type ReviewEntry = { bookingId: number; reviewId?: number };
export const useReviewNavigation = create<{ entry: ReviewEntry | null; userId: number | null; generation: number; serial: number }>(() => ({ entry: null, userId: null, generation: -1, serial: 0 }));
export function openReviewPanel(entry: ReviewEntry) {
  const user = getAuthUser(), role = useAuthStore.getState().activeRole;
  if (!getToken() || !user || (role !== "Owner" && role !== "Customer") || !user.roles.includes(role)
    || !Number.isSafeInteger(entry.bookingId) || entry.bookingId <= 0
    || entry.reviewId !== undefined && (!Number.isSafeInteger(entry.reviewId) || entry.reviewId <= 0)) return;
  useReviewNavigation.setState(value => ({ entry, userId: user.userId, generation: getSessionGeneration(), serial: value.serial + 1 }));
}
export const closeReviewPanel = () => useReviewNavigation.setState({ entry: null, userId: null, generation: -1 });
