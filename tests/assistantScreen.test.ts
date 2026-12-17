import { setAssistantLocale } from "../src/features/assistant/assistantLanguage";
import { useAssistantUi } from "../src/features/assistant/useAssistantUi";
import React, { forwardRef, useImperativeHandle } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";
import type { MessageResult, TimelineItem } from "@/features/assistant/assistantService";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const mocks = vi.hoisted(() => ({ create: vi.fn(), list: vi.fn(), history: vi.fn(), send: vi.fn(), getDraft: vi.fn(), state: vi.fn(), patch: vi.fn(), stored: vi.fn(), handoff: vi.fn(), feedback: vi.fn(), getMessage: vi.fn(), subscribe: vi.fn(), stop: vi.fn(), connection: null as null | ((online: boolean) => void), event: null as null | ((event: { conversationId: string; status: string }) => void) }));
vi.mock("react-native", () => ({
  View: "View", Text: "Text", TextInput: "TextInput", Pressable: "Pressable", ScrollView: "ScrollView", ActivityIndicator: "ActivityIndicator", KeyboardAvoidingView: "KeyboardAvoidingView",
  Platform: { OS: "android", select: (value: { android?: unknown; default?: unknown }) => value.android ?? value.default },
  Animated: {
    View: "AnimatedView",
    Value: class { setValue() {} interpolate() { return 1; } },
    timing: () => ({ start: vi.fn(), stop: vi.fn() }),
  },
  StyleSheet: { create: (value: unknown) => value, hairlineWidth: 1 },
  FlatList: forwardRef(({ data, renderItem, ListEmptyComponent, ListHeaderComponent, ListFooterComponent }: any, ref) => {
    useImperativeHandle(ref, () => ({ scrollToEnd: vi.fn() }));
    return React.createElement("FlatList", {}, ListHeaderComponent, data.length ? data.map((item: any) => React.createElement(React.Fragment, { key: item.id }, renderItem({ item }))) : ListEmptyComponent, ListFooterComponent);
  }),
}));
vi.mock("lucide-react-native", () => Object.fromEntries(["Bot", "CalendarDays", "ChevronLeft", "ChevronRight", "Clock3", "FileCheck2", "Search", "CalendarCheck", "Headphones", "History", "Plus", "RotateCcw", "Send", "ThumbsDown", "ThumbsUp", "X"].map(name => [name, name])));
vi.mock("@/features/assistant/components/AssistantMascot", () => ({ default: "AssistantMascot", AssistantThinking: "AssistantThinking" }));
vi.mock("@/features/assistant/useAssistantMotion", () => ({ useAssistantMotion: () => false }));
vi.mock("expo-image", () => ({ Image: "Image" }));
vi.mock("expo-secure-store", () => ({ getItemAsync: mocks.stored, setItemAsync: vi.fn(async () => {}), deleteItemAsync: vi.fn(async () => {}) }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.light }) }));
vi.mock("@/features/auth/hooks/useAuth", () => ({ useAuthStore: (selector: any) => selector({ user: { userId: 1, roles: ["Customer"] } }) }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (_err: unknown, fallback: string) => fallback }));
vi.mock("@/features/assistant/assistantConnection", () => ({ subscribeAssistant: (event: any, connection: any) => { mocks.subscribe(); mocks.event = event; mocks.connection = connection; return mocks.stop; } }));
vi.mock("@/features/assistant/components/AssistantBooking", () => ({ AgentBlocks: "AgentBlocks", BookingPaymentCard: "BookingPaymentCard", ConfirmationCard: "ConfirmationCard" }));
vi.mock("@/features/assistant/components/BookingFunnel", () => ({ default: "BookingFunnel" }));
vi.mock("@/features/locations/components/AddressAutocomplete", () => ({ default: "AddressAutocomplete" }));
vi.mock("@/features/cms/screens/PolicyDetailScreen", () => ({ default: "PolicyDetailScreen" }));
vi.mock("@/features/assistant/assistantService", () => ({
  listConversations: mocks.list, getHistory: mocks.history, sendQuestion: mocks.send, getDraft: mocks.getDraft, getConversationState: mocks.state, patchDraft: mocks.patch, prepareDraft: vi.fn(),
  createConversation: mocks.create, getMessage: mocks.getMessage, handoff: mocks.handoff, sendFeedback: mocks.feedback, assistantError: () => "Error", assistantFailure: (_error: unknown, fallback: string) => fallback,
}));
import AssistantScreen from "@/features/assistant/screens/AssistantScreen";
import { getAssistantReplies } from "@/features/assistant/assistantPresentation";

let tree: ReactTestRenderer;
const current = { id: "c1", status: "BotActive", ticketId: null, createdAt: "2026-10-22" };
const answer = {
  content: "Chính sách thuê xe", sources: [{ id: 1, slug: "thue-xe", title: "Chính sách thuê xe" }], actions: [],
  cards: [{ name: "vehicles.search", data: { items: [{ id: 7, brandName: "Honda", modelName: "City" }], hasMore: true } }],
};
const message = { id: "m1", role: "assistant", status: "Completed", content: "Tìm được xe", createdAt: "2026-10-22", answer };
const props = { onBack: vi.fn(), onQuickBook: vi.fn(), onViewVehicle: vi.fn(), onViewBooking: vi.fn() };
async function render() { await act(async () => { tree = create(React.createElement(AssistantScreen, props)); }); }
function button(label: string) {
  const match = tree.root.findAllByType("Pressable" as never).find(node => JSON.stringify(node.findAllByType("Text" as never).map(text => text.props.children)).includes(label));
  if (!match) throw new Error(`Missing ${label}`); return match;
}
async function press(label: string) { await act(async () => { button(label).props.onPress(); }); }
beforeEach(() => {
  setAssistantLocale("vi"); useAssistantUi.setState({ vehicleDetailId: null });
  vi.clearAllMocks(); mocks.event = null; mocks.connection = null; mocks.stored.mockResolvedValue(null);
  mocks.list.mockResolvedValue({ items: [current] });
  mocks.create.mockResolvedValue(current);
  mocks.history.mockResolvedValue({ items: [message], totalCount: 1 });
  mocks.send.mockResolvedValue({ status: "Completed" });
  mocks.getDraft.mockResolvedValue(null); mocks.patch.mockResolvedValue({});
  mocks.handoff.mockResolvedValue({ ...current, status: "WaitingForStaff", ticketId: 45 });
  mocks.getMessage.mockResolvedValue({ status: "Failed", errorCode: "AI_UNAVAILABLE" });
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((accept, fail) => { resolve = accept; reject = fail; });
  return { promise, resolve, reject };
}
function chatList() {
  return tree.root.find(node => Array.isArray(node.props.data) && typeof node.props.renderItem === "function" && typeof node.props.keyExtractor === "function");
}
function visibleTurns() { return chatList().props.data as TimelineItem[]; }
function composer() { return tree.root.findAllByType("TextInput" as never)[0]!; }

it("shows the outgoing turn immediately, prevents double sends and releases the composer before history loads", async () => {
  const acceptance = deferred<MessageResult>();
  const history = deferred<{ items: TimelineItem[]; totalCount: number }>();
  mocks.send.mockReturnValueOnce(acceptance.promise);
  await render();
  mocks.history.mockReturnValueOnce(history.promise);
  try {
    await act(async () => composer().props.onChangeText("Tìm xe 7 chỗ ngày mai"));
    await act(async () => {
      const send = tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress;
      send(); send();
    });
    expect(mocks.send).toHaveBeenCalledTimes(1);
    const temporary = visibleTurns().find(item => item.content === "Tìm xe 7 chỗ ngày mai")!;
    expect(temporary.status).toBe("Sending");
    const stableKey = chatList().props.keyExtractor(temporary);
    expect(composer().props.value).toBe("");
    expect(JSON.stringify(tree.toJSON())).toContain("Đang gửi tin nhắn…");
    await act(async () => composer().props.onChangeText("Ngân sách 2 triệu thì sao?"));
    await act(async () => acceptance.resolve({ id: "instant", status: "Queued", errorCode: null, answer: null }));
    expect(composer().props.value).toBe("Ngân sách 2 triệu thì sao?");
    expect(tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.disabled).toBe(false);
    const accepted = visibleTurns().filter(item => item.content === "Tìm xe 7 chỗ ngày mai");
    expect(accepted).toHaveLength(1);
    expect(chatList().props.keyExtractor(accepted[0])).toBe(stableKey);
    await act(async () => history.resolve({ items: [], totalCount: 0 }));
    expect(visibleTurns().filter(item => item.content === "Tìm xe 7 chỗ ngày mai")).toHaveLength(1);
  } finally {
    await act(async () => { acceptance.resolve({ id: "instant", status: "Queued", errorCode: null, answer: null }); history.resolve({ items: [], totalCount: 0 }); });
  }
});

it("shows the first question before conversation creation finishes", async () => {
  const creation = deferred<typeof current>();
  mocks.list.mockResolvedValue({ items: [] });
  mocks.history.mockResolvedValue({ items: [], totalCount: 0 });
  mocks.create.mockReturnValueOnce(creation.promise);
  mocks.send.mockResolvedValue({ id: "first-turn", status: "Completed", answer: null, errorCode: null });
  await render();
  try {
    await act(async () => composer().props.onChangeText("Chuyến đi đầu tiên"));
    await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
    expect(mocks.send).not.toHaveBeenCalled();
    expect(visibleTurns().filter(item => item.content === "Chuyến đi đầu tiên")).toHaveLength(1);
    expect(composer().props.value).toBe("");
    await act(async () => creation.resolve({ ...current, id: "new-chat" }));
    expect(mocks.send).toHaveBeenCalledWith("new-chat", "Chuyến đi đầu tiên", expect.any(String), { uiLocale: "vi" });
    expect(visibleTurns().filter(item => item.content === "Chuyến đi đầu tiên")).toHaveLength(1);
  } finally { await act(async () => creation.resolve({ ...current, id: "new-chat" })); }
});

it("does not clear an identical follow-up typed while the previous message is awaiting acknowledgement", async () => {
  const acceptance = deferred<MessageResult>();
  mocks.send.mockReturnValueOnce(acceptance.promise);
  await render();
  await act(async () => composer().props.onChangeText("Còn xe không?"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  await act(async () => composer().props.onChangeText("Còn xe không?"));
  await act(async () => acceptance.resolve({ id: "same-text", status: "Completed", errorCode: null, answer: null }));
  expect(composer().props.value).toBe("Còn xe không?");
  expect(visibleTurns().filter(item => item.role === "user" && item.content === "Còn xe không?")).toHaveLength(1);
});

it("keeps the immediate sending status in the conversation's English locale", async () => {
  const acceptance = deferred<MessageResult>();
  mocks.history.mockResolvedValue({ items: [{ ...message, answer: { ...answer, replyLocale: "en" } }], totalCount: 1 });
  mocks.send.mockReturnValueOnce(acceptance.promise);
  await render();
  await act(async () => composer().props.onChangeText("Find a car"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Send message" }).props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain("Sending message…");
  expect(composer().props.value).toBe("");
  await act(async () => acceptance.resolve({ id: "english-send", status: "Completed", errorCode: null, answer: null }));
  expect(mocks.send).toHaveBeenCalledWith("c1", "Find a car", expect.any(String), { uiLocale: "en" });
});

it("removes an unacknowledged optimistic turn without replacing a newer draft after a network failure", async () => {
  const acceptance = deferred<MessageResult>();
  mocks.send.mockReturnValueOnce(acceptance.promise);
  await render();
  await act(async () => composer().props.onChangeText("Tin đang gửi"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  expect(visibleTurns().some(item => item.content === "Tin đang gửi")).toBe(true);
  await act(async () => composer().props.onChangeText("Nháp mới của tôi"));
  await act(async () => acceptance.reject(new Error("offline")));
  expect(composer().props.value).toBe("Nháp mới của tôi");
  expect(visibleTurns().some(item => item.content === "Tin đang gửi")).toBe(false);
  const originalRequest = mocks.send.mock.calls[0];
  await press("Thử lại");
  expect(mocks.send.mock.calls[1]).toEqual(originalRequest);
  expect(composer().props.value).toBe("Nháp mới của tôi");
});

it("reconciles server history IDs with the accepted turn without duplicate questions or answers", async () => {
  const timestamp = "2026-12-03T01:00:00Z";
  const reply = { content: "Xe đã được tìm thấy", sources: [], cards: [], actions: [] };
  mocks.send.mockResolvedValue({ id: "echo", status: "Completed", errorCode: null, acceptedAt: timestamp, completedAt: timestamp, answer: reply });
  await render();
  await act(async () => composer().props.onChangeText("Tìm xe ở Đà Nẵng"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  const key = chatList().props.keyExtractor(visibleTurns().find(item => item.role === "user" && item.requestId === "echo"));
  mocks.history.mockResolvedValue({ items: [
    { id: "mongo-user", role: "user", requestId: "echo", content: "Tìm xe ở Đà Nẵng", status: "Completed", createdAt: timestamp, answer: null },
    { id: "mongo-answer", role: "assistant", requestId: "echo", content: reply.content, status: "Completed", createdAt: timestamp, answer: reply },
  ], totalCount: 2 });
  await act(async () => mocks.event!({ conversationId: "c1", status: "Completed" }));
  expect(visibleTurns().filter(item => item.role === "user" && item.requestId === "echo")).toHaveLength(1);
  expect(visibleTurns().filter(item => item.role === "assistant" && item.requestId === "echo")).toHaveLength(1);
  expect(chatList().props.keyExtractor(visibleTurns().find(item => item.role === "user" && item.requestId === "echo"))).toBe(key);
});

it("ignores a delayed send-history refresh after the user changes conversations", async () => {
  const history = deferred<{ items: (typeof message)[]; totalCount: number }>();
  const other = { ...current, id: "c2", createdAt: "2026-10-21" };
  mocks.list.mockResolvedValue({ items: [current, other] });
  mocks.send.mockResolvedValue({ id: "old-chat-send", status: "Completed", errorCode: null, answer: null });
  await render();
  mocks.history.mockReturnValueOnce(history.promise).mockResolvedValue({ items: [{ ...message, id: "other-message", content: "Nội dung cuộc trò chuyện khác" }], totalCount: 1 });
  try {
    await act(async () => composer().props.onChangeText("Tin trong hội thoại cũ"));
    await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
    await act(async () => tree.root.findByProps({ accessibilityLabel: "Lịch sử trò chuyện" }).props.onPress());
    await act(async () => {
      const choices = tree.root.findAllByType("Pressable" as never).filter(node => JSON.stringify(node.findAllByType("Text" as never).map(text => text.props.children)).includes("Trò chuyện với MoveVN"));
      choices[1]!.props.onPress();
    });
    await act(async () => history.resolve({ items: [{ ...message, content: "Lịch sử cũ đến muộn" }], totalCount: 1 }));
    expect(visibleTurns().some(item => item.content === "Nội dung cuộc trò chuyện khác")).toBe(true);
    expect(visibleTurns().some(item => item.content === "Tin trong hội thoại cũ" || item.content === "Lịch sử cũ đến muộn")).toBe(false);
  } finally { await act(async () => history.resolve({ items: [], totalCount: 0 })); }
});
afterEach(async () => { if (tree) await act(async () => tree.unmount()); vi.useRealTimers(); });

it("does not turn failed resource lookups into empty catalog or promotion messages", async () => {
  mocks.history.mockResolvedValue({ items: [{ ...message, answer: { ...answer, cards: ["promotions.list", "vehicles.reviews", "vehicles.search"].map(name => ({ name, data: { items: [], lookupStatus: "unavailable", availabilityChecked: false } })) } }], totalCount: 1 });
  await render();
  const output = JSON.stringify(tree.toJSON());
  expect(output).toContain("Tra cứu đang gián đoạn");
  expect(output).not.toContain("Hiện chưa có mã giảm giá nào");
  expect(output).not.toContain("Xe này chưa có đánh giá công khai");
  expect(output).not.toContain("cần ngày nhận và trả để kiểm tra lịch trống");
});

it("asks about the selected card with its source message even while another vehicle page is open", async () => {
  useAssistantUi.setState({ vehicleDetailId: 99 });
  mocks.history.mockResolvedValue({ items: [{ ...message, requestId: "m1" }], totalCount: 1 });
  await render();
  await press("Hỏi về xe này");
  expect(mocks.send).toHaveBeenCalledWith("c1", "Cho tôi biết thêm về xe này", expect.any(String), {
    uiLocale: "vi", context: { vehicleId: 7, source: "assistant_card", sourceMessageId: "m1" },
  });
});

it("retries the same card reference after a lost response even if the current vehicle page changes", async () => {
  useAssistantUi.setState({ vehicleDetailId: 99 });
  mocks.history.mockResolvedValue({ items: [{ ...message, requestId: "m1" }], totalCount: 1 });
  mocks.send.mockRejectedValueOnce(new Error("offline"));
  await render(); await press("Hỏi về xe này");
  await act(async () => useAssistantUi.setState({ vehicleDetailId: 88 }));
  await press("Thử lại");
  expect(mocks.send.mock.calls[1]![2]).toBe(mocks.send.mock.calls[0]![2]);
  expect(mocks.send.mock.calls[1]![3]).toEqual({ uiLocale: "vi", context: { vehicleId: 7, source: "assistant_card", sourceMessageId: "m1" } });
});

it("opens a policy source and returns to the conversation", async () => {
  await render(); await press("Chính sách thuê xe");
  const detail = tree.root.findByType("PolicyDetailScreen" as never);
  expect(detail.props.slug).toBe("thue-xe");
  await act(async () => detail.props.onBack());
  expect(button("Chính sách thuê xe")).toBeDefined();
});

it("opens the booking funnel before a vehicle is selected and requests more search results", async () => {
  await render(); await press("Xem thêm xe");
  expect(mocks.send).toHaveBeenCalledWith("c1", "Xem thêm xe", expect.any(String), { uiLocale: "vi" });
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Đặt xe nhanh" }).props.onPress());
  const funnel = tree.root.findByType("BookingFunnel" as never);
  expect(funnel.props.conversationId).toBe("c1");
  expect(funnel.props.vehicles[0].id).toBe(7);
  expect(props.onQuickBook).not.toHaveBeenCalled();
});

it("reuses the same request id after a lost send response", async () => {
  mocks.send.mockRejectedValueOnce(new Error("offline"));
  await render();
  const input = tree.root.findAllByType("TextInput" as never)[0]!;
  await act(async () => input.props.onChangeText("Tìm xe"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  await press("Thử lại");
  expect(mocks.send.mock.calls[1]).toEqual(mocks.send.mock.calls[0]);
});

it("retains the draft and request id while schema readiness is temporarily unavailable", async () => {
  mocks.send.mockRejectedValueOnce({ response: { status: 503, data: { code: "AI_SCHEMA_NOT_READY" } } });
  await render();
  await act(async () => tree.root.findAllByType("TextInput" as never)[0]!.props.onChangeText("Xin chào"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  expect(tree.root.findAllByType("TextInput" as never)[0]!.props.value).toBe("Xin chào");
  await press("Thử lại");
  expect(mocks.send.mock.calls[1]).toEqual(mocks.send.mock.calls[0]);
});

it.each([400, 403, 404])("preserves the draft without offering a blind resend after HTTP %i", async status => {
  mocks.send.mockRejectedValueOnce({ response: { status, data: { message: "private server detail" } } });
  await render();
  await act(async () => tree.root.findAllByType("TextInput" as never)[0]!.props.onChangeText("Xin chào"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  expect(tree.root.findAllByType("TextInput" as never)[0]!.props.value).toBe("Xin chào");
  expect(tree.root.findAllByType("Pressable" as never).filter(node => JSON.stringify(node.findAllByType("Text" as never).map(text => text.props.children)).includes("Thử lại"))).toHaveLength(0);
  expect(JSON.stringify(tree.toJSON())).not.toContain("private server detail");
});

it("accepts the next composed turn while an earlier accepted turn is queued", async () => {
  mocks.history.mockResolvedValue({ items: [{ id: "user:q1", role: "user", status: "Queued", content: "Tìm xe", requestId: "q1", createdAt: "2026-10-27T00:00:00Z" }], totalCount: 1 });
  mocks.send.mockResolvedValue({ id: "q2", status: "Queued", answer: null });
  await render();
  await act(async () => tree.root.findAllByType("TextInput" as never)[0]!.props.onChangeText("Xe ở Đà Nẵng"));
  expect(tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.disabled).toBe(false);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  expect(mocks.send).toHaveBeenCalledWith("c1", "Xe ở Đà Nẵng", expect.any(String), { uiLocale: "vi" });
});

it("polls each accepted request through repeated Processing responses without realtime", async () => {
  vi.useFakeTimers();
  mocks.history.mockResolvedValue({ items: [{ id: "user:q1", role: "user", status: "Queued", content: "Tìm xe", requestId: "q1", createdAt: "2026-10-27T00:00:00Z" }], totalCount: 1 });
  mocks.getMessage.mockResolvedValueOnce({ id: "q1", status: "Processing" }).mockResolvedValueOnce({ id: "q1", status: "Processing" }).mockResolvedValue({ id: "q1", status: "Completed", projectionStatus: "Pending", answer: { content: "Kết quả đã được ghi nhận", sources: [], cards: [], actions: [] } });
  await render();
  for (let index = 0; index < 3; index++) await act(async () => { await vi.advanceTimersByTimeAsync(3001); });
  expect(mocks.getMessage).toHaveBeenCalledTimes(3);
  expect(mocks.getMessage).toHaveBeenCalledWith("c1", "q1", expect.anything());
  expect(JSON.stringify(tree.toJSON())).toContain("Kết quả đã được ghi nhận");
});

it("retries feedback without resending the last question", async () => {
  mocks.history.mockResolvedValue({ items: [{ ...message, requestId: "r1" }], totalCount: 1 });
  mocks.feedback.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
  await render();
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Câu trả lời hữu ích" }).props.onPress());
  await press("Thử lại");
  expect(mocks.feedback).toHaveBeenCalledTimes(2);
  expect(mocks.send).not.toHaveBeenCalled();
});

it("retries only history after an accepted send whose refresh was interrupted", async () => {
  await render();
  mocks.history.mockRejectedValueOnce(new Error("offline"));
  await act(async () => tree.root.findAllByType("TextInput" as never)[0]!.props.onChangeText("Tin đã nhận"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  await press("Thử lại");
  expect(mocks.send).toHaveBeenCalledTimes(1);
});

it("refreshes conversation status after a realtime completion", async () => {
  await render();
  mocks.list.mockResolvedValue({ items: [{ ...current, status: "Closed" }] });
  await act(async () => { mocks.event?.({ conversationId: "c1", status: "Completed" }); });
  expect(button("Bắt đầu trò chuyện mới")).toBeDefined();
  expect(tree.root.findAllByProps({ accessibilityLabel: "Gửi tin nhắn" })).toHaveLength(0);
});

it("opens vehicle details separately from choosing a vehicle to book", async () => {
  await render(); await press("Xem chi tiết");
  expect(props.onViewVehicle).toHaveBeenCalledWith(7);
  expect(mocks.patch).not.toHaveBeenCalled();
  await press("Đặt xe này");
  expect(mocks.patch).not.toHaveBeenCalled();
  expect(tree.root.findByType("BookingFunnel" as never).props.initialVehicleId).toBe(7);
  expect(props.onViewVehicle).toHaveBeenCalledTimes(1);
});

it("reopens an old car card without patching its stale dates over the saved customer form", async () => {
  const oldPeriod = { startAt: "2099-11-20T02:00:00Z", endAt: "2099-11-23T02:00:00Z" };
  const saved = { draftId: "saved", version: 4, status: "Draft", slots: { vehicleId: 7, startAt: "2099-11-21T02:00:00Z", endAt: "2099-11-24T02:00:00Z" }, missing: [], bookingId: null };
  mocks.history.mockResolvedValue({ items: [{ ...message, answer: { ...answer, rentalPeriod: oldPeriod } }], totalCount: 1 });
  mocks.getDraft.mockResolvedValue(saved);
  mocks.patch.mockResolvedValue({ ...saved, version: 5 });
  mocks.state.mockResolvedValue({ activeFilters: { startAt: saved.slots.startAt, endAt: saved.slots.endAt }, slotEvidence: { startAt: { origin: "CustomerForm", confirmation: "Confirmed", precision: "DateTime" }, endAt: { origin: "CustomerForm", confirmation: "Confirmed", precision: "DateTime" } } });
  await render(); await press("Đặt xe này");
  expect(mocks.patch).not.toHaveBeenCalled();
  const { default: RealFunnel } = await vi.importActual<typeof import("@/features/assistant/components/BookingFunnel")>("@/features/assistant/components/BookingFunnel");
  const funnelProps = tree.root.findByType("BookingFunnel" as never).props as React.ComponentProps<typeof RealFunnel>;
  expect(funnelProps.initialPeriod).toEqual(oldPeriod);
  await act(async () => tree.update(React.createElement(RealFunnel, funnelProps)));
  expect(mocks.patch).not.toHaveBeenCalled();
  const { default: RentalField } = await import("@/features/assistant/components/AssistantRentalField");
  const fields = tree.root.findAllByType(RentalField);
  expect(fields[0]!.props.value).toBe("2099-11-21");
  expect(fields[1]!.props.value).toBe("09:00");
  expect(fields[2]!.props.value).toBe("2099-11-24");
  expect(fields[3]!.props.value).toBe("09:00");
});

it("renders localized catalog enums and keeps unknown metadata unchanged", async () => {
  mocks.history.mockResolvedValue({ items: [{ ...message, answer: { ...answer, replyLocale: "en", cards: [{ name: "vehicles.search", data: { items: [{ id: 7, transmission: "Số tự động", fuelType: "Xăng" }, { id: 8, transmission: "Custom gearbox", fuelType: "Hybrid" }] } }] } }], totalCount: 1 });
  await render();
  const output = JSON.stringify(tree.toJSON());
  expect(output).toContain("Automatic · Petrol");
  expect(output).toContain("Custom gearbox · Hybrid");
  expect(output).not.toContain("Số tự động");
});

it("uses the stored conversation and does not merge messages from another history", async () => {
  const other = { ...current, id: "c2", createdAt: "2026-10-21" };
  mocks.stored.mockResolvedValue("c2");
  mocks.list.mockResolvedValue({ items: [current, other] });
  mocks.history.mockImplementation(async (id: string) => ({ items: [{ ...message, id, content: id === "c2" ? "Second chat" : "First chat" }], totalCount: 1 }));
  await render(); expect(JSON.stringify(tree.toJSON())).toContain("Second chat");
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Lịch sử trò chuyện" }).props.onPress());
  await act(async () => { const rows = tree.root.findAllByType("Pressable" as never).filter(node => JSON.stringify(node.findAllByType("Text" as never).map(text => text.props.children)).includes("Trò chuyện với MoveVN")); rows[0]!.props.onPress(); });
  const content = JSON.stringify(tree.toJSON());
  expect(content).toContain("First chat"); expect(content).not.toContain("Second chat");
});

it("uses server quick replies and supplies contextual fallbacks", () => {
  expect(getAssistantReplies("Ngày nào?", ["Ngày mai"])).toEqual(["Ngày mai"]);
  expect(getAssistantReplies("Ngày nào?", [])).toEqual([]);
  expect(getAssistantReplies("Ngân sách bao nhiêu?")).toContain("Tìm ô tô dưới 1 triệu/ngày");
  expect(getAssistantReplies("Ngày nào?")).toEqual(getAssistantReplies("Ngân sách bao nhiêu?"));
});

it("does not send empty questions", async () => {
  await render();
  const input = tree.root.findAllByType("TextInput" as never)[0]!;
  await act(async () => input.props.onChangeText("   "));
  expect(tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.disabled).toBe(true);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  expect(mocks.send).not.toHaveBeenCalled();
});

it("requires explicit staff consent and a support note before transferring", async () => {
  await render(); await press("Gặp nhân viên");
  expect(mocks.handoff).not.toHaveBeenCalled();
  expect(button("Đồng ý chuyển").props.disabled).toBe(true);
  await act(async () => tree.root.findByProps({ placeholder: "Bạn cần hỗ trợ vấn đề gì?" }).props.onChangeText("Cần hỗ trợ thuê xe"));
  mocks.list.mockResolvedValue({ items: [{ ...current, status: "WaitingForStaff", ticketId: 45 }] });
  await press("Đồng ý chuyển");
  expect(mocks.handoff).toHaveBeenCalledWith("c1", "Cần hỗ trợ thuê xe", "vi");
  expect(tree.root.findByProps({ placeholder: "Nhắn cho nhân viên…" })).toBeDefined();
});

it("shows a failed AI request as a retryable error without fabricating an answer", async () => {
  mocks.history.mockResolvedValue({ items: [{ id: "failed", role: "user", status: "Failed", content: "Xin chào", requestId: "failed-id", createdAt: "2026-10-22" }], totalCount: 1 });
  await render();
  expect(mocks.getMessage).toHaveBeenCalledWith("c1", "failed-id", expect.anything());
  expect(button("Thử lại")).toBeDefined();
  expect(JSON.stringify(tree.toJSON())).not.toContain("Tìm được xe");
});

it("closes input on an ended conversation and allows starting a clean conversation", async () => {
  mocks.stored.mockResolvedValue("c1");
  mocks.list.mockResolvedValue({ items: [{ ...current, status: "Closed" }] });
  await render();
  expect(tree.root.findAllByProps({ accessibilityLabel: "Gửi tin nhắn" })).toHaveLength(0);
  await press("Bắt đầu trò chuyện mới");
  expect(tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" })).toBeDefined();
  expect(JSON.stringify(tree.toJSON())).not.toContain("Tìm được xe");
});

it("uses replyLocale for English UI and cards while keeping the response verbatim", async () => {
  mocks.history.mockResolvedValue({ items: [{ ...message, content: "Pick up in Đà Nẵng.", answer: { ...answer, replyLocale: "en", content: "Pick up in Đà Nẵng." } }], totalCount: 1 });
  await render();
  const output = JSON.stringify(tree.toJSON());
  expect(output).toContain("MoveVN assistant");
  expect(output).toContain("Book this car");
  expect(output).toContain("Pick up in Đà Nẵng.");
  expect(tree.root.findByProps({ placeholder: "Ask MoveVN…" })).toBeDefined();
});

it("uses the UI preference for a new conversation after auto-detecting English in a previous one", async () => {
  mocks.history.mockResolvedValue({ items: [{ ...message, answer: { ...answer, replyLocale: "en" } }], totalCount: 1 });
  await render();
  expect(JSON.stringify(tree.toJSON())).toContain("MoveVN assistant");
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Cuộc trò chuyện mới" }).props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain("Trợ lý MoveVN");
  expect(JSON.stringify(tree.toJSON())).not.toContain("MoveVN assistant");
});

it("uses a newer message language over the previous English conversation locale", async () => {
  mocks.history.mockResolvedValue({ items: [{ ...message, answer: { ...answer, replyLocale: "en" } }, { id: "user:new", requestId: "new", role: "user", status: "Queued", replyLocale: "vi", content: "Trả lời tiếng Việt nhé", createdAt: "2026-10-23", answer: null }], totalCount: 2 });
  await render();
  const output = JSON.stringify(tree.toJSON());
  expect(output).toContain("Trợ lý MoveVN");
  expect(output).toContain('"placeholder":"Hỏi MoveVN…"');
  expect(output).toContain("Book this car"); // Historical English cards keep their own language.
});

it("keeps a completed reply after its question when history has not projected the user row yet", async () => {
  const timestamp = "2026-10-24T00:00:00Z";
  mocks.send.mockResolvedValue({ id: "new-receipt", status: "Completed", acceptedAt: timestamp, completedAt: timestamp, answer: { content: "Reply belongs after the new question", sources: [], cards: [], actions: [] } });
  await render();
  await act(async () => tree.root.findAllByType("TextInput" as never)[0]!.props.onChangeText("New question before the reply"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  const output = JSON.stringify(tree.toJSON());
  expect(output.indexOf("New question before the reply")).toBeGreaterThan(0);
  expect(output.indexOf("New question before the reply")).toBeLessThan(output.indexOf("Reply belongs after the new question"));
});

it("uses a new request ID when the same question refers to a different vehicle after a lost response", async () => {
  mocks.send.mockRejectedValueOnce(new Error("offline"));
  useAssistantUi.setState({ vehicleDetailId: 7 });
  await render();
  await act(async () => tree.root.findAllByType("TextInput" as never)[0]!.props.onChangeText("Is this car available?"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  await act(async () => useAssistantUi.setState({ vehicleDetailId: 8 }));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  expect(mocks.send.mock.calls[1]![2]).not.toBe(mocks.send.mock.calls[0]![2]);
  expect(mocks.send.mock.calls[1]![3]).toEqual({ uiLocale: "vi", context: { vehicleId: 8, source: "vehicle_detail" } });
});

it("requests a real conversation language switch when the user selects English", async () => {
  await render();
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Switch to English" }).props.onPress());
  expect(mocks.send).toHaveBeenCalledWith("c1", "Please reply in English.", expect.any(String), { uiLocale: "en" });
});

it("attaches the current vehicle page reference without exposing page text", async () => {
  useAssistantUi.setState({ vehicleDetailId: 17 });
  await render();
  await act(async () => tree.root.findAllByType("TextInput" as never)[0]!.props.onChangeText("Is this car available?"));
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Gửi tin nhắn" }).props.onPress());
  expect(mocks.send).toHaveBeenCalledWith("c1", "Is this car available?", expect.any(String), { uiLocale: "vi", context: { vehicleId: 17, source: "vehicle_detail" } });
});

it("opens consent rather than transferring immediately for a server handoff action", async () => {
  mocks.history.mockResolvedValue({ items: [{ ...message, answer: { ...answer, actions: [{ type: "RequestHandoff" }] } }], totalCount: 1 });
  await render();
  expect(tree.root.findAllByType("Pressable" as never).filter(node => JSON.stringify(node.findAllByType("Text" as never).map(text => text.props.children)).includes("Gặp nhân viên"))).toHaveLength(2);
  await press("Gặp nhân viên");
  expect(mocks.handoff).not.toHaveBeenCalled();
  expect(JSON.stringify(tree.toJSON())).toContain("Nhân viên sẽ được xem nội dung cuộc trò chuyện");
});


it("restores the selected car from history and clears it without using the current page", async () => {
  useAssistantUi.setState({ vehicleDetailId: 99 });
  const selected = { ...message, requestId: "m1", answer: { ...answer, cards: [], selectedVehicle: { id: 7, name: "Honda City" } } };
  mocks.history.mockResolvedValue({ items: [selected], totalCount: 1 });
  await render();
  expect(JSON.stringify(tree.toJSON())).toContain("Đang trao đổi về xe");
  expect(JSON.stringify(tree.toJSON())).toContain("Honda City");
  const cleared = { ...message, id: "assistant:m2", requestId: "m2", answer: { ...answer, cards: [], selectedVehicle: null } };
  mocks.history.mockResolvedValue({ items: [selected, cleared], totalCount: 2 });
  mocks.send.mockResolvedValue({ id: "m2", status: "Completed", answer: cleared.answer });
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Bỏ chọn xe" }).props.onPress());
  expect(mocks.send).toHaveBeenCalledWith("c1", "Bỏ chọn xe", expect.any(String), { uiLocale: "vi" });
  expect(tree.root.findAllByProps({ accessibilityLabel: "Bỏ chọn xe" })).toHaveLength(0);
});

it("shows a newer completion while conversation-list loading is blocked and coalesces duplicate events", async () => {
  vi.useFakeTimers();
  await render();
  const list = deferred<{ items: (typeof current)[] }>();
  mocks.list.mockReturnValueOnce(list.promise);
  const initialHistoryReads = mocks.history.mock.calls.length;
  const initialListReads = mocks.list.mock.calls.length;
  await act(async () => {
    mocks.event!({ conversationId: "c1", status: "DraftUpdated" });
    await vi.advanceTimersByTimeAsync(0);
  });
  const latest = { ...message, id: "latest-answer", content: "Báo giá mới đã sẵn sàng",
    answer: { ...answer, content: "Báo giá mới đã sẵn sàng" } };
  mocks.history.mockResolvedValue({ items: [message, latest], totalCount: 2 });
  await act(async () => {
    for (let index = 0; index < 3; index++) mocks.event!({ conversationId: "c1", status: "Completed" });
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(visibleTurns().some(item => item.content === latest.content)).toBe(true);
  expect(mocks.history).toHaveBeenCalledTimes(initialHistoryReads + 2);
  expect(mocks.list).toHaveBeenCalledTimes(initialListReads + 1);
  await act(async () => { list.resolve({ items: [current] }); await vi.advanceTimersByTimeAsync(0); });
});

it("keeps an in-flight poll through reconnect and never revives Processing after completed history", async () => {
  vi.useFakeTimers();
  const status = deferred<MessageResult>();
  const queued = { id: "user:queued", role: "user", requestId: "queued", status: "Queued",
    content: "Tìm xe", createdAt: "2026-12-16T00:00:00Z", answer: null };
  mocks.history.mockResolvedValue({ items: [queued], totalCount: 1 });
  mocks.getMessage.mockReturnValueOnce(status.promise);
  await render();
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  expect(mocks.getMessage).toHaveBeenCalledTimes(1);
  const signal = mocks.getMessage.mock.calls[0]![2] as AbortSignal;
  await act(async () => { mocks.connection!(true); await vi.advanceTimersByTimeAsync(0); });
  expect(signal.aborted).toBe(false);
  expect(mocks.subscribe).toHaveBeenCalledTimes(1);
  const reply = { ...message, id: "assistant:queued", requestId: "queued",
    content: "Kết quả đã hoàn tất", answer: { ...answer, content: "Kết quả đã hoàn tất" } };
  mocks.history.mockResolvedValue({ items: [{ ...queued, status: "Completed" }, reply], totalCount: 2 });
  await act(async () => { mocks.event!({ conversationId: "c1", status: "Completed" }); await vi.advanceTimersByTimeAsync(0); });
  await act(async () => { status.resolve({ id: "queued", status: "Processing", answer: null, errorCode: null }); await vi.advanceTimersByTimeAsync(10000); });
  expect(visibleTurns().some(item => item.content === reply.content)).toBe(true);
  expect(mocks.getMessage).toHaveBeenCalledTimes(1);
});

it("does not overwrite a newly accepted staff handoff with an older list response", async () => {
  vi.useFakeTimers();
  await render();
  const oldList = deferred<{ items: (typeof current)[] }>();
  mocks.list.mockReturnValueOnce(oldList.promise).mockResolvedValue({ items: [{ ...current, status: "WaitingForStaff", ticketId: 45 }] });
  await act(async () => { mocks.event!({ conversationId: "c1", status: "Completed" }); await vi.advanceTimersByTimeAsync(0); });
  await press("Gặp nhân viên");
  await act(async () => tree.root.findByProps({ placeholder: "Bạn cần hỗ trợ vấn đề gì?" }).props.onChangeText("Cần hỗ trợ thuê xe"));
  await press("Đồng ý chuyển");
  await act(async () => { oldList.resolve({ items: [current] }); await vi.advanceTimersByTimeAsync(0); });
  expect(tree.root.findByProps({ placeholder: "Nhắn cho nhân viên…" })).toBeDefined();
  expect(mocks.subscribe).toHaveBeenCalledTimes(1);
});

it("aborts an old conversation poll and ignores its late reply after opening a new chat", async () => {
  vi.useFakeTimers();
  const status = deferred<MessageResult>();
  mocks.history.mockResolvedValue({ items: [{ id: "user:old", role: "user", requestId: "old",
    status: "Queued", content: "Tin cũ", createdAt: "2026-12-16T00:00:00Z", answer: null }], totalCount: 1 });
  mocks.getMessage.mockReturnValueOnce(status.promise);
  await render();
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  const signal = mocks.getMessage.mock.calls[0]![2] as AbortSignal;
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Cuộc trò chuyện mới" }).props.onPress());
  expect(signal.aborted).toBe(true);
  await act(async () => {
    status.resolve({ id: "old", status: "Completed", errorCode: null, answer: { sources: [], cards: [], actions: [], content: "Phản hồi cũ đến muộn" } });
    await vi.advanceTimersByTimeAsync(10000);
  });
  expect(visibleTurns()).toHaveLength(0);
  expect(mocks.getMessage).toHaveBeenCalledTimes(1);
});
