import { describe, expect, it, vi } from "vitest";

vi.mock("expo-secure-store", () => ({
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => undefined),
  deleteItemAsync: vi.fn(async () => undefined),
}));

import { txTypeLabel, withdrawalStatusLabel } from "@/features/wallets/utils/format";
import { formatWalletNote } from "@/features/wallets/walletNoteDisplay";

describe("wallet labels", () => {
  it("labels known types and falls back to raw", () => {
    expect(txTypeLabel("TopUp")).toBe("Nạp tiền");
    expect(txTypeLabel("Withdrawal")).toBe("Rút tiền");
    expect(txTypeLabel("SomethingNew")).toBe("SomethingNew");
  });

  it("labels withdrawal statuses", () => {
    expect(withdrawalStatusLabel("Pending")).toBe("Chờ duyệt");
    expect(withdrawalStatusLabel("Completed")).toBe("Hoàn tất");
    expect(withdrawalStatusLabel("Weird")).toBe("Weird");
  });

  it("formats wallet notes and keeps counterparty names", () => {
    expect(formatWalletNote("Thu phụ phí Phí quá giờ BK42 (nhận từ Nguyễn Văn A)"))
      .toBe("Phí quá giờ · đơn BK42 · nhận từ Nguyễn Văn A");
    expect(formatWalletNote("Thu phụ phí Phí quá giờ BK42 (chuyển cho Trần Thị B)"))
      .toBe("Phí quá giờ · đơn BK42 · chuyển cho Trần Thị B");
    expect(formatWalletNote("Nạp tiền qua PayOS")).toBe("Nạp tiền qua PayOS");
  });

  it("removes only technical IDs from legacy notes", () => {
    expect(formatWalletNote("Thu phụ phí Phụ phí BK42 (surcharge #23) (nhận của 8)"))
      .toBe("Phụ phí · đơn BK42");
    expect(formatWalletNote("Ghi chú cũ (trừ của 8)")).toBe("Ghi chú cũ");
    expect(formatWalletNote(null)).toBeNull();
    expect(formatWalletNote("  ")).toBe("");
  });
});
