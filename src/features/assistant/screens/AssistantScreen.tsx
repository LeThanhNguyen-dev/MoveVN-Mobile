import { Text, TextInput, Pressable, AssistantLocaleProvider, useAssistantLanguagePreference, useAssistantLocale } from "../assistantLocale";
import { assistantDate, assistantMoney, assistantText, assistantVehicleLabel, setAssistantRequestLocale, type AssistantLocale } from "../assistantLanguage";
import { useAssistantUi } from "../useAssistantUi";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  Text as NativeText,
} from "react-native";
import { CalendarDays, FileCheck2, Search, CalendarCheck, Headphones, History, Plus, RotateCcw, Send, ThumbsDown, ThumbsUp, X } from "lucide-react-native";

import { useAuthStore } from "@/features/auth/hooks/useAuth";
import type { AssistantTheme as Theme } from "../assistantTheme";
import { useAssistantTheme as useTheme } from "../assistantTheme";
import { subscribeAssistant } from "@/features/assistant/assistantConnection";
import { getAssistantReplies } from "@/features/assistant/assistantPresentation";
import AssistantMascot, { AssistantThinking } from "../components/AssistantMascot";
import { useAssistantMotion } from "../useAssistantMotion";
import BookingFunnel from "@/features/assistant/components/BookingFunnel";
import PolicyDetailScreen from "@/features/cms/screens/PolicyDetailScreen";
import { Image } from "expo-image";
import * as SecureStore from "@/services/deviceStorage";
import { AgentBlocks } from "@/features/assistant/components/AssistantBooking";
import {
  assistantError,
  assistantFailure as failure,
  createConversation,
  getHistory,
  getMessage,
  handoff,
  listConversations,
  sendFeedback,
  sendQuestion,
} from "@/features/assistant/assistantService";
import type { AssistantAnswer, AssistantInputContext, Conversation, MessageResult, ResourceCard, TimelineItem } from "@/features/assistant/assistantService";
import { answerActionsAllowed, conversationSelectedVehicle, applyMessageResult, assistantSendCanRetry, bookingPeriodFromCard, conversationBookingPeriod, isPendingMessage, pendingNotice } from "@/features/assistant/assistantProtocol";

// Port từ FrontEnd AssistantWidget.tsx, gồm cả booking (đặt xe nhanh,
// xác nhận trong chat, thanh toán) như bản web.

const statusText: Record<string, string> = {
  BotActive: "Tư vấn cùng AI",
  WaitingForStaff: "Đang chờ nhân viên",
  StaffActive: "Nhân viên đang hỗ trợ",
  Closed: "Cuộc trò chuyện đã kết thúc",
};

const prompts = ["Thuê xe cần giấy tờ gì?", "Tìm xe phù hợp với tôi", "Tôi muốn xem booking của mình"];

function newClientId() {
  // Backend SendAssistantMessageRequest.ClientMessageId là Guid.
  // Web dùng crypto.randomUUID(); RN dùng UUID v4 thuần để tránh 400.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// AI trả về markdown. RN Text không tự render nên parse thủ công cho khớp
// AssistantMarkdown bên web: **đậm**, `code`, [text](url), danh sách 1./-.
const INLINE_RE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\((?:https?:\/\/)[^)\s]+\))/g;
const ORDERED_RE = /^\s*\d+[.)]\s+/;
const UNORDERED_RE = /^\s*[-*•]\s+/;

function renderInline(text: string, keyPrefix: string, linkColor: string) {
  return text.split(INLINE_RE).map((part, index) => {
    if (part === "") return null;
    const key = `${keyPrefix}-${index}`;
    const bold = /^\*\*([^*\n]+)\*\*$/.exec(part);
    if (bold) {
      return (
        <NativeText key={key} style={stylesRef.bold}>
          {bold[1]}
        </NativeText>
      );
    }
    const code = /^`([^`\n]+)`$/.exec(part);
    if (code) {
      return (
        <NativeText key={key} style={stylesRef.code}>
          {code[1]}
        </NativeText>
      );
    }
    const link = /^\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part);
    if (link) {
      return (
        <NativeText
          key={key}
          style={{ color: linkColor, fontWeight: "700", textDecorationLine: "underline" }}
          onPress={() => void Linking.openURL(link[2]!)}
        >
          {link[1]}
        </NativeText>
      );
    }
    return <NativeText key={key}>{part}</NativeText>;
  });
}

function renderRichText(text: string, keyPrefix: string, linkColor: string) {
  const lines = text.split("\n");
  return lines.map((line, index) => {
    const trimmed = line.trim();
    let body = line;
    let marker: string | null = null;
    const ordered = ORDERED_RE.exec(trimmed);
    if (ordered) {
      marker = ordered[0].trim();
      body = trimmed.slice(ordered[0].length);
    } else {
      const unordered = UNORDERED_RE.exec(trimmed);
      if (unordered) {
        marker = "•";
        body = trimmed.slice(unordered[0].length);
      }
    }
    const key = `${keyPrefix}-l${index}`;
    return (
      <NativeText key={key}>
        {index > 0 ? "\n" : null}
        {marker !== null ? <NativeText style={stylesRef.listMarker}>{marker}  </NativeText> : null}
        {renderInline(body, key, linkColor)}
      </NativeText>
    );
  });
}

// Style chữ đậm dùng chung cho renderRichText (không phụ thuộc theme).
const stylesRef = StyleSheet.create({
  bold: { fontWeight: "800" },
  code: {
    fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }),
    backgroundColor: "rgba(127,127,127,0.18)",
    borderRadius: 3,
  },
  listMarker: { fontWeight: "700" },
});

// Hiệu ứng hiện dần cho từng bong bóng tin nhắn mới (mượt hơn khi AI trả lời).
function BubbleIn({ children }: { children: ReactNode }) {
  const progress = useRef(new Animated.Value(0)).current;
  const motion = useAssistantMotion();
  useEffect(() => {
    if (!motion) { progress.setValue(1); return; }
    const animation = Animated.timing(progress, { toValue: 1, duration: 220, useNativeDriver: true, isInteraction: false });
    animation.start();
    return () => animation.stop();
  }, [motion, progress]);
  return (
    <Animated.View style={{ opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

// Tham số điền sẵn sang màn CreateBooking (giống web navigate kèm AssistantBookingState).
export type QuickBookParams = {
  vehicleId?: number;
  startAt?: string | null;
  endAt?: string | null;
  promoCode?: string | null;
  pickupAddress?: string | null;
  returnAddress?: string | null;
  customerNote?: string | null;
};

type ScreenProps = {
  onBack: () => void; onViewVehicle?: (vehicleId: number) => void; onViewBooking?: (bookingId: number) => void; onQuickBook?: (params: QuickBookParams) => void; onBookingConfirmed?: (bookingId: number) => void;
};
export default function AssistantScreen(props: ScreenProps) {
  const [locale, setLocale] = useAssistantLanguagePreference();
  return <AssistantLocaleProvider locale={locale}><AssistantContent {...props} locale={locale} onLocaleChange={setLocale} /></AssistantLocaleProvider>;
}

function AssistantContent({
  onBack,
  onViewVehicle,
  onViewBooking,
  onQuickBook,
  onBookingConfirmed,
  locale: preferredLocale, onLocaleChange,
}: {
  onBack: () => void;
  onViewVehicle?: (vehicleId: number) => void;
  onViewBooking?: (bookingId: number) => void;
  onQuickBook?: (params: QuickBookParams) => void;
  onBookingConfirmed?: (bookingId: number) => void;
  locale: AssistantLocale; onLocaleChange: (locale: AssistantLocale) => void;
}) {
  const user = useAuthStore((state) => state.user);
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [sendingMessage, setSendingMessage] = useState<TimelineItem | null>(null);
  const timeline = useMemo(() => sendingMessage ? [...items, sendingMessage] : items, [items, sendingMessage]);
  const selectedVehicle = conversationSelectedVehicle(items);
  const languageItem = [...items].reverse().find(item => item.answer?.replyLocale || item.replyLocale);
  const locale = languageItem?.answer?.replyLocale ?? languageItem?.replyLocale ?? preferredLocale;
  useEffect(() => { setAssistantRequestLocale(locale); return () => setAssistantRequestLocale(undefined); }, [locale]);
  const [draft, setDraft] = useState("");
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  const [progress, setProgress] = useState("MoveVN đang tìm câu trả lời…");
  const [confirmStaff, setConfirmStaff] = useState(false);
  const [staffNote, setStaffNote] = useState("");
  const [firstPage, setFirstPage] = useState(1);
  const [votes, setVotes] = useState<Record<string, boolean>>({});
  const [uncertain, setUncertain] = useState<string | null>(null);
  const retryAction = useRef<(() => void) | null>(null);
  const pendingRequests = useRef(new Map<string, MessageResult>());
  const receipts = useRef(new Map<string, MessageResult>());
  const acceptedMessages = useRef(new Map<string, TimelineItem>());
  const optimisticKeys = useRef(new Map<string, string>());
  const shownFailures = useRef(new Set<string>());
  const attempts = useRef(new Map<string, { key: string; conversationId: string; content: string; clientId: string; uiLocale: AssistantLocale; context?: AssistantInputContext }>());
  const serverOffset = useRef(0);

  const [funnelOpen, setFunnelOpen] = useState(false);
  const [funnelPeriod, setFunnelPeriod] = useState<{ startAt?: string; endAt?: string }>({});
  const [funnelSelection, setFunnelSelection] = useState<{ vehicleId?: number; promoCode?: string }>({});
  const [policySlug, setPolicySlug] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const attempt = useRef<{ key: string; conversationId: string; content: string; clientId: string; uiLocale: AssistantLocale; context?: AssistantInputContext } | null>(null);
  const hydrated = useRef(false);
  const alive = useRef(true);
  const conversationEpoch = useRef(0);
  const sendLock = useRef(false);
  const listRef = useRef<FlatList>(null);
  const refreshSequence = useRef(0);
  const sendLatest = useRef<(content: string, locale?: AssistantLocale, reference?: AssistantInputContext) => Promise<void>>(async () => {});
  const earliestPage = useRef<number | null>(null);
  const storageKey = `movevn_assistant_${user?.userId}`;
  const vehicleDetailId = useAssistantUi(state => state.vehicleDetailId);
  const localeRef = useRef(locale); localeRef.current = locale;
  const assistantFailure = (error: unknown, fallback: string) => failure(error, fallback, localeRef.current);
  const latestDraftVersion = Math.max(-1, ...items.map(item => item.draftVersion ?? -1));
  const latestActionId = [...items].reverse().find(item => item.answer?.blocks?.some(block => ["confirmCard", "addressCard"].includes(block.type)))?.id;

  useEffect(() => {
    if (conversation && user) void SecureStore.setItemAsync(storageKey, conversation.id).catch(() => undefined);
  }, [conversation?.id, storageKey, user]);

  const refresh = useCallback(async (selected: Conversation, signal?: AbortSignal) => {
    const epoch = conversationEpoch.current;
    const sequence = ++refreshSequence.current;
    const initial = await getHistory(selected.id, 1, signal);
    const lastPage = Math.max(1, Math.ceil(initial.totalCount / 50));
    // Giống web: chỉ tải từ trang đã tải gần nhất tới trang mới nhất,
    // tránh fetch toàn bộ mỗi lần poll khi chat dài.
    const startPage = Math.min(earliestPage.current ?? lastPage, lastPage);
    let rows: TimelineItem[] = [];
    for (let pageNumber = startPage; pageNumber <= lastPage; pageNumber++) {
      const page = pageNumber === 1 ? initial : await getHistory(selected.id, pageNumber, signal);
      rows.push(...page.items);
    }
    if (!alive.current || signal?.aborted || sequence !== refreshSequence.current || epoch !== conversationEpoch.current) return;
    setRevision(value => value + 1);
    // Keep the accepted question while the server's history projection catches up.
    for (const [id, message] of acceptedMessages.current) {
      if (rows.some(row => row.role === "user" && row.requestId === id)) acceptedMessages.current.delete(id);
      else rows.push(message);
    }
    for (const result of receipts.current.values()) rows = applyMessageResult(rows, result);
    earliestPage.current = startPage;
    setItems((previous) => {
      // History can use a database ID while the receipt uses user:<requestId>.
      // Reconcile the same turn by request ID instead of rendering both copies.
      const key = (item: TimelineItem) => item.requestId && (item.role === "user" || item.role === "assistant") ? `${item.role}:${item.requestId}` : item.id;
      const byId = new Map(previous.map((item) => [key(item), item]));
      const merged = new Map(byId);
      for (const item of rows) merged.set(key(item), item);
      let next = [...merged.values()].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
      for (const result of receipts.current.values()) next = applyMessageResult(next, result);
      return next.length === previous.length && next.every((item, index) => item === previous[index]) ? previous : next;
    });
    setFirstPage(startPage);
    for (const item of rows.filter(row => row.role === "user" && row.requestId)) {
      if (isPendingMessage(item) && !receipts.current.has(item.requestId!)) pendingRequests.current.set(item.requestId!, { ...pendingRequests.current.get(item.requestId!), ...item, id: item.requestId!, errorCode: null, deadlineAt: item.deadlineAt ?? pendingRequests.current.get(item.requestId!)?.deadlineAt ?? new Date(Date.now() + 90000).toISOString() });
      else pendingRequests.current.delete(item.requestId!);
    }
    setPending(pendingRequests.current.size > 0);
    const failed = [...rows].reverse().find((item) => item.role === "user" && item.status === "Failed");
    if (failed?.requestId && failed === rows[rows.length - 1] && !shownFailures.current.has(failed.requestId)) {
      shownFailures.current.add(failed.requestId);
      const result = await getMessage(selected.id, failed.requestId, signal);
      if (alive.current && !signal?.aborted && sequence === refreshSequence.current) { retryAction.current = result.diagnostics?.retryable === false ? null : () => void sendLatest.current(failed.content, failed.replyLocale ?? localeRef.current, failed.context ?? result.context); setError(assistantError(result.errorCode, result.replyLocale ?? localeRef.current)); }
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false; conversationEpoch.current++;
    };
  }, []);

  // Hydrate lần đầu mở màn hình.
  useEffect(() => {
    if (!user || hydrated.current) return;
    const abort = new AbortController();
    setLoading(true);
    listConversations(abort.signal)
      .then(async (page) => {
        if (abort.signal.aborted) return;
        setConversations(page.items);
        const stored = await SecureStore.getItemAsync(storageKey).catch(() => null);
        if (abort.signal.aborted) return;
        const selected = page.items.find(item => item.id === stored) ?? page.items.find((item) => item.status !== "Closed") ?? null;
        setConversation(selected);
        if (selected) await refresh(selected, abort.signal);
        hydrated.current = true;
      })
      .catch((err) => {
        if (!abort.signal.aborted) { retryAction.current = () => void showHistory(); setError(assistantFailure(err, "Chưa kết nối được với máy chủ. Bạn thử lại nhé.")); }
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [user, refresh, storageKey]);

  // Realtime qua SignalR, fallback polling khi đang chờ.
  useEffect(() => {
    if (!conversation) return;
    const abort = new AbortController();
    const stop = subscribeAssistant(
      (event) => {
        if (event.conversationId !== conversation.id || abort.signal.aborted) return;
        const labels: Record<string, string> = {
          "vehicles.search": "Đang tìm xe…",
          "vehicles.availability": "Đang kiểm tra ngày trống…",
          "pricing.quote": "Đang tính giá chuyến đi…",
          "booking.draft.prepare": "Đang chuẩn bị xác nhận…",
        };
        setProgress(labels[event.status] ?? "MoveVN đang xử lý…");
        if (["Completed", "Failed", "Cancelled", "DraftUpdated", "Finishing"].includes(event.status)) {
          void refresh(conversation, abort.signal).catch(() => undefined);
          void listConversations(abort.signal).then(page => { const current = page.items.find(item => item.id === conversation.id); if (current && !abort.signal.aborted) setConversation(previous => previous?.status === current.status ? previous : current); }).catch(() => undefined);
        }
      },
      (online) => {
        if (!abort.signal.aborted) {
          setConnected(online);
          if (online) void refresh(conversation, abort.signal).catch(() => undefined);
        }
      },
    );
    return () => {
      abort.abort();
      stop();
    };
  }, [conversation, refresh]);

  useEffect(() => {
    if (!conversation) return;
    if (!pending && conversation.status !== "WaitingForStaff" && conversation.status !== "StaffActive") return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        let terminal = false;
        for (const [id, previous] of pendingRequests.current) {
          const result = await getMessage(conversation.id, id, abort.signal);
          if (abort.signal.aborted) return;
          if (result.serverNow && Number.isFinite(Date.parse(result.serverNow))) serverOffset.current = Date.parse(result.serverNow) - Date.now();
          const current = { ...previous, ...result, deadlineAt: result.deadlineAt ?? previous.deadlineAt };
          if (isPendingMessage(current)) pendingRequests.current.set(id, current);
          else { pendingRequests.current.delete(id); receipts.current.set(id, current); setItems(items => applyMessageResult(items, current)); terminal = true; }
        }
        setUncertain([...pendingRequests.current.values()].map(message => pendingNotice(message, Date.now() + serverOffset.current, localeRef.current)).find(Boolean) ?? null);
        setPending(pendingRequests.current.size > 0);
        if (terminal || conversation.ticketId) {
          await refresh(conversation, abort.signal);
          const page = await listConversations(abort.signal);
          const current = page.items.find(item => item.id === conversation.id);
          if (current && !abort.signal.aborted) setConversation(previous => previous?.status === current.status ? previous : current);
        }
      } catch { if (!abort.signal.aborted) setUncertain("Kết nối đang gián đoạn. Tin nhắn vẫn được giữ; MoveVN sẽ kiểm tra lại trạng thái."); }
      if (!abort.signal.aborted) timer = setTimeout(poll, connected && conversation.status === "BotActive" ? 5000 : 3000);
    };
    timer = setTimeout(poll, 3000);
    return () => { abort.abort(); clearTimeout(timer); };
  }, [conversation, pending, connected, refresh]);

  useEffect(() => {
    if (timeline.length > 0) {
      const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [timeline.length, pending, busy]);

  async function send(content = draftRef.current, preferredLocale = localeRef.current, reference?: AssistantInputContext) {
    if (!user || loading || conversation?.status === "Closed" || !content.trim() || content.trim().length > 2000 || sendLock.current) return;
    sendLock.current = true;
    setBusy(true);
    setError(null);
    setProgress("MoveVN đang tìm câu trả lời…");
    setUncertain(null);
    const optimisticKey = `sending:${newClientId()}`;
    setSendingMessage({ id: optimisticKey, role: "user", content: content.trim(), status: "Sending", createdAt: new Date().toISOString(), answer: null });
    setDraft(value => value.trim() === content.trim() ? "" : value);
    const epoch = conversationEpoch.current;
    let acceptedConversation: Conversation | null = null;
    try {
      const current = conversation ?? (await createConversation());
      if (!alive.current || epoch !== conversationEpoch.current) return;
      setConversation(current);
      hydrated.current = true;
      const context = reference ?? (!selectedVehicle && vehicleDetailId ? { vehicleId: vehicleDetailId, source: "vehicle_detail" as const } : undefined);
      const attemptKey = [current.id, content.trim(), context?.source ?? "", context?.vehicleId ?? "", context?.sourceMessageId ?? ""].join("\0");
      const request = attempts.current.get(attemptKey) ?? { key: attemptKey, conversationId: current.id, content: content.trim(), clientId: newClientId(), uiLocale: preferredLocale, context };
      attempt.current = request; attempts.current.set(attemptKey, request);
      const result = await sendQuestion(current.id, request.content, request.clientId, { uiLocale: request.uiLocale, ...(request.context ? { context: request.context } : {}) });
      if (!alive.current || epoch !== conversationEpoch.current) return;
      acceptedConversation = current;
      attempt.current = null; attempts.current.delete(attemptKey);
      retryAction.current = null;
      const userMessage: TimelineItem = { ...result, id: `user:${result.id}`, requestId: result.id, role: "user", context: request.context, content: request.content, createdAt: result.acceptedAt ?? result.startedAt ?? result.completedAt ?? new Date().toISOString(), answer: null };
      optimisticKeys.current.set(result.id, optimisticKey);
      acceptedMessages.current.set(result.id, userMessage);
      setSendingMessage(null);
      setItems(previous => applyMessageResult(previous.some(item => item.role === "user" && item.requestId === result.id) ? previous : [...previous, userMessage], result));
      if (isPendingMessage(result)) pendingRequests.current.set(result.id, { ...result, deadlineAt: result.deadlineAt ?? new Date(Date.now() + 90000).toISOString() });
      else receipts.current.set(result.id, result);
      setPending(pendingRequests.current.size > 0);
      // An acknowledged message must not hold the composer until history loads.
      void refresh(current).catch(() => {
        if (!alive.current || epoch !== conversationEpoch.current) return;
        retryAction.current = () => { void refresh(current).catch(() => undefined); };
        setError("Tin nhắn đã được nhận. Chưa tải được kết quả; hãy kiểm tra lại trạng thái.");
      });
    } catch (err) {
      if (!alive.current || epoch !== conversationEpoch.current) return;
      if (acceptedConversation) { const accepted = acceptedConversation; retryAction.current = () => { void refresh(accepted).catch(() => undefined); }; setError("Tin nh\u1eafn \u0111\u00e3 \u0111\u01b0\u1ee3c nh\u1eadn. Ch\u01b0a t\u1ea3i \u0111\u01b0\u1ee3c k\u1ebft qu\u1ea3; h\u00e3y ki\u1ec3m tra l\u1ea1i tr\u1ea1ng th\u00e1i."); return; }
      setSendingMessage(null);
      setDraft(value => value.trim() ? value : content);
      const retryable = assistantSendCanRetry(err);
      if (!retryable && attempt.current) { attempts.current.delete(attempt.current.key); attempt.current = null; }
      const originalReference = attempt.current?.context ?? reference;
      retryAction.current = retryable ? () => void send(content, preferredLocale, originalReference) : null;
      setError(assistantFailure(err, "Chưa xác nhận tin nhắn đã được nhận. Thử gửi lại sẽ giữ nguyên mã tin nhắn."));
    } finally {
      sendLock.current = false;
      if (alive.current && epoch === conversationEpoch.current) setBusy(false);
    }
  }

  sendLatest.current = send;

  function newConversation() {
    conversationEpoch.current++;
    pendingRequests.current.clear(); receipts.current.clear(); shownFailures.current.clear(); attempts.current.clear(); retryAction.current = null; setUncertain(null);
    acceptedMessages.current.clear(); optimisticKeys.current.clear(); setSendingMessage(null);
    void SecureStore.deleteItemAsync(storageKey).catch(() => undefined);
    refreshSequence.current++;
    attempt.current = null;
    setFirstPage(1);
    earliestPage.current = null;
    setConversation(null);
    setItems([]);
    setDraft("");
    setPending(false);
    setError(null);
    setHistoryOpen(false);
    setConfirmStaff(false);
    hydrated.current = true;
  }

  async function choose(current: Conversation) {
    conversationEpoch.current++;
    pendingRequests.current.clear(); receipts.current.clear(); shownFailures.current.clear(); attempts.current.clear(); retryAction.current = null; setUncertain(null);
    acceptedMessages.current.clear(); optimisticKeys.current.clear(); setSendingMessage(null);
    refreshSequence.current++;
    attempt.current = null;
    setItems([]);
    setFirstPage(1);
    earliestPage.current = null;
    setConversation(current);
    setError(null);
    setHistoryOpen(false);
    setLoading(true);
    setConfirmStaff(false);
    try {
      await refresh(current);
    } catch (err) {
      retryAction.current = () => void choose(current); setError(assistantFailure(err, "Không tải được hội thoại."));
    } finally {
      setLoading(false);
    }
  }

  async function earlier() {
    if (!conversation || firstPage <= 1 || loading) return;
    setLoading(true);
    try {
      const page = await getHistory(conversation.id, firstPage - 1);
      earliestPage.current = firstPage - 1;
      setItems((old) => {
        const byId = new Map(old.map((item) => [item.id, item]));
        for (const item of page.items) if (!byId.has(item.id)) byId.set(item.id, item);
        return [...byId.values()].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
      });
      setFirstPage(firstPage - 1);
    } catch (err) {
      retryAction.current = () => void earlier(); setError(assistantFailure(err, "Chưa tải được tin nhắn cũ."));
    } finally {
      setLoading(false);
    }
  }

  async function showHistory() {
    setHistoryOpen(true);
    setLoading(true);
    try {
      setConversations((await listConversations()).items);
    } catch (err) {
      retryAction.current = () => void showHistory(); setError(assistantFailure(err, "Không tải được lịch sử."));
    } finally {
      setLoading(false);
    }
  }

  async function transfer() {
    if (!staffNote.trim() || sendLock.current) return;
    sendLock.current = true;
    setBusy(true);
    setError(null);
    try {
      const current = conversation ?? (await createConversation());
      const updated = await handoff(current.id, staffNote.trim(), locale);
      setConversation(updated);
      setConfirmStaff(false);
      setPending(false);
      hydrated.current = true;
      await refresh(updated);
    } catch (err) {
      retryAction.current = () => void transfer(); setError(assistantFailure(err, "Chưa chuyển được yêu cầu. Bạn thử lại nhé."));
    } finally {
      sendLock.current = false;
      setBusy(false);
    }
  }

  async function vote(messageId: string, helpful: boolean) {
    if (!conversation) return;
    try {
      await sendFeedback(conversation.id, messageId, helpful);
      setVotes((old) => ({ ...old, [messageId]: helpful }));
    } catch (err) {
      retryAction.current = () => void vote(messageId, helpful); setError(assistantFailure(err, "Chưa gửi được đánh giá."));
    }
  }

  async function openQuickBook(selection: { vehicleId?: number; promoCode?: string } = {}, suggestedPeriod: { startAt?: string; endAt?: string } = {}) {
    if (!user?.roles.includes("Customer") || sendLock.current || busy || pending || loading || conversation?.status === "Closed" || conversation?.status === "WaitingForStaff" || conversation?.status === "StaffActive") return;
    sendLock.current = true;
    setBusy(true);
    setError(null);
    try {
      const current = conversation ?? (await createConversation());
      setConversation(current);
      hydrated.current = true;
      // Opening a card is local UI, like web. Persist only after the customer
      // reviews the form and continues, using the draft's current version.
      setFunnelSelection(selection);
      setFunnelPeriod(conversationBookingPeriod(items, suggestedPeriod));
      setFunnelOpen(true);
    } catch (err) {
      setError(assistantFailure(err, "Chưa mở được đặt xe nhanh. Bạn thử lại nhé."));
    } finally {
      sendLock.current = false;
      setBusy(false);
    }
  }

  function bookVehicle(vehicleId: number, startAt?: string | null, endAt?: string | null) {
    // A historical card is a suggestion, never a fresh customer date edit.
    // The funnel resolves it against the saved draft and authoritative state.
    void openQuickBook({ vehicleId }, { ...(startAt ? { startAt } : {}), ...(endAt ? { endAt } : {}) });
  }

  function applyPromoCode(code: string) {
    void openQuickBook({ promoCode: code.toUpperCase() });
  }

  function handleDraftChanged() {
    if (conversation) void refresh(conversation).catch(() => undefined);
  }

  const staff = conversation?.status === "WaitingForStaff" || conversation?.status === "StaffActive";
  const closed = conversation?.status === "Closed";
  const isCustomer = user?.roles.includes("Customer") ?? false;
  const lastQuestion = [...items].reverse().find((item) => item.role === "user")?.content;
  const lastAnswer = [...items].reverse().find((item) => item.answer);

  if (policySlug) return <PolicyDetailScreen slug={policySlug} onBack={() => setPolicySlug(null)} />;
  if (funnelOpen && conversation) {
    const byId = new Map<number, ResourceCard>();
    for (const item of items) for (const group of item.answer?.cards ?? []) {
      if (group.name.startsWith("vehicles.") && group.name !== "vehicles.reviews")
        for (const vehicle of group.data.items ?? [group.data]) if (vehicle.id) byId.set(vehicle.id, vehicle);
    }
    return <AssistantLocaleProvider locale={locale}><BookingFunnel key={`${conversation.id}:${funnelSelection.vehicleId ?? "choose"}`} conversationId={conversation.id} vehicles={[...byId.values()]} revision={revision} initialPeriod={funnelPeriod} initialVehicleId={funnelSelection.vehicleId} initialPromoCode={funnelSelection.promoCode} onClose={() => setFunnelOpen(false)} onViewBooking={onViewBooking} /></AssistantLocaleProvider>;
  }

  return (
    <AssistantLocaleProvider locale={locale}><View style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityLabel={locale === "en" ? "Chuyển sang tiếng Việt" : "Switch to English"} disabled={busy || pending || loading || staff || closed} onPress={() => {
          const next = locale === "en" ? "vi" : "en";
          onLocaleChange(next);
          if (conversation) void send(next === "en" ? "Please reply in English." : "Vui lòng trả lời bằng tiếng Việt.", next);
        }} style={styles.iconButton}><NativeText style={styles.link}>{locale.toUpperCase()}</NativeText></Pressable>
        <View style={styles.headerIcon}>{staff ? <Headphones color={theme.accent} size={22} /> : <AssistantMascot size={43} mood={busy || pending ? "thinking" : error ? "oops" : "happy"} />}</View>
        <View style={styles.headerInfo}>
          <Text numberOfLines={1} style={styles.headerTitle}>Trợ lý MoveVN</Text>
          <Text numberOfLines={1} style={styles.headerSub}>{statusText[conversation?.status ?? "BotActive"]}</Text>
        </View>
        <Pressable accessibilityLabel="Lịch sử trò chuyện" disabled={busy || loading} onPress={() => void showHistory()} style={styles.iconButton}>
          <History color={theme.muted} size={18} />
        </Pressable>
        <Pressable accessibilityLabel="Cuộc trò chuyện mới" disabled={busy || loading} onPress={newConversation} style={styles.iconButton}>
          <Plus color={theme.muted} size={20} />
        </Pressable>
        <Pressable accessibilityLabel="Đóng trợ lý" onPress={onBack} style={styles.iconButton}>
          <X color={theme.muted} size={20} />
        </Pressable>
      </View>

      {isCustomer && !!onQuickBook && !historyOpen && (
        <Pressable
          accessibilityLabel="Đặt xe nhanh"
          disabled={busy || pending || loading || staff || closed}
          onPress={() => void openQuickBook()}
          style={[styles.bookingBanner, (busy || pending || loading || staff || closed) && styles.disabled]}
        >
          <CalendarCheck color="#fff" size={18} />
          <Text style={styles.bookingBannerText}>Đặt xe nhanh</Text>
        </Pressable>
      )}

      {!user ? (
        <View style={styles.center}>
          <Text style={styles.title}>Chào bạn, mình là trợ lý MoveVN</Text>
          <Text style={styles.muted}>Đăng nhập để trò chuyện nhé.</Text>
        </View>
      ) : historyOpen ? (
        <View style={styles.history}>
          <Pressable onPress={() => setHistoryOpen(false)}>
            <Text style={styles.link}>‹ Quay lại</Text>
          </Pressable>
          <Text style={styles.sectionTitle}>Lịch sử trò chuyện</Text>
          {error && <View style={styles.errorBox}><Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>{retryAction.current && <Pressable disabled={loading} onPress={() => { setError(null); retryAction.current?.(); }}><Text style={styles.retryText}>Thử lại</Text></Pressable>}</View>}
          {loading ? (
            <ActivityIndicator color={theme.accent} />
          ) : (
            <FlatList
              data={conversations}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable onPress={() => void choose(item)} style={styles.historyRow}>
                  <Text style={styles.historyName}>{item.ticketId ? `Yêu cầu #${item.ticketId}` : "Trò chuyện với MoveVN"}</Text>
                  <Text style={styles.muted}>
                    {assistantDate(item.createdAt, locale)} · {statusText[item.status]}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={<Text style={styles.muted}>Chưa có cuộc trò chuyện.</Text>}
            />
          )}
        </View>
      ) : (
        <>
          <FlatList
            ref={listRef}
            data={timeline}
            keyExtractor={(item) => item.role === "user" && item.requestId ? optimisticKeys.current.get(item.requestId) ?? `user:${item.requestId}` : item.requestId ? `${item.role}:${item.requestId}` : item.id}
            contentContainerStyle={styles.list}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            ListHeaderComponent={
              firstPage > 1 ? (
                <Pressable disabled={loading} onPress={() => void earlier()} style={styles.earlierButton}>
                  <Text style={styles.link}>Xem tin trước</Text>
                </Pressable>
              ) : undefined
            }
            ListEmptyComponent={
              loading ? (
                <View style={styles.center}>
                  <ActivityIndicator color={theme.accent} />
                </View>
              ) : (
                <View style={styles.welcome}>
                  <View style={styles.welcomeMascot}><AssistantMascot size={88} mood="wink" /></View>
                  <Text style={[styles.title, styles.welcomeTitle]}>Mình có thể giúp gì cho bạn?</Text>
                  <Text style={[styles.muted, styles.welcomeCopy]}>Cùng tìm chiếc xe phù hợp hoặc giải đáp về chuyến đi của bạn.</Text>
                  {prompts.map((text, index) => (
                    <Pressable key={text} disabled={busy || pending} onPress={() => void send(assistantText(text, locale))} style={styles.promptChip}>
                      <View style={styles.promptIcon}>{[<FileCheck2 key="documents" size={18} color={theme.accent} />, <Search key="search" size={18} color={theme.accent} />, <CalendarDays key="bookings" size={18} color={theme.accent} />][index]}</View>
                      <Text style={styles.promptText}>{text}</Text>
                    </Pressable>
                  ))}
                </View>
              )
            }
            renderItem={({ item }) => (
              <BubbleIn>
              <View style={[styles.bubbleRow, item.role === "user" && styles.bubbleRowRight]}>
                <View style={[styles.bubble, item.role === "user" ? styles.bubbleUser : styles.bubbleBot]}>
                  {item.role !== "user" && <View style={styles.botIdentity}>{item.role === "staff" ? <Headphones color={theme.accent} size={22} /> : <AssistantMascot size={28} />}<Text style={styles.botLabel}>{item.role === "staff" ? "Nhân viên MoveVN" : "MoveVN AI"}</Text></View>}
                  <NativeText style={[styles.message, item.role === "user" && styles.messageUser]}>
                    {item.status === "Stale"
                      ? assistantError("AI_SOURCE_STALE", item.answer?.replyLocale ?? item.replyLocale ?? locale)
                      : renderRichText(item.content, item.id, theme.accent)}
                  </NativeText>
                  {item.answer && (
                    <AssistantLocaleProvider locale={item.answer.replyLocale ?? locale}><AnswerDetails
                      answer={item.answer}
                      conversationId={conversation?.id}
                      onViewPolicy={setPolicySlug}
                      onHandoff={isCustomer ? () => { setStaffNote(lastQuestion ?? ""); setConfirmStaff(true); } : undefined}
                      onAsk={item.requestId ? vehicleId => void send(locale === "en" ? "Tell me more about this vehicle" : "Cho tôi biết thêm về xe này", locale, { vehicleId, source: "assistant_card", sourceMessageId: item.requestId }) : undefined}
                      onMore={() => void send(assistantText("Xem thêm xe", locale))}
                      onViewVehicle={onViewVehicle}
                      onViewBooking={onViewBooking}
                      onBookVehicle={isCustomer && onQuickBook ? bookVehicle : undefined}
                      onUsePromo={isCustomer && onQuickBook ? applyPromoCode : undefined}
                      onDraftChanged={handleDraftChanged}
                      onContinue={async content => { await send(content); }}
                      onBooked={onBookingConfirmed}
                      disabled={busy || loading || staff || closed || !answerActionsAllowed(item, latestDraftVersion < 0 ? undefined : latestDraftVersion, pending)}
                      actionsDisabled={item.id !== latestActionId}
                    /></AssistantLocaleProvider>
                  )}
                  {item.role === "assistant" && item.status === "Completed" && item.requestId && (
                    <View style={styles.voteRow}>
                      {[true, false].map((helpful) => (
                        <Pressable
                          key={String(helpful)}
                          accessibilityLabel={helpful ? "Câu trả lời hữu ích" : "Câu trả lời chưa hữu ích"}
                          onPress={() => void vote(item.requestId!, helpful)}
                          style={[styles.voteButton, votes[item.requestId!] === helpful && styles.voteActive]}
                        >
                          {helpful ? <ThumbsUp color={theme.accent} size={13} /> : <ThumbsDown color={theme.muted} size={13} />}
                        </Pressable>
                      ))}
                    </View>
                  )}
                  {item.role === "user" && item.status === "Failed" && <Text style={styles.failedHint}>Chưa nhận được câu trả lời</Text>}
                </View>
              </View>
              </BubbleIn>
            )}
            ListFooterComponent={
              pending || busy ? (
                <View style={styles.pendingRow}>
                  <AssistantThinking />
                  <Text style={styles.pendingText}>{busy ? "Đang gửi tin nhắn…" : uncertain ?? progress}</Text>
                </View>
              ) : undefined
            }
          />

          {staff && (
            <Text style={styles.staffBanner}>
              {conversation?.status === "WaitingForStaff"
                ? "Yêu cầu đã được gửi. Bạn có thể nhắn thêm trong lúc chờ nhân viên."
                : "Nhân viên đã tiếp nhận. Bạn tiếp tục trao đổi tại đây nhé."}
            </Text>
          )}

          {error && (
            <View style={styles.errorBox}>
              <View style={styles.errorIdentity}><AssistantMascot size={34} mood="oops" /><Text style={styles.errorText}>{error}</Text></View>
              {retryAction.current && <Pressable
                disabled={busy}
                onPress={() => {
                  setError(null); retryAction.current?.();
                }}
                style={styles.retryRow}
              >
                <RotateCcw color={theme.danger} size={12} />
                <Text style={styles.retryText}>Thử lại</Text>
              </Pressable>}
            </View>
          )}

          {confirmStaff ? (
            <View style={styles.staffForm}>
              <Text style={styles.title}>Chuyển sang nhân viên?</Text>
              <Text style={styles.muted}>Nhân viên sẽ được xem nội dung cuộc trò chuyện để hỗ trợ bạn.</Text>
              <TextInput
                placeholder="Bạn cần hỗ trợ vấn đề gì?"
                value={staffNote}
                onChangeText={setStaffNote}
                maxLength={4000}
                multiline
                style={styles.input}
              />
              <View style={styles.staffActions}>
                <Pressable disabled={busy} onPress={() => setConfirmStaff(false)}>
                  <Text style={styles.muted}>Quay lại</Text>
                </Pressable>
                <Pressable disabled={busy || !staffNote.trim()} onPress={() => void transfer()} style={styles.primaryButton}>
                  <Text style={styles.primaryText}>Đồng ý chuyển</Text>
                </Pressable>
              </View>
            </View>
          ) : closed ? (
            <Pressable onPress={newConversation} style={styles.primaryButton}>
              <Text style={styles.primaryText}>Bắt đầu trò chuyện mới</Text>
            </Pressable>
          ) : (
            <View style={styles.composer}>
              {!staff && selectedVehicle && <View style={{ flexDirection: "row", alignItems: "center", padding: 10, marginBottom: 8, borderRadius: 10, backgroundColor: theme.background }}>
                <View style={{ flex: 1 }}><Text style={styles.muted}>{locale === "en" ? "Discussing" : "Đang trao đổi về xe"}</Text><Text style={styles.title} numberOfLines={1}>{selectedVehicle.name}</Text></View>
                <Pressable accessibilityRole="button" accessibilityLabel={locale === "en" ? "Clear selected vehicle" : "Bỏ chọn xe"} disabled={busy || pending || loading} onPress={() => void send(locale === "en" ? "Clear selected vehicle" : "Bỏ chọn xe")} style={{ padding: 8 }}><X color={theme.text} size={16} /></Pressable>
              </View>}
              {!staff && <QuickReplies content={lastAnswer?.content ?? ""} lastAnswer={lastAnswer?.answer?.quickReplies} onPick={(text) => void send(text)} disabled={busy || pending} />}
              <View style={styles.inputRow}>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  maxLength={2000}
                  multiline
                  placeholder={staff ? "Nhắn cho nhân viên…" : "Hỏi MoveVN…"}
                  placeholderTextColor={theme.placeholder}
                  style={[styles.input, styles.composerInput]}
                />
                <Pressable
                  accessibilityLabel="Gửi tin nhắn"
                  disabled={busy || !draft.trim()}
                  onPress={() => void send()}
                  style={[styles.sendButton, (!draft.trim() || busy) && styles.sendDisabled]}
                >
                  {busy ? <ActivityIndicator color={theme.accent} size="small" /> : <Send color={!draft.trim() ? theme.onMuted : theme.onBrand} size={18} />}
                </Pressable>
              </View>
              <View style={styles.composerFooter}>
                <Text style={styles.muted}>MoveVN</Text>
                {/* Backend Handoff chỉ cho Customer — giống web ẩn với Owner/Staff */}
                {isCustomer && !staff && (
                  <Pressable
                    disabled={busy}
                    onPress={() => {
                      setStaffNote(lastQuestion ?? "");
                      setConfirmStaff(true);
                    }}
                  >
                    <Text style={styles.link}>Gặp nhân viên</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </>
      )}
    </View></AssistantLocaleProvider>
  );
}

function QuickReplies({ disabled, onPick, lastAnswer, content }: { disabled: boolean; onPick: (text: string) => void; lastAnswer?: string[]; content: string }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const chips = getAssistantReplies(content, lastAnswer, useAssistantLocale());
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {chips.map((text) => (
        <Pressable key={text} disabled={disabled} onPress={() => onPick(text)} style={styles.chip}>
          <NativeText style={styles.chipText}>{text}</NativeText>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function AnswerDetails({
  answer,
  conversationId,
  onViewVehicle,
  onViewPolicy,
  onHandoff,
  onMore,
  onAsk,
  onViewBooking,
  onBookVehicle,
  onUsePromo,
  onDraftChanged,
  onContinue,
  onBooked,
  disabled,
  actionsDisabled,
}: {
  answer: AssistantAnswer;
  conversationId?: string;
  onViewPolicy: (slug: string) => void;
  onHandoff?: () => void;
  onMore: () => void;
  onAsk?: (vehicleId: number) => void;
  onViewVehicle?: (vehicleId: number) => void;
  onViewBooking?: (bookingId: number) => void;
  onBookVehicle?: (vehicleId: number, startAt?: string | null, endAt?: string | null) => void;
  onUsePromo?: (code: string) => void;
  onDraftChanged?: () => void;
  onContinue?: (content: string) => Promise<void>;
  onBooked?: (bookingId: number) => void;
  disabled?: boolean;
  actionsDisabled?: boolean;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const locale = useAssistantLocale();
  const money = (value: number) => assistantMoney(value, locale);
  return (
    <View style={styles.cards}>
      {answer.actions.map((action, index) => {
        const id = Number(action.resourceId);
        const run = action.type === "OpenVehicle" && onViewVehicle ? () => onViewVehicle(id) : action.type === "OpenBooking" && onViewBooking ? () => onViewBooking(id) : action.type === "RequestHandoff" ? onHandoff : undefined;
        return run ? <Pressable key={`${action.type}:${index}`} disabled={disabled} onPress={run}><Text style={styles.link}>{action.type === "OpenVehicle" ? "Xem xe" : action.type === "OpenBooking" ? "Xem booking" : "Gặp nhân viên"}</Text></Pressable> : null;
      })}
      {answer.blocks && answer.blocks.length > 0 && conversationId ? (
        <AgentBlocks
          blocks={answer.blocks}
          conversationId={conversationId}
          onChanged={() => onDraftChanged?.()}
          onContinue={onContinue}
          onBooked={onBooked}
          onViewBooking={onViewBooking}
          disabled={disabled || actionsDisabled}
        />
      ) : null}
      {answer.cards.map((group, index) => group.data.lookupStatus === "unavailable" ? (
        <View key={`${group.name}-${index}`} style={styles.cardGroup}>
          <Text style={styles.warn}>Tra cứu đang gián đoạn. Bạn thử lại nhé.</Text>
        </View>
      ) : (
        <View key={`${group.name}-${index}`} style={styles.cardGroup}>
          {group.name.startsWith("vehicles.") && group.data.availabilityChecked === false && (
            <Text style={styles.muted}>Giá cơ bản; cần ngày nhận và trả để kiểm tra lịch trống.</Text>
          )}
          {group.data.availabilityChecked && group.data.startDate && group.data.endDate && <Text style={styles.muted}>Lịch thuê: {assistantDate(group.data.startDate, locale)} – {assistantDate(group.data.endDate, locale)}</Text>}
          {group.name === "vehicles.reviews" && group.data.averageRating != null && <Text style={styles.promo}>★ {group.data.averageRating}/5 · {group.data.totalCount ?? group.data.items?.length ?? 0} đánh giá</Text>}
          {group.name === "vehicles.reviews" && !group.data.items?.length && <Text style={styles.muted}>Xe này chưa có đánh giá công khai.</Text>}
          {group.name === "promotions.list" && !group.data.items?.length && <Text style={styles.muted}>Hiện chưa có mã giảm giá nào.</Text>}
          {(group.data.items ?? [group.data])
            .filter((card) => card.id)
            .map((card: ResourceCard, cardIndex) => {
              const title = card.bookingCode || card.vehicleName || `${card.brandName ?? ""} ${card.modelName ?? ""}`.trim() || `#${card.id}`;
              const meta = [card.seatCount ? `${card.seatCount} ${locale === "en" ? "seats" : "chỗ"}` : null, card.transmission ? assistantVehicleLabel(card.transmission, locale) : null, card.fuelType ? assistantVehicleLabel(card.fuelType, locale) : null, card.areaName]
                .filter(Boolean)
                .join(" · ");
              const isVehicle = group.name.startsWith("vehicles.") && group.name !== "vehicles.reviews";
              const isBooking = group.name.startsWith("bookings.");
              // Chưa cắm điều hướng thì card chỉ đọc — không hiện link để tránh bấm chết.
              const canOpen = (isVehicle && onViewVehicle) || (isBooking && onViewBooking);
              const body = (
                <>
                  {(card.featuredImage || card.vehicleImage) && <Image source={card.featuredImage || card.vehicleImage} style={{ width: "100%", height: 116, borderRadius: 12 }} contentFit="cover" />}
                  {group.name !== "vehicles.reviews" && <NativeText style={styles.cardTitle}>{title}</NativeText>}
                  {card.status && <NativeText style={styles.muted}>{card.status}</NativeText>}
                  {card.quote && <Text style={styles.muted}>Dự kiến hoàn: {money(card.quote.refundAmount)} · {card.quote.policyMessage}</Text>}
                  {card.rating != null && <Text style={styles.promo}>{"★".repeat(Math.max(0, Math.min(5, Math.round(card.rating))))} · {card.rating}/5</Text>}
                  {group.name === "vehicles.detail" && !!card.features?.length && <NativeText style={styles.muted}>{card.features.join(" · ")}</NativeText>}
                  {card.description && <NativeText style={styles.muted}>{card.description}</NativeText>}
                  {card.code && card.discountValue != null && <Text style={styles.promo}>{["Percent", "Percentage"].includes(card.discountType ?? "") ? `${locale === "en" ? "Discount" : "Giảm"} ${card.discountValue}%${card.maxDiscountAmount ? ` (${locale === "en" ? "up to" : "tối đa"} ${money(card.maxDiscountAmount)})` : ""}` : `${locale === "en" ? "Discount" : "Giảm"} ${money(card.discountValue)}`}</Text>}
                  {card.minOrderAmount != null && <Text style={styles.muted}>Đơn tối thiểu: {money(card.minOrderAmount)}</Text>}
                  {card.code && card.endAt && <Text style={styles.muted}>HSD: {assistantDate(card.endAt, locale)}</Text>}
                  {meta ? <Text style={styles.muted}>{meta}</Text> : null}
                  {card.pricePerDay != null && <Text style={styles.price}>{money(card.pricePerDay)}/ngày</Text>}
                  {card.totalDynamicPrice != null && (
                    <Text style={styles.price}>
                      {money(card.totalDynamicPrice)} / {card.rentalDays} ngày
                    </Text>
                  )}
                  {card.totalAmount != null && <Text style={styles.price}>{money(card.totalAmount)}</Text>}
                  {card.code ? (
                    <Text style={styles.promo}>
                      {card.code} — {card.name ?? ""}
                    </Text>
                  ) : null}
                  {card.comment ? <NativeText style={styles.muted}>{card.comment}</NativeText> : null}
                  {canOpen ? <Pressable accessibilityRole="link" onPress={() => {
                    if (isVehicle) onViewVehicle?.(card.id);
                    else if (isBooking) onViewBooking?.(card.id);
                  }}><Text style={styles.link}>{isBooking ? "Xem booking" : "Xem chi tiết"}</Text></Pressable> : null}
                  {isVehicle && onAsk ? <Pressable accessibilityRole="button" disabled={disabled} onPress={() => onAsk(card.id)}><Text style={styles.link}>{locale === "en" ? "Ask about this vehicle" : "Hỏi về xe này"}</Text></Pressable> : null}
                  {isVehicle && onBookVehicle ? (
                    <Pressable
                      disabled={disabled}
                      onPress={() => onBookVehicle(card.id, bookingPeriodFromCard(group.data).startAt ?? answer.rentalPeriod?.startAt, bookingPeriodFromCard(group.data).endAt ?? answer.rentalPeriod?.endAt)}
                      style={[styles.bookButton, disabled && styles.disabled]}
                    >
                      <CalendarCheck color={theme.onBrand} size={17} />
                      <Text style={styles.bookButtonText}>
                        Đặt xe này{group.data.availabilityChecked && group.data.startDate && group.data.endDate ? " · giữ ngày đã chọn" : ""}
                      </Text>
                    </Pressable>
                  ) : null}
                  {group.name === "promotions.list" && card.code && onUsePromo ? (
                    <Pressable
                      disabled={disabled}
                      onPress={() => onUsePromo(card.code!)}
                      style={[styles.bookButton, disabled && styles.disabled]}
                    >
                      <Text style={styles.bookButtonText}>Dùng mã này</Text>
                    </Pressable>
                  ) : null}
                </>
              );
              return (
                <View key={`${group.name}-${index}-${card.id}-${cardIndex}`} style={styles.card}>
                  {body}
                </View>
              );
            })}
          {group.name === "vehicles.reviews" && group.data.id && onViewVehicle && <Pressable onPress={() => onViewVehicle(group.data.id)}><Text style={styles.link}>Xem xe</Text></Pressable>}
          {group.data.hasMore && <Pressable disabled={disabled} onPress={onMore}><Text style={styles.link}>Xem thêm xe</Text></Pressable>}
        </View>
      ))}
      {answer.sources.length > 0 && (
        <View style={styles.sources}>
          {answer.sources.filter((source, index, all) => all.findIndex(item => item.id === source.id) === index).map((source) => (
            <Pressable key={source.id} accessibilityRole="link" onPress={() => onViewPolicy(source.slug)} style={styles.sourceChip}>
              <NativeText style={styles.sourceText}>{source.title}</NativeText>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    header: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.divider, backgroundColor: theme.brandSoft },
    headerIcon: { width: 40, height: 42, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    headerInfo: { flex: 1, minWidth: 0, flexShrink: 1 },
    headerTitle: { color: theme.text, fontSize: 15, fontWeight: "800" },
    headerSub: { color: theme.muted, fontSize: 12, fontWeight: "600", marginTop: 3 },
    iconButton: { width: 34, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 20 },
    title: { color: theme.text, fontSize: 18, fontWeight: "800", lineHeight: 26 },
    muted: { color: theme.muted, fontSize: 13, lineHeight: 20 },
    link: { color: theme.accent, fontSize: 13, fontWeight: "700" },
    welcome: { paddingHorizontal: 4, paddingVertical: 16, gap: 12 },
    welcomeMascot: { alignSelf: "center", alignItems: "center", justifyContent: "center", width: 108, height: 108, borderRadius: 54, borderWidth: 1, borderColor: theme.brandBorder, backgroundColor: theme.brandSoft, marginBottom: 8 },
    welcomeTitle: { textAlign: "center", fontSize: 22, lineHeight: 30 },
    welcomeCopy: { textAlign: "center", marginBottom: 10 },
    promptChip: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, borderWidth: 1, borderColor: theme.divider, borderRadius: 14, padding: 10, backgroundColor: theme.surface },
    promptIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center" },
    promptText: { flex: 1, color: theme.text, fontSize: 14, lineHeight: 21 },
    list: { padding: 16, gap: 14, paddingBottom: 20 },
    earlierButton: { alignSelf: "center", minHeight: 44, justifyContent: "center", paddingVertical: 8, paddingHorizontal: 12 },
    bubbleRow: { flexDirection: "row", justifyContent: "flex-start" },
    bubbleRowRight: { justifyContent: "flex-end" },
    bubble: { maxWidth: "88%", borderRadius: 18, padding: 13 },
    bubbleUser: { backgroundColor: theme.bubble, borderBottomRightRadius: 5 },
    bubbleBot: { width: "100%", maxWidth: "100%", backgroundColor: theme.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.divider, borderBottomLeftRadius: 5 },
    botIdentity: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 7 },
    botLabel: { color: theme.accent, fontSize: 12, fontWeight: "800" },
    message: { color: theme.text, fontSize: 14, lineHeight: 23 },
    messageUser: { color: theme.onBrand },
    failedHint: { color: theme.onBrand, opacity: .85, fontSize: 12, marginTop: 6 },
    voteRow: { flexDirection: "row", gap: 8, marginTop: 10 },
    voteButton: { width: 34, height: 34, borderRadius: 11, backgroundColor: theme.input, alignItems: "center", justifyContent: "center" },
    voteActive: { backgroundColor: theme.brandSoft, borderWidth: 1, borderColor: theme.brandBorder },
    pendingRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, padding: 12, borderWidth: 1, borderColor: theme.brandBorder, borderRadius: 16, borderBottomLeftRadius: 5, backgroundColor: theme.brandSoft },
    pendingText: { flex: 1, color: theme.accent, fontSize: 13, lineHeight: 20 },
    staffBanner: { marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 14, backgroundColor: theme.infoSoft, color: theme.info, fontSize: 13, lineHeight: 20 },
    errorBox: { marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 14, backgroundColor: theme.dangerSoft, borderWidth: 1, borderColor: theme.dangerBorder },
    errorIdentity: { flexDirection: "row", alignItems: "center", gap: 10 },
    errorText: { flex: 1, color: theme.danger, fontSize: 13, lineHeight: 20 },
    retryRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8, minHeight: 36 },
    retryText: { color: theme.danger, fontSize: 13, fontWeight: "800" },
    staffForm: { padding: 16, gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider },
    staffActions: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 14 },
    primaryButton: { margin: 14, minHeight: 48, borderRadius: 14, backgroundColor: theme.brand, padding: 14, alignItems: "center", justifyContent: "center" },
    primaryText: { color: theme.onBrand, fontSize: 14, fontWeight: "800" },
    composer: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.divider, padding: 12, backgroundColor: theme.surface },
    chips: { gap: 8, paddingBottom: 10 },
    chip: { maxWidth: 300, minHeight: 36, justifyContent: "center", borderWidth: 1, borderColor: theme.brandBorder, backgroundColor: theme.brandSoft, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
    chipText: { color: theme.accent, fontSize: 13, lineHeight: 19, fontWeight: "600" },
    inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, borderWidth: 1, borderColor: theme.brandBorder, backgroundColor: theme.input, borderRadius: 16, padding: 7 },
    input: { flex: 1, minHeight: 44, maxHeight: 120, borderWidth: StyleSheet.hairlineWidth, borderColor: theme.border, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 11, color: theme.text, backgroundColor: theme.input, fontSize: 16, lineHeight: 22 },
    composerInput: { borderWidth: 0, backgroundColor: "transparent" },
    sendButton: { width: 44, height: 44, borderRadius: 13, backgroundColor: theme.brand, alignItems: "center", justifyContent: "center" },
    sendDisabled: { backgroundColor: theme.brandSoft, opacity: .65 },
    disabled: { opacity: .4 },
    bookingBanner: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginHorizontal: 16, marginTop: 10, borderRadius: 13, backgroundColor: theme.brand, paddingVertical: 12, minHeight: 46 },
    bookingBannerText: { color: theme.onBrand, fontSize: 14, fontWeight: "800" },
    bookButton: { flexDirection: "row", justifyContent: "center", gap: 7, marginTop: 8, borderRadius: 12, backgroundColor: theme.brand, borderWidth: 1, borderColor: theme.brand, minHeight: 44, paddingVertical: 11, paddingHorizontal: 12, alignItems: "center" },
    bookButtonText: { flexShrink: 1, color: theme.onBrand, fontSize: 14, lineHeight: 20, fontWeight: "800", textAlign: "center" },
    composerFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 9 },
    history: { flex: 1, padding: 16, gap: 12 },
    sectionTitle: { color: theme.text, fontSize: 16, fontWeight: "800" },
    historyRow: { paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.divider, gap: 5 },
    historyName: { color: theme.text, fontSize: 14, fontWeight: "700" },
    cards: { marginTop: 12, gap: 10 },
    cardGroup: { gap: 10 },
    warn: { color: theme.danger, fontSize: 13, lineHeight: 20 },
    card: { borderWidth: 1, borderColor: theme.divider, borderRadius: 16, padding: 12, backgroundColor: theme.surface, gap: 7 },
    cardTitle: { color: theme.text, fontSize: 15, lineHeight: 22, fontWeight: "800" },
    price: { color: theme.accent, fontSize: 14, fontWeight: "800" },
    promo: { color: theme.accent, fontSize: 13, fontWeight: "800" },
    sources: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
    sourceChip: { borderWidth: 1, borderColor: theme.brandBorder, backgroundColor: theme.brandSoft, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
    sourceText: { color: theme.accent, fontSize: 12, lineHeight: 18 },
  });
