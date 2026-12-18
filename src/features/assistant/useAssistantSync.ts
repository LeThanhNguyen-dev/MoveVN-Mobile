import { useCallback, useEffect, useLayoutEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { subscribeAssistant } from "./assistantConnection";
import { getMessage, listConversations, type Conversation, type MessageResult } from "./assistantService";
import { isPendingMessage, pendingNotice } from "./assistantProtocol";
import { createAssistantSync } from "./assistantSync";
import { assistantText, type AssistantLocale } from "./assistantLanguage";

type RefreshFailure = (error: unknown) => void;
type Options = {
  conversation: Conversation | null;
  locale: AssistantLocale;
  pending: Map<string, MessageResult>;
  refresh: (id: string, signal: AbortSignal) => Promise<void>;
  onTerminal: (result: MessageResult) => void;
  onPending: (pending: boolean) => void;
  onUncertain: (notice: string | null) => void;
  onProgress: (label: string) => void;
  onRevision: () => void;
  setConversation: Dispatch<SetStateAction<Conversation | null>>;
};

const progressLabels: Record<string, string> = {
  "vehicles.search": "Đang tìm xe…", "vehicles.availability": "Đang kiểm tra ngày trống…",
  "pricing.quote": "Đang tính giá chuyến đi…", "booking.draft.prepare": "Đang chuẩn bị xác nhận…",
};

export function useAssistantSync(options: Options) {
  const id = options.conversation?.id;
  const latest = useRef(options);
  const active = useRef<{ id: string; sync: ReturnType<typeof createAssistantSync>; requestRefresh: (onFailure?: RefreshFailure) => void } | null>(null);
  useLayoutEffect(() => { latest.current = options; });

  useEffect(() => {
    if (!id) return;
    let connected = false;
    let projecting = false;
    let serverOffset = 0;
    let refreshFailure: RefreshFailure | undefined;
    const current = () => active.current?.sync === sync && latest.current.conversation?.id === id;
    const sync = createAssistantSync({
      nextDelay() {
        const { conversation, pending } = latest.current;
        if (conversation?.id !== id) return null;
        if (conversation.status === "WaitingForStaff" || conversation.status === "StaffActive") return 3000;
        if (!pending.size) {
          projecting = false;
          return null;
        }
        return projecting ? 600 : connected ? 2000 : 1200;
      },
      async poll(signal) {
        const { pending } = latest.current;
        let terminal = false;
        for (const [requestId, previous] of pending) {
          const result = await getMessage(id, requestId, signal);
          if (!current() || signal.aborted) return;
          // A history read may already have resolved this turn while GET was in flight.
          if (!pending.has(requestId)) continue;
          if (result.serverNow && Number.isFinite(Date.parse(result.serverNow))) serverOffset = Date.parse(result.serverNow) - Date.now();
          const merged = { ...previous, ...result, deadlineAt: result.deadlineAt ?? previous.deadlineAt };
          if (isPendingMessage(merged)) pending.set(requestId, merged);
          else {
            pending.delete(requestId);
            latest.current.onTerminal(merged);
            terminal = true;
          }
        }
        latest.current.onUncertain([...pending.values()].map(message => pendingNotice(message, Date.now() + serverOffset, latest.current.locale)).find(Boolean) ?? null);
        latest.current.onPending(pending.size > 0);
        const ticket = !!latest.current.conversation?.ticketId;
        if (terminal || ticket) sync.requestRefresh(ticket);
      },
      onPollError() {
        if (current()) latest.current.onUncertain(assistantText("Kết nối đang gián đoạn. Tin nhắn vẫn được giữ; MoveVN sẽ kiểm tra lại trạng thái.", latest.current.locale));
      },
      async refresh(signal, notifyDraft) {
        if (!current()) return;
        const onFailure = refreshFailure;
        refreshFailure = undefined;
        if (notifyDraft) latest.current.onRevision();
        try { await latest.current.refresh(id, signal); }
        catch (error) {
          if (current() && !signal.aborted) onFailure?.(error);
          throw error;
        }
      },
      async refreshList(signal) {
        if (!current()) return;
        const observed = latest.current.conversation;
        const page = await listConversations(signal);
        const row = page.items.find(item => item.id === id);
        if (row && current() && !signal.aborted) latest.current.setConversation(previous =>
          previous?.id === id && previous.status === observed?.status && previous.ticketId === observed?.ticketId
            && (previous.status !== row.status || previous.ticketId !== row.ticketId) ? row : previous);
      },
    });
    active.current = { id, sync, requestRefresh(onFailure) {
      refreshFailure = onFailure ?? refreshFailure;
      sync.requestRefresh();
    } };
    const stop = subscribeAssistant(event => {
      if (!current() || event.conversationId !== id) return;
      latest.current.onProgress(assistantText(progressLabels[event.status] ?? "MoveVN đang xử lý…", latest.current.locale));
      if (event.status === "Projecting") {
        projecting = true;
        sync.wake(true);
      } else if (["Completed", "Failed", "Cancelled", "DraftUpdated", "Finishing"].includes(event.status)) {
        if (["Completed", "Failed", "Cancelled"].includes(event.status)) projecting = false;
        sync.requestRefresh(true, true);
      }
    }, online => {
      if (!current()) return;
      connected = online;
      if (online) sync.requestRefresh(false, true);
      else sync.wake(true);
    });
    return () => {
      active.current = null;
      sync.dispose();
      stop();
    };
  }, [id]);

  useEffect(() => { active.current?.sync.wake(); }, [id, options.pending.size, options.conversation?.status]);

  return useCallback((conversationId: string, onFailure?: RefreshFailure) => {
    if (active.current?.id !== conversationId) return false;
    active.current.requestRefresh(onFailure);
    return true;
  }, []);
}
