import { describe, expect, it } from "vitest";
import * as mobile from "../src/features/assistant/assistantProtocol";
import * as web from "../../MoveVN-FrontEnd/src/features/assistant/assistantProtocol";

describe("mobile assistant vehicle context", () => {
  const protocol = mobile;
    it("preserves the original vehicle reference through failed history and retry polling", () => {
      const context = { vehicleId: 42, source: "assistant_card" as const, sourceMessageId: "source-message-1" };
      const decodeHistory = protocol.decodeHistory as typeof mobile.decodeHistory;
      const page = decodeHistory({ items: [{ id: "user:failed", role: "user" as const, requestId: "failed", content: "Cho tôi biết thêm về xe này",
        createdAt: "2026-12-04T00:00:00Z", status: "Failed", answer: null, context }] });
      expect(page.items[0]!.context).toEqual(context);
      expect(protocol.decodeMessage({ id: "failed", status: "Failed", context }).context).toEqual(context);
      expect(protocol.decodeMessage({ id: "bad", status: "Failed", context: { vehicleId: -1, source: "assistant_card" } }).context).toBeUndefined();
      expect(protocol.applyMessageResult(page.items, protocol.decodeMessage({ id: "failed", status: "Processing" }))[0]!.context).toEqual(context);
    });
    it("restores the persistent vehicle through card-free replies and respects a cleared snapshot", () => {
      const selectedVehicle = { id: 42, name: "Lexus NX" };
      const decode = (selected: unknown) => protocol.decodeAnswer({ content: "Đã ghi nhận", selectedVehicle: selected, cards: [], sources: [], actions: [] })!;
      const items = [{ answer: decode(selectedVehicle) }, { answer: decode(selectedVehicle) }];
      expect(protocol.conversationSelectedVehicle(items)).toEqual(selectedVehicle);
      expect(protocol.conversationSelectedVehicle([...items, { answer: decode(null) }])).toBeNull();
      expect(protocol.conversationSelectedVehicle([{ answer: decode({ id: -1, name: "Bad" }) }])).toBeNull();
      expect(protocol.conversationSelectedVehicle([])).toBeNull();
    });
});

for (const [platform, protocol] of [["mobile", mobile], ["web", web]] as const) {
  describe(`${platform} assistant protocol`, () => {
    it("accepts a versioned address selection card and rejects malformed action data", () => {
      const data = { draftId: "draft-1", version: 3, vehicleId: 24, field: "pickup", query: "72 Núi Thành" };
      const decode = (value: unknown) => protocol.decodeAnswer({ content: "Chọn vị trí", cards: [], sources: [], actions: [], blocks: [{ type: "addressCard", data: value }] })!;
      expect(decode(data).blocks).toHaveLength(1);
      for (const changed of [{ version: -1 }, { vehicleId: 0 }, { field: "other" }, { query: "" }, { query: "x".repeat(501) }])
        expect(decode({ ...data, ...changed }).blocks).toHaveLength(0);
    });
    it("does not revive a removed endpoint from an older message or selected card", () => {
      const item = (rentalPeriod: unknown, rentalPeriodIsSnapshot = false) => ({ role: "assistant" as const, status: "Completed" as const,
        answer: protocol.decodeAnswer({ content: "Rental proposal", cards: [], sources: [], actions: [], rentalPeriod, rentalPeriodIsSnapshot })! });
      const old = item({ startAt: "2090-12-06T08:00:00+07:00", endAt: "2090-12-07T08:00:00+07:00" });
      const cleared = item({ startAt: "2090-12-06T08:00:00+07:00" }, true);
      const items = [old, cleared] as Parameters<typeof protocol.conversationBookingPeriod>[0];
      expect(protocol.conversationBookingPeriod(items)).toEqual({ startAt: "2090-12-06T08:00:00+07:00" });
      expect(protocol.conversationBookingPeriod([old, item(null, true)] as typeof items)).toEqual({});
    });
    it("keeps progressive booking times when intermediate replies contain no vehicle card", () => {
      const periods = [
        { startAt: "2090-06-21", endAt: "2090-06-23" },
        { startAt: "2090-06-21T12:00:00+07:00", endAt: "2090-06-23" },
        { startAt: "2090-06-21T12:00:00+07:00", endAt: "2090-06-23T12:00:00+07:00" },
      ];
      const items = periods.map((rentalPeriod, index) => ({ id: String(index), createdAt: "2090-06-21T00:00:00Z", role: "assistant" as const, status: "Completed" as const,
        content: "Rental schedule", answer: protocol.decodeAnswer({ content: "Rental schedule", cards: [], sources: [], actions: [], rentalPeriod })! }));
      expect(protocol.conversationBookingPeriod(items)).toEqual(periods[2]);
    });
    it("keeps a legacy answer and ignores additive fields", () => {
      expect(protocol.decodeAnswer({ content: "Xin chào", sources: [], cards: [], actions: [], future: 1 })?.content).toBe("Xin chào");
    });
    it("only offers resend for uncertain or transient failures", () => {
      for (const status of [400, 401, 403, 404, 413, 422]) expect(protocol.assistantSendCanRetry({ response: { status } })).toBe(false);
      for (const status of [408, 409, 429, 500, 503]) expect(protocol.assistantSendCanRetry({ response: { status } })).toBe(true);
      expect(protocol.assistantSendCanRetry(new Error("lost response"))).toBe(true);
    });
    it("makes malformed actions inert without hiding valid text", () => {
      const answer = protocol.decodeAnswer({ content: "Đã tìm được xe", sources: null, cards: [null], actions: [null], blocks: [{ type: "confirmCard", data: { confirmToken: "unsafe" } }, { type: "quoteCard", data: null }] });
      expect(answer).toMatchObject({ content: "Đã tìm được xe", sources: [], cards: [], actions: [], blocks: [] });
    });
    it("bounds recursive card data so malformed AI results cannot overflow the stack", () => {
      let data: Record<string, unknown> = { id: 1 };
      for (let i = 0; i < 8000; i++) data = { id: i + 2, items: [data] };
      const input = { content: "Kết quả xe", cards: [{ name: "vehicles.search", data }] };
      expect(() => protocol.decodeAnswer(input)).not.toThrow();
      const answer = protocol.decodeAnswer(input)!;
      expect(answer.content).toBe("Kết quả xe");
      let decoded = answer.cards[0]!.data as Record<string, unknown>;
      let depth = 0;
      while (Array.isArray(decoded.items) && decoded.items.length) {
        decoded = decoded.items[0] as Record<string, unknown>;
        depth++;
      }
      expect(depth).toBeLessThanOrEqual(2);
    });
    it("does not accept arbitrary action block types or malformed quick replies", () => {
      expect(protocol.decodeAnswer({ content: "Chào", blocks: [{ type: "execute", data: {} }], quickReplies: [1, "Tìm xe", ""] })).toMatchObject({ blocks: [], quickReplies: ["Tìm xe"] });
    });
    it("keeps 202 message metadata and distinguishes deadlines from failure", () => {
      const result = protocol.decodeMessage({ id: "m1", status: "Processing", deadlineAt: "2026-10-27T00:01:30Z", serverNow: "2026-10-27T00:00:00Z", phase: "Projecting", projectionStatus: "Pending", outcome: "Committed", answer: null });
      expect(result.phase).toBe("Projecting");
      expect(protocol.pendingNotice(result, Date.parse("2026-10-27T00:02:00Z"))).toContain("ghi nhận");
      expect(result.status).toBe("Processing");
    });
    it("expires action tokens and prevents old draft versions being actionable", () => {
      expect(protocol.actionIsExpired({ expiresAt: "2000-01-01T00:00:00Z" })).toBe(true);
      expect(protocol.answerActionsAllowed({ status: "Completed", draftVersion: 2 }, 3, false)).toBe(false);
      expect(protocol.answerActionsAllowed({ status: "Stale" }, undefined, false)).toBe(false);
      expect(protocol.answerActionsAllowed({ status: "Completed" }, undefined, true)).toBe(false);
    });
    it("shows a durable completed receipt once before history projection is available", () => {
      const receipt = protocol.decodeMessage({ id: "r1", status: "Completed", projectionStatus: "Pending", completedAt: "2026-10-27T00:00:01Z", answer: { content: "Đã ghi nhận đơn", sources: [], cards: [], actions: [] } });
      const once = protocol.applyMessageResult([], receipt);
      expect(once[0]?.content).toBe("Đã ghi nhận đơn");
      expect(protocol.applyMessageResult(once, receipt)).toHaveLength(1);
    });
    it("places an older reply beside its own question when two messages are queued", () => {
      const rows = ["first", "second"].map(id => ({ id: `user:${id}`, requestId: id, role: "user" as const, content: id, status: "Processing", createdAt: "2026-11-03T00:00:00Z", answer: null }));
      const result = protocol.decodeMessage({ id: "first", status: "Completed", answer: { content: "Trả lời câu đầu", sources: [], cards: [], actions: [] } });
      const next = protocol.applyMessageResult(rows, result);
      expect(next.map(item => `${item.role}:${item.requestId}`)).toEqual(["user:first", "assistant:first", "user:second"]);
    });
    it("a stale queued poll cannot regress a completed message or its answer", () => {
      const result = protocol.decodeMessage({ id: "r1", status: "Completed", answer: { content: "Kết quả đã xác minh", sources: [], cards: [], actions: [] } });
      const user = { id: "user:r1", requestId: "r1", role: "user" as const, content: "Xin chào", status: "Processing", createdAt: "2026-11-03T00:00:00Z", answer: null };
      const completed = protocol.applyMessageResult([user], result);
      const next = protocol.applyMessageResult(completed, protocol.decodeMessage({ id: "r1", status: "Queued", answer: null }));
      expect(next[0]?.status).toBe("Completed");
      expect(next[1]?.content).toBe("Kết quả đã xác minh");
    });
  });
}
