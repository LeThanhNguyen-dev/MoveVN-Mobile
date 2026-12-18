import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";
import type { DisputeDetailResponse } from "@/features/disputes/types";
vi.stubGlobal("React", React); vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ userId: 1, get: vi.fn(), accept: vi.fn(), external: vi.fn(), evidence: vi.fn(), escalate: vi.fn(), pdf: vi.fn(), pick: vi.fn(), upload: vi.fn() }));
vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator", Animated: { Value: class { constructor(public v: number) {} }, loop: () => ({ start: vi.fn(), stop: vi.fn() }), sequence: vi.fn(), timing: vi.fn(), View: "View" },
  Image: "Image", Modal: "Modal", Pressable: "Pressable",
  ScrollView: "ScrollView", Text: "Text", TextInput: "TextInput", View: "View",
  StyleSheet: { create: (styles: unknown) => styles },
  AppState: { currentState: "active", addEventListener: () => ({ remove: vi.fn() }) },
}));
vi.mock("expo-image-picker", () => ({ launchImageLibraryAsync: mocks.pick }));
vi.mock("lucide-react-native", () => ({ X: "X", Download: "Download", Copy: "Copy", Check: "Check", RefreshCw: "RefreshCw" }));
vi.mock("react-native-qrcode-svg", () => ({ default: "QRCode" }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.light, mode: "light" }) }));
vi.mock("@/features/auth/hooks/useAuth", () => ({ useAuthStore: (select: (state: unknown) => unknown) => select({ user: { userId: mocks.userId } }) }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (err: Error) => err.message }));
vi.mock("@/features/booking/components/InspectionReportCard", () => ({ default: () => null }));
vi.mock("@/features/booking/components/BookingAssistance", () => ({ default: () => null }));
vi.mock("@/features/disputes/components/DisputeBookingDocuments", () => ({ default: () => null }));
vi.mock("@/features/disputes/components/TrafficFinePanel", () => ({ default: () => null }));
vi.mock("@/features/disputes/downloadDisputePdf", () => ({ downloadDisputePdf: mocks.pdf, downloadDisputePackage: mocks.pdf }));
vi.mock("@/features/disputes/disputeService", () => ({
  getDisputeById: mocks.get, acceptDisputeResolution: mocks.accept, confirmExternalSettlement: mocks.external,
  addDisputeEvidence: mocks.evidence, escalateDispute: mocks.escalate, uploadDisputeEvidenceImages: mocks.upload,
}));
import DisputeDetailScreen from "@/features/disputes/screens/DisputeDetailScreen";
import { useNotificationStore } from "@/features/notifications/useNotifications";
const initial = {
  id: 7, bookingId: 42, customerId: 1, ownerId: 2, customerName: "Khách", ownerName: "Chủ xe",
  status: "DecisionIssued", reportType: "Other", description: "Sai phụ thu", updatedAt: "2026-10-20T01:00:00Z",
  resolution: "Đã đối chiếu và gửi phương án cho hai bên.", decisionIssuedAt: "2026-10-20T01:00:00Z",
  createdAt: "2026-10-20T00:00:00Z", adminManaged: false, customerAccepted: false, ownerAccepted: false,
  customerExternalConfirmed: false, ownerExternalConfirmed: false, compensationDirection: "NoCompensation",
  settlementMethod: "ExternalOnly", platformSettledAmount: 0, externalSettlementAmount: 0,
  inspectionReports: [], auditLogs: [], evidenceSubmissions: [],
} as unknown as DisputeDetailResponse;
let tree: ReactTestRenderer;
const button = (text: string) => tree.root.findAll(n => (n.type as unknown) === "Pressable" && n.findAll(c => (c.type as unknown) === "Text" && c.children.includes(text)).length > 0)[0]!;
beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks(); mocks.userId = 1;
  useNotificationStore.getState().reset(); useNotificationStore.getState().activate(1);
  mocks.get.mockReset(); mocks.get.mockResolvedValue(initial);
});
afterEach(async () => { if (tree) await act(async () => tree.unmount()); vi.useRealTimers(); });
async function mount(scrollTo = vi.fn()) {
  await act(async () => {
    tree = create(React.createElement(DisputeDetailScreen, { disputeId: 7, onBack: vi.fn() }), {
      createNodeMock: element => (element.type as unknown) === "ScrollView" ? { scrollTo } : null,
    });
  });
}

it("keeps decision confirmation inside the proposal and evidence responses further down", async () => {
  mocks.get.mockResolvedValue({
    ...initial,
    evidenceSubmissions: [{ id: 42, submittedRole: "Customer", createdAt: initial.createdAt }],
  });
  await mount();

  const rendered = JSON.stringify(tree.toJSON());
  const proposal = rendered.indexOf(initial.resolution!);
  const confirmation = rendered.indexOf("Chấp nhận kết quả xử lý");
  expect(proposal).toBeGreaterThan(-1);
  expect(confirmation).toBeGreaterThan(proposal);
  expect(rendered.indexOf("Phản hồi bằng chứng")).toBeGreaterThan(confirmation);

  await act(async () => button("Phương án đề xuất").props.onPress());
  expect(button("Chấp nhận kết quả xử lý")).toBeUndefined();
  await act(async () => button("Xem và xác nhận phương án").props.onPress());
  expect(button("Chấp nhận kết quả xử lý")).toBeDefined();
});

it("shows each evidence round separately and expands the latest one first", async () => {
  const dates = [initial.createdAt, initial.updatedAt];
  mocks.get.mockResolvedValue({
    ...initial, evidenceRequestedAt: initial.updatedAt,
    auditLogs: dates.map((createdAt, id) => ({ id, action: "DisputeNeedMoreEvidence", createdAt })),
    evidenceSubmissions: dates.map((createdAt, id) => ({
      id, createdAt, submittedRole: "Customer", submittedByName: "Customer", message: `Evidence #${id + 1}`,
    })),
  });
  await mount();
  const first = button("Lần 1 · 1 phản hồi");
  const latest = button("Lần 2 · 1 phản hồi");
  expect(first.props.accessibilityState.expanded).toBe(false);
  expect(latest.props.accessibilityState.expanded).toBe(true);
  expect(JSON.stringify(tree.toJSON())).not.toContain("Evidence #1");
  await act(async () => first.props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain("Evidence #1");
  expect(JSON.stringify(tree.toJSON())).toContain("Evidence #2");
  await act(async () => latest.props.onPress());
  expect(JSON.stringify(tree.toJSON())).not.toContain("Evidence #2");
  expect(JSON.stringify(tree.toJSON())).toContain("Evidence #1");
});

it("highlights current evidence work for the requested party and reopens the form from the fixed action", async () => {
  const requestedAt = "2026-10-20T01:00:00Z";
  const detail = { ...initial, status: "NeedMoreEvidence", evidenceRequestedFrom: "Both", evidenceRequestedAt: requestedAt } as DisputeDetailResponse;
  mocks.get.mockResolvedValue(detail);
  const scrollTo = vi.fn();
  await mount(scrollTo);
  expect(JSON.stringify(tree.toJSON())).toContain("Việc bạn cần làm");

  const evidenceToggle = button("Cần bổ sung bằng chứng");
  const section = tree.root.findAll(node => node.props.onLayout && node.findAll(child => child === evidenceToggle).length > 0)[0]!;
  await act(async () => section.props.onLayout({ nativeEvent: { layout: { y: 300 } } }));
  await act(async () => evidenceToggle.props.onPress());
  expect(button("Cần bổ sung bằng chứng").props.accessibilityState.expanded).toBe(false);
  await act(async () => button("Bổ sung bằng chứng").props.onPress());
  expect(scrollTo).toHaveBeenCalledWith({ y: 288, animated: true });
  expect(button("Cần bổ sung bằng chứng").props.accessibilityState.expanded).toBe(true);

  mocks.get.mockResolvedValue({ ...detail, evidenceSubmissions: [{ submittedRole: "Customer", createdAt: requestedAt }] });
  const refresh = tree.root.findAll(node => (node.type as unknown) === "Pressable" && node.props.accessibilityLabel)
    .find(node => node.props.accessibilityLabel === "Làm mới trạng thái hồ sơ");
  expect(refresh).toBeDefined();
  await act(async () => refresh!.props.onPress());
  expect(JSON.stringify(tree.toJSON())).not.toContain("Việc bạn cần làm");
});

it("selects evidence references without duplicating the draft and retains them after a failed send", async () => {
  const detail = { ...initial, status: "NeedMoreEvidence", evidenceRequestedFrom: "Customer", inspectionReports: [{ id: 61, type: "CheckIn", createdAt: initial.createdAt }] } as DisputeDetailResponse;
  mocks.get.mockResolvedValue(detail);
  await mount();
  const field = tree.root.findAll(n => (n.type as unknown) === "TextInput")[0]!;
  await act(async () => field.props.onChangeText("Ảnh bàn giao gốc."));
  const reference = () => tree.root.findAll(n => (n.type as unknown) === "Pressable" && n.findAll(c => (c.type as unknown) === "Text" && c.children.includes("Check-in")).length > 0)[0]!;
  await act(async () => reference().props.onPress());
  await act(async () => reference().props.onPress());
  await act(async () => reference().props.onPress());
  expect(field.props.value).toBe("Ảnh bàn giao gốc.");
  mocks.pick.mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///evidence-1.png", mimeType: "image/png" }] })
    .mockRejectedValueOnce(new Error("Cannot open library"))
    .mockResolvedValueOnce({ canceled: false, assets: [{ uri: "file:///evidence-2.png", mimeType: "image/png" }] });
  mocks.upload.mockResolvedValue({ urls: ["https://example.test/1.png", "https://example.test/2.png"], tokens: ["photo-1", "photo-2"] });
  await act(async () => button("Chọn ảnh (0/6)").props.onPress());
  await act(async () => button("Chọn ảnh (1/6)").props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain("Không mở được thư viện ảnh");
  await act(async () => button("Chọn ảnh (1/6)").props.onPress());
  expect(button("Chọn ảnh (2/6)")).toBeDefined();
  mocks.evidence.mockRejectedValueOnce(new Error("Mất kết nối"));
  await act(async () => button("Gửi bổ sung").props.onPress());
  expect(reference().props.accessibilityState.selected).toBe(true);
  expect(field.props.value).toBe("Ảnh bàn giao gốc.");
  expect(button("Chọn ảnh (2/6)")).toBeDefined();
  mocks.evidence.mockResolvedValueOnce(detail);
  await act(async () => button("Gửi bổ sung").props.onPress());
  const message = mocks.evidence.mock.calls[1]![1].message;
  expect(message.match(/Tham chiếu biên bản/g)).toHaveLength(1);
  expect(message).toContain("Ảnh bàn giao gốc.");
  expect(mocks.evidence.mock.calls[1]![1].evidenceUploadTokens).toEqual(["photo-1", "photo-2"]);
});

it("shows the shared-responsibility label and the same rounded amounts as the web", async () => {
  mocks.get.mockResolvedValue({ ...initial, compensationDirection: "CustomerPaysOwner", compensationTotalAmount: 1000001, customerResponsibilityPercent: 77, ownerResponsibilityPercent: 23 });
  await mount();
  const rendered = JSON.stringify(tree.toJSON());
  expect(rendered).toContain("Hai bên cùng chịu");
  expect(rendered).toContain("Khách thuê chịu 77%");
  expect(rendered).toContain("Chủ xe chịu 23%");
  expect(rendered).toContain("770.001");
  expect(rendered).toContain("230.000");
});

it("refreshes on a dispute notification without clearing the current form", async () => {
  await mount();
  mocks.get.mockResolvedValueOnce({ ...initial, status: "NeedMoreEvidence", evidenceRequestedFrom: "Customer", evidenceRequestMessage: "Bổ sung ảnh công-tơ-mét" });
  await act(async () => useNotificationStore.getState().prependNotification({
    id: 1, title: "Update", body: "Evidence", channel: "InApp", isRead: false, type: "Dispute",
    createdAt: "2026-10-20T01:01:00Z", dataJson: JSON.stringify({ disputeId: 7 }),
  }, 1));
  expect(JSON.stringify(tree.toJSON())).toContain("Bổ sung ảnh công-tơ-mét");
  expect(mocks.get).toHaveBeenCalledTimes(2);
});

it("reloads the latest version after a rejected stale action and allows a deliberate retry", async () => {
  await mount();
  const current = { ...initial, updatedAt: "2026-10-20T01:02:00Z" };
  mocks.accept.mockRejectedValueOnce(new Error("Hồ sơ vừa được cập nhật"));
  mocks.get.mockResolvedValueOnce(current);
  await act(async () => button("Chấp nhận kết quả xử lý").props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain("Hồ sơ vừa được cập nhật");
  mocks.accept.mockResolvedValueOnce({ ...current, customerAccepted: true });
  await act(async () => button("Chấp nhận kết quả xử lý").props.onPress());
  expect(mocks.accept).toHaveBeenLastCalledWith(7, current.updatedAt);
});

it("does not let a late background response overwrite an accepted decision", async () => {
  await mount();
  let resolve!: (detail: DisputeDetailResponse) => void;
  mocks.get.mockImplementationOnce(() => new Promise(res => { resolve = res; }));
  await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
  mocks.accept.mockResolvedValueOnce({ ...initial, customerAccepted: true, status: "Resolved" });
  await act(async () => button("Chấp nhận kết quả xử lý").props.onPress());
  await act(async () => { resolve(initial); });
  expect(JSON.stringify(tree.toJSON())).toContain("Hồ sơ đã hoàn tất");
});

it("blocks duplicate taps before React has rendered the busy state", async () => {
  await mount();
  let resolve!: (detail: DisputeDetailResponse) => void;
  mocks.accept.mockImplementationOnce(() => new Promise(res => { resolve = res; }));
  await act(async () => {
    const accept = button("Chấp nhận kết quả xử lý");
    accept.props.onPress(); accept.props.onPress();
  });
  expect(mocks.accept).toHaveBeenCalledTimes(1);
  await act(async () => { resolve({ ...initial, customerAccepted: true }); });
});

it("shows the load error once instead of retrying forever when the first load fails", async () => {
  mocks.get.mockRejectedValueOnce(new Error("Mất kết nối"));
  await mount();
  expect(JSON.stringify(tree.toJSON())).toContain("Mất kết nối");
  // Không đệ quy: chỉ 1 request cho lần load đầu.
  expect(mocks.get).toHaveBeenCalledTimes(1);
  expect(tree.root.findAll(n => (n.type as unknown) === "ActivityIndicator")).toHaveLength(0);
  // Polling 15s vẫn chạy nhưng mỗi chu kỳ đúng 1 request.
  await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
  expect(mocks.get).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(tree.toJSON())).toContain("Sai phụ thu");
  expect(JSON.stringify(tree.toJSON())).not.toContain("Mất kết nối");
});

it("does not let polling supersede an initial request that takes longer than 15 seconds", async () => {
  let resolve!: (detail: DisputeDetailResponse) => void;
  mocks.get.mockImplementationOnce(() => new Promise(res => { resolve = res; }));
  await mount();
  await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
  expect(mocks.get).toHaveBeenCalledTimes(1);
  await act(async () => { resolve(initial); });
  expect(JSON.stringify(tree.toJSON())).toContain("Sai phụ thu");
  expect(tree.root.findAll(n => (n.type as unknown) === "ActivityIndicator")).toHaveLength(0);
});

it("keeps the current detail when a background refresh fails", async () => {
  await mount();
  mocks.get.mockRejectedValueOnce(new Error("Mất kết nối"));
  await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
  expect(JSON.stringify(tree.toJSON())).toContain("Sai phụ thu");
  expect(JSON.stringify(tree.toJSON())).not.toContain("Mất kết nối");
  expect(mocks.get).toHaveBeenCalledTimes(2);
});

it("shows owner bank and QR for an outstanding external payment without confirming it", async () => {
  mocks.get.mockResolvedValue({ ...initial, status: "AwaitingExternalSettlement", compensationDirection: "CustomerPaysOwner",
    externalSettlementAmount: 150000, ownerPayment: { bankName: "Vietcombank", bankAccountNumber: "0123456789",
      bankAccountHolderName: "LE HOANG NAM", amount: 150000, transferContent: "MOVEVN TC 7 BK 42", qrCode: "vietqr-payload" } });
  await mount();
  const rendered = JSON.stringify(tree.toJSON());
  expect(rendered).toContain("0123456789");
  expect(rendered).toContain("MOVEVN TC 7 BK 42");
  expect(tree.root.findByType("QRCode" as never).props.value).toBe("vietqr-payload");
  expect(mocks.external).not.toHaveBeenCalled();
});

it("keeps manual payment available when the owner bank details are missing", async () => {
  mocks.get.mockResolvedValue({ ...initial, status: "AwaitingExternalSettlement", compensationDirection: "CustomerPaysOwner",
    externalSettlementAmount: 150000, ownerPayment: null });
  await mount();
  expect(JSON.stringify(tree.toJSON())).toContain("Chủ xe chưa có đủ thông tin ngân hàng");
  expect(tree.root.findAllByType("QRCode" as never)).toHaveLength(0);
});

it.each(["Open", "Investigating", "NeedMoreEvidence"])("hides Admin handoff before a recorded proposal in %s", async status => {
  mocks.get.mockResolvedValue({ ...initial, status, resolution: null, decisionIssuedAt: null });
  await mount();
  expect(button("Chuyển Admin (không đồng ý)")).toBeUndefined();
  expect(button("Không đồng ý")).toBeUndefined();
  expect(mocks.escalate).not.toHaveBeenCalled();
});

it.each([1, 2])("uses the same handoff action for party %s and sends the saved record version", async userId => {
  mocks.userId = userId;
  await mount();
  await act(async () => button("Không đồng ý").props.onPress());
  const handoff = button("Chuyển Admin (không đồng ý)");
  expect(handoff.props.disabled).toBe(true);
  const field = tree.root.findAll(n => (n.type as unknown) === "TextInput" && n.props.accessibilityLabel === "Lý do chuyển Admin")[0]!;
  await act(async () => field.props.onChangeText("  Cần đối chiếu lại ảnh bàn giao.  "));
  mocks.escalate.mockResolvedValueOnce({ ...initial, adminManaged: true, status: "Escalated" });
  await act(async () => button("Chuyển Admin (không đồng ý)").props.onPress());
  expect(mocks.escalate).toHaveBeenLastCalledWith(7, { resolution: "Cần đối chiếu lại ảnh bàn giao.", compensationDirection: "NoCompensation", settlementMethod: "ExternalOnly", updatedAt: initial.updatedAt });
  expect(button("Chuyển Admin (không đồng ý)")).toBeUndefined();
});

it.each([
  { decisionIssuedAt: null }, { resolution: " " }, { adminManaged: true }, { escalatedAt: "2026-10-20T02:00:00Z" },
])("does not offer a second handoff for incomplete or Admin-owned cases: %j", async patch => {
  mocks.get.mockResolvedValue({ ...initial, ...patch });
  await mount();
  expect(button("Chuyển Admin (không đồng ý)")).toBeUndefined();
});

it("keeps a failed handoff draft and retries with the refreshed version", async () => {
  await mount();
  await act(async () => button("Không đồng ý").props.onPress());
  const field = tree.root.findAll(n => (n.type as unknown) === "TextInput" && n.props.accessibilityLabel === "Lý do chuyển Admin")[0]!;
  await act(async () => field.props.onChangeText("Cần xem lại ảnh bàn giao."));
  mocks.escalate.mockRejectedValueOnce(new Error("Hồ sơ vừa được cập nhật"));
  const current = { ...initial, updatedAt: "2026-10-20T02:00:00Z" };
  mocks.get.mockResolvedValueOnce(current);
  await act(async () => button("Chuyển Admin (không đồng ý)").props.onPress());
  expect(field.props.value).toBe("Cần xem lại ảnh bàn giao.");
  expect(JSON.stringify(tree.toJSON())).toContain("Hồ sơ vừa được cập nhật");
  mocks.escalate.mockResolvedValueOnce({ ...current, status: "Escalated", adminManaged: true });
  await act(async () => button("Chuyển Admin (không đồng ý)").props.onPress());
  expect(mocks.escalate.mock.lastCall?.[1].updatedAt).toBe(current.updatedAt);
});

it("shows evidence progress for the current request and no form for the other party", async () => {
  mocks.get.mockResolvedValue({ ...initial, status: "NeedMoreEvidence", evidenceRequestedFrom: "Owner", evidenceRequestedAt: initial.updatedAt,
    evidenceRequestMessage: "Chủ xe gửi ảnh gốc.", evidenceSubmissions: [{ id: 1, submittedRole: "Owner", createdAt: initial.createdAt }] });
  await mount();
  expect(JSON.stringify(tree.toJSON())).toContain("Yêu cầu hiện tại dành cho bên còn lại");
  expect(JSON.stringify(tree.toJSON())).toContain("Chờ phản hồi");
  expect(button("Gửi bổ sung")).toBeUndefined();
});

it("shows the recorded allocation and authority option for both parties", async () => {
  mocks.get.mockResolvedValue({ ...initial, compensationDirection: "CustomerPaysOwner", compensationTotalAmount: 1000000,
    customerResponsibilityPercent: 70, ownerResponsibilityPercent: 30, finalCompensationAmount: 700000, contactAuthoritiesIfUnresolved: true });
  await mount();
  const rendered = JSON.stringify(tree.toJSON());
  expect(rendered).toContain("Khách thuê chịu 70%");
  expect(rendered).toContain("Chủ xe chịu 30%");
  expect(rendered).toContain("700.000đ");
  expect(rendered).toContain("Hỗ trợ đóng gói hồ sơ gửi cơ quan chức năng nếu không đạt thỏa thuận");
});

it("downloads the case PDF and allows retry after a download error", async () => {
  await mount();
  mocks.pdf.mockRejectedValueOnce(new Error("Chưa tải được PDF"));
  await act(async () => button("Tải bộ hồ sơ (.ZIP)").props.onPress());
  expect(JSON.stringify(tree.toJSON())).toContain("Chưa tải được PDF");
  mocks.pdf.mockResolvedValueOnce(undefined);
  await act(async () => button("Tải bộ hồ sơ (.ZIP)").props.onPress());
  expect(mocks.pdf).toHaveBeenLastCalledWith(7);
  expect(mocks.pdf).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(tree.toJSON())).not.toContain("Chưa tải được PDF");
});

it.each([1, 2])("party %s can request review of the current Admin proposal and see the reply", async userId => {
  mocks.userId = userId;
  const proposal = { ...initial, adminManaged: true };
  mocks.get.mockResolvedValue(proposal);
  await mount();
  expect(button("Đề nghị xem xét lại")).toBeUndefined();
  await act(async () => button("Không đồng ý").props.onPress());
  expect(button("Chấp nhận kết quả xử lý")).toBeUndefined();
  expect(button("Đề nghị xem xét lại").props.disabled).toBe(true);
  await act(async () => button("Quay lại").props.onPress());
  expect(button("Chấp nhận kết quả xử lý")).toBeDefined();
  await act(async () => button("Không đồng ý").props.onPress());
  const field = tree.root.findAll(n => n.props.accessibilityLabel === "Lý do chưa đồng ý")[0]!;
  await act(async () => field.props.onChangeText("Xem lại ảnh cửa xe"));
  mocks.escalate.mockResolvedValueOnce({ ...proposal, status: "Investigating", auditLogs: [{ action: "DisputeReviewRequested", newValue: "Xem lại ảnh cửa xe", createdAt: initial.updatedAt }] });
  await act(async () => button("Đề nghị xem xét lại").props.onPress());
  expect(mocks.escalate).toHaveBeenCalledWith(7, expect.objectContaining({ requestAdminReview: true, updatedAt: initial.updatedAt, resolution: "Xem lại ảnh cửa xe" }));
  expect(JSON.stringify(tree.toJSON())).toContain("Admin đang xem xét phản hồi");
  expect(button("Không đồng ý")).toBeUndefined();
});

it.each([1, 2])("party %s sees their own role for a refund and no duplicate response", async userId => {
  mocks.userId = userId;
  mocks.get.mockResolvedValue({ ...initial, status: "AwaitingExternalSettlement", compensationDirection: "OwnerRefundsCustomer", externalSettlementAmount: 250000 });
  await mount();
  expect(button(userId === 1 ? "Xác nhận đã nhận tiền" : "Xác nhận đã thanh toán")).toBeDefined();
  expect(JSON.stringify(tree.toJSON())).toContain(userId === 1 ? "Bạn cần nhận 250.000đ" : "Bạn cần thanh toán trực tiếp 250.000đ");
  expect(button("Không đồng ý")).toBeUndefined();
});

it("explains closure without agreement and hides payment and review actions", async () => {
  mocks.get.mockResolvedValue({ ...initial, status: "Resolved", adminManaged: true, adminCloseReason: "Chưa thống nhất chi phí" });
  await mount();
  expect(JSON.stringify(tree.toJSON())).toContain("Chưa thống nhất chi phí");
  expect(button("Không đồng ý")).toBeUndefined();
  expect(button("Chấp nhận kết quả xử lý")).toBeUndefined();
  expect(button("Xác nhận đã thanh toán")).toBeUndefined();
});

it.each([
  [1, "AwaitingCustomerResponse", "CustomerPaysAuthority", "Phản hồi trách nhiệm phạt nguội"],
  [1, "AwaitingPayment", "CustomerPaysAuthority", "Gửi chứng từ thanh toán phạt nguội"],
  [1, "AwaitingPayment", "ReimburseOwner", "Gửi chứng từ thanh toán phạt nguội"],
  [2, "PaymentProofSubmitted", "ReimburseOwner", "Xác nhận đã nhận tiền hoàn trả"],
  [2, "PaymentProofSubmitted", "CustomerPaysAuthority", null],
  [1, "PaymentProofSubmitted", "ReimburseOwner", null],
  [2, "AwaitingCustomerResponse", "ReimburseOwner", null],
  [1, "ResponsibilityDisputed", "CustomerPaysAuthority", null],
] as const)("shows the right fine action for user %s in %s (%s)", async (userId, status, paymentMode, action) => {
  mocks.userId = userId;
  mocks.get.mockResolvedValue({ ...initial, status: "Investigating", reportType: "TrafficFine",
    decisionIssuedAt: null, resolution: null, assignedStaffId: 9,
    trafficFine: { status, paymentMode, amount: 500000, paymentProofs: status === "PaymentProofSubmitted" ? [{ status: "Pending" }] : [] } });
  await mount();
  if (status === "PaymentProofSubmitted" && paymentMode === "ReimburseOwner") {
    expect(JSON.stringify(tree.toJSON())).toContain(userId === 2
      ? "Kiểm tra tài khoản và chỉ xác nhận khi đã nhận đủ tiền từ khách."
      : "Đã nhận chứng từ. Đang chờ chủ xe xác nhận đã nhận đủ tiền.");
  }
  for (const label of ["Phản hồi trách nhiệm phạt nguội", "Gửi chứng từ thanh toán phạt nguội", "Xác nhận đã nhận tiền hoàn trả"]) {
    expect(!!button(label)).toBe(action === label);
  }
  expect(button("Chấp nhận kết quả xử lý")).toBeUndefined();
  expect(button("Xác nhận đã thanh toán")).toBeUndefined();
});
