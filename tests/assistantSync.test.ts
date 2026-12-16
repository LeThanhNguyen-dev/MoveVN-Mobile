import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAssistantSync } from "@/features/assistant/assistantSync";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(accept => { resolve = accept; });
  return { promise, resolve };
}
const syncs: ReturnType<typeof createAssistantSync>[] = [];
function create(operations: Parameters<typeof createAssistantSync>[0]) {
  const sync = createAssistantSync(operations);
  syncs.push(sync);
  return sync;
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => { for (const sync of syncs.splice(0)) sync.dispose(); vi.useRealTimers(); });

it("coalesces duplicate events and reads once more when completion arrives during history loading", async () => {
  const pending = deferred();
  const refresh = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue(undefined);
  const refreshList = vi.fn().mockResolvedValue(undefined);
  const sync = create({ nextDelay: () => null, poll: vi.fn(), onPollError: vi.fn(), refresh, refreshList });
  sync.requestRefresh(true); sync.requestRefresh(true, true); sync.requestRefresh(true);
  await vi.advanceTimersByTimeAsync(0);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(refresh.mock.calls[0]![1]).toBe(true);
  expect(refreshList).toHaveBeenCalledTimes(1);
  sync.requestRefresh(); sync.requestRefresh(false, true);
  await vi.advanceTimersByTimeAsync(0);
  expect(refresh).toHaveBeenCalledTimes(1);
  pending.resolve();
  await pending.promise;
  await vi.advanceTimersByTimeAsync(0);
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(refresh.mock.calls[1]![1]).toBe(true);
});

it("continues reading answers while the conversation list is blocked without overlapping list reads", async () => {
  const blocked = deferred();
  const refresh = vi.fn().mockResolvedValue(undefined);
  const refreshList = vi.fn().mockReturnValueOnce(blocked.promise).mockResolvedValue(undefined);
  const sync = create({ nextDelay: () => null, poll: vi.fn(), onPollError: vi.fn(), refresh, refreshList });
  sync.requestRefresh(true);
  await vi.advanceTimersByTimeAsync(0);
  sync.requestRefresh(true, true);
  await vi.advanceTimersByTimeAsync(0);
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(refreshList).toHaveBeenCalledTimes(1);
  blocked.resolve();
  await blocked.promise;
  await vi.advanceTimersByTimeAsync(0);
  expect(refreshList).toHaveBeenCalledTimes(2);
});

it("keeps one poll in flight through reconnects and aborts reads when disposed", async () => {
  const blocked = deferred();
  const poll = vi.fn().mockReturnValueOnce(blocked.promise).mockResolvedValue(undefined);
  const sync = create({ nextDelay: () => 1200, poll, onPollError: vi.fn(), refresh: vi.fn(), refreshList: vi.fn() });
  sync.wake(); sync.wake();
  await vi.advanceTimersByTimeAsync(0);
  sync.wake(true); sync.wake();
  await vi.advanceTimersByTimeAsync(5000);
  expect(poll).toHaveBeenCalledTimes(1);
  blocked.resolve(); await blocked.promise;
  await vi.advanceTimersByTimeAsync(1200);
  expect(poll).toHaveBeenCalledTimes(2);
  const signal = poll.mock.calls[1]![0] as AbortSignal;
  sync.dispose();
  expect(signal.aborted).toBe(true);
  await vi.advanceTimersByTimeAsync(10000);
  expect(poll).toHaveBeenCalledTimes(2);
});

it("stops polling when no accepted requests remain and recovers from a failed poll", async () => {
  let delay: number | null = 1200;
  const poll = vi.fn().mockRejectedValueOnce(new Error("offline")).mockImplementation(async () => { delay = null; });
  const onPollError = vi.fn();
  const sync = create({ nextDelay: () => delay, poll, onPollError, refresh: vi.fn(), refreshList: vi.fn() });
  sync.wake();
  await vi.advanceTimersByTimeAsync(0);
  expect(onPollError).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1200);
  await vi.advanceTimersByTimeAsync(10000);
  expect(poll).toHaveBeenCalledTimes(2);
});
