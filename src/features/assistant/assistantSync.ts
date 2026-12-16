type SyncOperations = {
  poll: (signal: AbortSignal) => Promise<void>;
  nextDelay: () => number | null;
  refresh: (signal: AbortSignal, notifyDraft: boolean) => Promise<void>;
  refreshList: (signal: AbortSignal) => Promise<void>;
  onPollError: () => void;
};

/** Serialize each read independently and coalesce events for one conversation. */
export function createAssistantSync(operations: SyncOperations) {
  const controller = new AbortController();
  const { signal } = controller;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  let listTimer: ReturnType<typeof setTimeout> | undefined;
  let polling = false;
  let refreshing = false;
  let listing = false;
  let dirty = false;
  let needsList = false;
  let needsRevision = false;

  function wake(reschedule = false) {
    if (signal.aborted || polling) return;
    const delay = operations.nextDelay();
    if (delay === null) {
      clearTimeout(pollTimer);
      pollTimer = undefined;
      return;
    }
    if (pollTimer !== undefined && !reschedule) return;
    const first = pollTimer === undefined;
    clearTimeout(pollTimer);
    pollTimer = setTimeout(poll, first ? 0 : delay);
  }

  async function poll() {
    pollTimer = undefined;
    if (signal.aborted || operations.nextDelay() === null) return;
    polling = true;
    try { await operations.poll(signal); }
    catch { if (!signal.aborted) operations.onPollError(); }
    finally {
      polling = false;
      const delay = operations.nextDelay();
      if (!signal.aborted && delay !== null) pollTimer = setTimeout(poll, delay);
    }
  }

  function requestRefresh(includeList = false, notifyDraft = false) {
    if (signal.aborted) return;
    dirty = true;
    needsList ||= includeList;
    needsRevision ||= notifyDraft;
    if (!refreshing && refreshTimer === undefined) refreshTimer = setTimeout(flush, 0);
    if (needsList && !listing && listTimer === undefined) listTimer = setTimeout(flushList, 0);
  }

  async function flush() {
    refreshTimer = undefined;
    if (signal.aborted) return;
    const notifyDraft = needsRevision;
    dirty = needsRevision = false;
    refreshing = true;
    try { await operations.refresh(signal, notifyDraft); }
    catch { /* Polling continues independently after a failed snapshot. */ }
    finally {
      refreshing = false;
      if (dirty && !signal.aborted) requestRefresh();
    }
  }

  async function flushList() {
    listTimer = undefined;
    if (signal.aborted) return;
    needsList = false;
    listing = true;
    try { await operations.refreshList(signal); }
    catch { /* A failed conversation list cannot hold message synchronization. */ }
    finally {
      listing = false;
      if (needsList && !signal.aborted) listTimer = setTimeout(flushList, 0);
    }
  }

  return {
    wake,
    requestRefresh,
    dispose() {
      controller.abort();
      clearTimeout(pollTimer);
      clearTimeout(refreshTimer);
      clearTimeout(listTimer);
    },
  };
}
