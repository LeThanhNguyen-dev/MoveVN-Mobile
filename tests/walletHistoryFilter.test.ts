import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

const mocks = vi.hoisted(() => ({
  getMyTransactions: vi.fn(),
  getMyWallet: vi.fn(),
  getMyWithdrawals: vi.fn(),
  getBankAccountDetails: vi.fn(),
}));

vi.mock("@/features/wallets/services/walletService", () => mocks);
vi.mock("@/features/payments/services/paymentService", () => ({
  cancelPaymentLink: vi.fn(),
  checkPaymentStatus: vi.fn(),
  createTopUpPaymentLink: vi.fn(),
}));
vi.mock("@/components/appDialog/dialogStore", () => ({ showAppAlert: vi.fn() }));
vi.mock("@/features/notifications/toastStore", () => ({ showToast: vi.fn() }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: () => "Lỗi" }));
vi.mock("react-native", () => ({
  AppState: { currentState: "active", addEventListener: vi.fn(() => ({ remove: vi.fn() })) },
}));

import { useWallet, TX_PAGE_SIZE } from "@/features/wallets/hooks/useWallet";
import type { WalletTransactionListRequest, WalletTransactionListResponse } from "@/features/wallets/types";

let state: ReturnType<typeof useWallet>;
let tree: ReactTestRenderer | undefined;

function Harness() {
  state = useWallet();
  return null;
}

const wallet = { id: 1, userId: 1, balance: 0, totalEarned: 0, totalSpent: 0, updatedAt: "2026-11-01T00:00:00Z" };
function tx(id: number): WalletTransactionListResponse["items"][number] {
  return { id, walletId: 1, type: "TopUp", amount: 100, balanceAfter: 100, createdAt: "2026-11-01T00:00:00Z" };
}

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.getMyWallet.mockResolvedValue(wallet);
  mocks.getMyWithdrawals.mockResolvedValue({ items: [], totalCount: 0, page: 1, pageSize: 10 });
  mocks.getBankAccountDetails.mockResolvedValue({});
  mocks.getMyTransactions.mockImplementation(async (params: WalletTransactionListRequest) => ({
    items: params.page === 1 ? [tx(1)] : [tx(2)],
    totalCount: params.direction === "debit" ? 0 : 20,
    page: params.page ?? 1,
    pageSize: params.pageSize ?? TX_PAGE_SIZE,
  }));
  await act(async () => { tree = create(React.createElement(Harness)); });
});

afterEach(async () => {
  if (tree) await act(async () => tree!.unmount());
  tree = undefined;
});

it("sends the active direction on filter changes and load more", async () => {
  expect(mocks.getMyTransactions).toHaveBeenLastCalledWith({
    page: 1, pageSize: TX_PAGE_SIZE, type: undefined, direction: undefined,
  });

  await act(async () => { await state.setTxDirectionFilter("debit"); });
  expect(state.txDirection).toBe("debit");
  expect(state.txTotal).toBe(0);
  expect(mocks.getMyTransactions).toHaveBeenLastCalledWith({
    page: 1, pageSize: TX_PAGE_SIZE, type: undefined, direction: "debit",
  });

  await act(async () => { await state.setTxDirectionFilter("credit"); });
  await act(async () => { await state.setTxTypeFilter("TopUp"); });
  expect(mocks.getMyTransactions).toHaveBeenLastCalledWith({
    page: 1, pageSize: TX_PAGE_SIZE, type: "TopUp", direction: "credit",
  });

  await act(async () => { await state.loadMoreTx(); });
  expect(mocks.getMyTransactions).toHaveBeenLastCalledWith({
    page: 2, pageSize: TX_PAGE_SIZE, type: "TopUp", direction: "credit",
  });
  expect(state.transactions.map((item) => item.id)).toEqual([1, 2]);
});

it("keeps both filters when reloading after payment", async () => {
  await act(async () => { await state.setTxDirectionFilter("credit"); });
  await act(async () => { await state.setTxTypeFilter("TopUp"); });
  await act(async () => { await state.reload(); });
  expect(mocks.getMyTransactions).toHaveBeenLastCalledWith({
    page: 1, pageSize: TX_PAGE_SIZE, type: "TopUp", direction: "credit",
  });
});
