import { apiClient, bareApiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import i18n from "@/i18n";

export type AccountReviewDirection = "received" | "written";
export type AccountReviewRole = "owner" | "customer";

export type AccountReviewResponse = ReviewResponse & {
  revieweeName: string;
  revieweeAvatar: string | null;
  bookingCode: string;
  bookingRole: "Owner" | "Customer";
  vehicleName: string | null;
};

export type AccountReviewPage = {
  items: AccountReviewResponse[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  totalReviews: number;
  averageRating: number | null;
  ratingCounts: Record<string, number>;
};

export async function getMyReviews(direction: AccountReviewDirection, role: AccountReviewRole, page: number, rating?: number, signal?: AbortSignal): Promise<AccountReviewPage> {
  const response = await apiClient.get<ApiResponse<AccountReviewPage>>(endpoints.reviews.my, {
    params: { direction, role, page, pageSize: 5, rating }, signal,
  });
  if (!response.data.status || !response.data.data) throw new Error(response.data.message || i18n.t("mobile:account.reviews.loadError"));
  return response.data.data;
}

export type ReviewReply = { id: number; reviewId: number; replierId: number; replierName: string;
  replierAvatar: string | null; comment: string; createdAt: string; updatedAt: string; version: number };

export type ReviewResponse = {
  id: number;
  bookingId: number;
  reviewerId: number;
  reviewerName: string;
  reviewerAvatar: string | null;
  revieweeId: number;
  vehicleId: number | null;
  rating: number;
  cleanlinessScore: number | null;
  accuracyScore: number | null;
  supportScore: number | null;
  comment: string | null;
  reviewType: string;
  createdAt: string;
  reply?: ReviewReply | null;
};

export type CreateReviewRequest = {
  bookingId: number;
  rating: number;
  cleanlinessScore?: number;
  accuracyScore?: number;
  supportScore?: number;
  comment?: string;
};

export async function createCustomerReview(data: CreateReviewRequest): Promise<ReviewResponse> {
  const res = await apiClient.post<ApiResponse<ReviewResponse>>(endpoints.reviews.customer, data);
  return res.data.data!;
}

export async function createOwnerReview(data: CreateReviewRequest): Promise<ReviewResponse> {
  const res = await apiClient.post<ApiResponse<ReviewResponse>>(endpoints.reviews.owner, data);
  return res.data.data!;
}

export async function getBookingReviews(bookingId: number, signal?: AbortSignal): Promise<ReviewResponse[]> {
  const url = endpoints.reviews.byBooking(bookingId);
  const res = signal ? await apiClient.get<ApiResponse<ReviewResponse[]>>(url, { signal }) : await apiClient.get<ApiResponse<ReviewResponse[]>>(url);
  return res.data.data ?? [];
}

export async function getVehicleReviews(vehicleId: number): Promise<ReviewResponse[]> {
  const res = await bareApiClient.get<ApiResponse<ReviewResponse[]>>(endpoints.reviews.byVehicle(vehicleId));
  return res.data.data ?? [];
}

export async function hasReviewed(bookingId: number): Promise<boolean> {
  const res = await apiClient.get<ApiResponse<boolean>>(endpoints.reviews.hasReviewed(bookingId));
  return res.data.data ?? false;
}

export async function replyReview(reviewId: number, comment: string, version?: number): Promise<ReviewResponse> {
  const trimmed = comment.trim();
  if (!Number.isSafeInteger(reviewId) || reviewId <= 0 || trimmed.length < 1 || trimmed.length > 1000
    || version !== undefined && (!Number.isSafeInteger(version) || version < 1))
    throw new Error(i18n.t("mobile:memberParity.review.invalid"));
  const response = await apiClient.put<ApiResponse<ReviewResponse>>(endpoints.reviews.reply(reviewId), { comment: trimmed, version });
  if (!response.data.status || !response.data.data) throw new Error(response.data.message || i18n.t("common:reviewReply.saveFailed"));
  return response.data.data;
}
