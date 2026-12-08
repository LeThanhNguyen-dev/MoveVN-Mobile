import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ get: vi.fn(), share: vi.fn(), available: vi.fn(), write: vi.fn(), remove: vi.fn() }));
vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("@/services/apiClient", () => ({ apiClient: { get: mocks.get } }));
vi.mock("expo-file-system", () => ({ Paths: { cache: "file:///cache" }, File: class {
  uri = "file:///cache/case.pdf"; exists = true; write = mocks.write; delete = mocks.remove;
} }));
vi.mock("expo-sharing", () => ({ isAvailableAsync: mocks.available, shareAsync: mocks.share }));
import { downloadDisputePdf } from "@/features/disputes/downloadDisputePdf";

beforeEach(() => { vi.clearAllMocks(); mocks.get.mockResolvedValue({ data: new Uint8Array([37, 80, 68, 70]).buffer }); mocks.available.mockResolvedValue(true); mocks.share.mockResolvedValue(undefined); });

it("downloads the authenticated case PDF, shares its bytes and cleans up the temporary file", async () => {
  await downloadDisputePdf(77);
  expect(mocks.get).toHaveBeenCalledWith("/api/disputes/77/pdf", { responseType: "arraybuffer" });
  expect(mocks.write).toHaveBeenCalledWith(new Uint8Array([37, 80, 68, 70]));
  expect(mocks.share).toHaveBeenCalledWith("file:///cache/case.pdf", { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: "Tải PDF hồ sơ" });
  expect(mocks.remove).toHaveBeenCalledOnce();
});

it("cleans up the temporary PDF when sharing fails and reports the failure", async () => {
  mocks.share.mockRejectedValueOnce(new Error("Chưa mở được chia sẻ"));
  await expect(downloadDisputePdf(77)).rejects.toThrow("Chưa mở được chia sẻ");
  expect(mocks.remove).toHaveBeenCalledOnce();
});

it("does not create a temporary file if the device cannot share documents", async () => {
  mocks.available.mockResolvedValueOnce(false);
  await expect(downloadDisputePdf(77)).rejects.toThrow("Thiết bị chưa hỗ trợ");
  expect(mocks.write).not.toHaveBeenCalled();
});
