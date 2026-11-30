import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ put: vi.fn() }));
vi.mock("@/services/apiClient", () => ({ apiClient: { put: mocks.put }, bareApiClient: {} }));
import { replyReview } from "@/features/review/reviewService";
beforeEach(() => { vi.clearAllMocks(); mocks.put.mockResolvedValue({ data: { status: true, data: { id: 7, reply: { comment: "Thanks", version: 2 } } } }); });
it("sends a trimmed reply and its edit version to the existing backend endpoint", async () => {
  await replyReview(7, "  Thanks  ", 1); expect(mocks.put).toHaveBeenCalledWith("/api/reviews/7/reply", { comment: "Thanks", version: 1 });
});
it.each([[0, "Hello", undefined], [1, "  ", undefined], [1, "x".repeat(1001), undefined], [1, "Hello", 0], [Number.MAX_SAFE_INTEGER + 1, "Hello", 1]] as const)("rejects invalid input without sending: %s", async (id, body, version) => {
  await expect(replyReview(id, body, version)).rejects.toThrow(); expect(mocks.put).not.toHaveBeenCalled();
});
it("preserves 409 conflicts for the editor to resolve", async () => {
  const conflict = { response: { status: 409, data: { code: "REVIEW_REPLY_CONFLICT" } } }; mocks.put.mockRejectedValue(conflict);
  await expect(replyReview(7, "Thanks", 1)).rejects.toBe(conflict);
});
it("does not treat a failed API response as a successful save", async () => {
  mocks.put.mockResolvedValue({ data: { status: false, message: "Review hidden" } }); await expect(replyReview(7, "Thanks")).rejects.toThrow("Review hidden");
});
