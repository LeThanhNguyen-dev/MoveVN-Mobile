import { useAppDialogStore } from "@/components/appDialog/dialogStore";
import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
import { themes } from "@/theme/tokens";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ checkIn: vi.fn(), checkOut: vi.fn(), delete: vi.fn(), saved: vi.fn(), back: vi.fn(), resize: vi.fn(), library: vi.fn() }));
vi.mock("react-native", () => ({
  Modal: "Modal", ActivityIndicator: "ActivityIndicator", Image: "Image", KeyboardAvoidingView: "KeyboardAvoidingView", Pressable: "Pressable", ScrollView: "ScrollView", Switch: "Switch", Text: "Text", TextInput: "TextInput", View: "View",
  Platform: { OS: "android" }, StyleSheet: { create: (styles: unknown) => styles },
  Alert: { alert: vi.fn() }, BackHandler: { addEventListener: () => ({ remove: vi.fn() }) },
}));
vi.mock("lucide-react-native", () => Object.fromEntries(["ArrowLeft","Camera","CalendarDays","Clock","ChevronLeft","Car","Check","ChevronDown","ChevronRight","CircleHelp","ClipboardCheck","ShieldCheck","Gauge","Plus","ImageOff","Maximize2","X"].map(name => [name,name])));
vi.mock("@/features/booking/components/InspectionAngleIllustration", () => ({ default: "GuideArt" }));
vi.mock("@/features/vehicles/services/publicVehicleService", () => ({ getPublicVehicleImages: async () => [] }));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaView: "SafeAreaView" }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.light }) }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (_error: unknown, fallback: string) => fallback }));
vi.mock("@/features/booking/bookingService", () => ({ createCheckInReport: mocks.checkIn, createCheckOutReport: mocks.checkOut }));
vi.mock("@/features/booking/inspectionPhoto", () => ({ deleteInspectionPhoto: mocks.delete, resizeCameraPhoto: mocks.resize }));
vi.mock("expo-image-picker", () => ({ launchImageLibraryAsync: mocks.library }));
vi.mock("@/features/booking/components/InspectionCameraModal", () => ({ default: (props: object) => React.createElement("CameraCapture", props) }));
import InspectionFormScreen from "@/features/booking/screens/InspectionFormScreen";
import ReturnTimeField from "@/features/booking/components/ReturnTimeField";

let tree: ReactTestRenderer | undefined;
const jpeg = new Blob(["stamped jpeg"], { type: "image/jpeg" });
const photo = { id: "1", uri: "file:///stamped.jpg", capturedAt: "2026-10-04T02:00:00Z", source: "camera" as const, file: jpeg as never };
beforeEach(() => { vi.clearAllMocks(); useAppDialogStore.getState().clear(); });
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; });
function button(title: string) { return tree!.root.findAll((node) => (node.type as unknown) === "Pressable" && (node.props.accessibilityLabel === title || node.findAll((child) => (child.type as unknown) === "Text" && child.children.includes(title)).length > 0))[0]!; }
async function mount(type: "CheckIn" | "CheckOut" = "CheckIn", overrides: Partial<BookingResponse> = {}, reports: InspectionReportResponse[] = []) {
  await act(async () => { tree = create(React.createElement(InspectionFormScreen, {
    booking: { startDate: "2020-01-01T00:00:00Z", id: 42, bookingCode: "MVN-42", vehicleId: 3, ...overrides } as BookingResponse, type, reports, onBack: mocks.back, onSaved: mocks.saved,
  })); });
}
function submitConfirmed() {
  const submit = button("Gửi biên bản cho khách xác nhận");
  submit.props.onPress();
  const dialog = useAppDialogStore.getState().dialogs.at(-1);
  if (dialog) { useAppDialogStore.getState().dismiss(dialog.id); dialog.buttons?.at(-1)?.onPress?.(); }
}
async function review() { await act(async () => button("Xác nhận").props.onPress()); }
async function addPhoto(captured = photo) {
  await act(async () => button("Hình ảnh").props.onPress());
  await act(async () => button("Chụp ảnh xe").props.onPress());
  const camera = tree!.root.find((node) => (node.type as unknown) === "CameraCapture");
  await act(async () => { camera.props.onCaptured(captured); camera.props.onClose(); });
}

async function addAnglePhoto(angle: string, captured = photo) {
  await act(async () => button("Hình ảnh").props.onPress());
  await act(async () => button(`Thêm ảnh ${angle}`).props.onPress());
  await act(async () => button("Chụp ảnh").props.onPress());
  const camera = tree!.root.find((node) => (node.type as unknown) === "CameraCapture");
  await act(async () => { camera.props.onCaptured(captured); camera.props.onClose(); });
}

it("warns about missing suggested angles, keeps editing on cancel, and sends only after Send anyway", async () => {
  await mount(); await addPhoto();
  await review();
  await act(async () => button("Gửi biên bản cho khách xác nhận").props.onPress());
  expect(mocks.checkIn).not.toHaveBeenCalled();
  const dialog = useAppDialogStore.getState().dialogs.at(-1)!;
  expect(dialog.message).toContain("Mặt trước");
  expect(dialog.buttons?.[0]?.text).toBe("Chụp bổ sung");
  useAppDialogStore.getState().dismiss(dialog.id);
  await act(async () => dialog.buttons?.[0]?.onPress?.());
  expect(tree!.root.findAll(n => (n.type as unknown) === "Image")).toHaveLength(1);
  mocks.checkIn.mockResolvedValueOnce({ id: 7 });
  await review();
  await act(async () => submitConfirmed());
  expect(mocks.checkIn).toHaveBeenCalledOnce();
  expect((mocks.checkIn.mock.calls[0]![1] as FormData).getAll("photoCategories")).toEqual(["Other"]);
});

it("replaces the selected angle without increasing the photo count", async () => {
  await mount("CheckIn", { vehicleType: "Car" });
  await act(async () => button("Hình ảnh").props.onPress());
  await act(async () => button("Thêm ảnh Mặt trước").props.onPress());
  await act(async () => button("Chụp ảnh").props.onPress());
  let camera = tree!.root.find(n => (n.type as unknown) === "CameraCapture");
  await act(async () => { camera.props.onCaptured(photo); camera.props.onClose(); });
  await act(async () => button("Xem hoặc thay ảnh Mặt trước").props.onPress());
  await act(async () => button("Chụp lại / thay ảnh").props.onPress());
  camera = tree!.root.find(n => (n.type as unknown) === "CameraCapture");
  await act(async () => { camera.props.onCaptured({ ...photo, id: "2", uri: "file:///replacement.jpg" }); camera.props.onClose(); });
  expect(mocks.delete).toHaveBeenCalledWith(photo.uri);
  mocks.checkIn.mockResolvedValueOnce({ id: 7 });
  await review();
  await act(async () => submitConfirmed());
  const form = mocks.checkIn.mock.calls[0]![1] as FormData;
  expect(form.getAll("images")).toHaveLength(1);
  expect(form.getAll("photoCategories")).toEqual(["Front"]);
});

it.each(["CheckIn", "CheckOut"] as const)("separates exterior, interior and extra camera angles for %s", async type => {
  await mount(type, { vehicleType: "Car" });
  await act(async () => tree!.root.find(n => (n.type as unknown) === "Switch").props.onValueChange(true));
  await act(async () => tree!.root.find(n => (n.type as unknown) === "TextInput" && n.props.multiline).props.onChangeText("Vết xước bên trái"));
  await act(async () => button("Hình ảnh").props.onPress());
  expect(button("Thêm ảnh Mặt trước")).toBeDefined();
  await act(async () => button("Đồng hồ & nội thất · 2 góc").props.onPress());
  await addAnglePhoto("Tổng quan nội thất", { ...photo, id: "interior", uri: "file:///interior.jpg" });
  await act(async () => button("Thêm ảnh hư hỏng").props.onPress());
  const camera = tree!.root.find((node) => (node.type as unknown) === "CameraCapture");
  await act(async () => { camera.props.onCaptured({ ...photo, id: "damage", uri: "file:///damage.jpg" }); camera.props.onClose(); });
  if (type === "CheckOut") await act(async () => tree!.root.findByType(ReturnTimeField).props.onChange("2021-01-01 10:00"));
  mocks[type === "CheckIn" ? "checkIn" : "checkOut"].mockResolvedValueOnce({ id: 7, type });
  await review();
  await act(async () => submitConfirmed());
  const data = mocks[type === "CheckIn" ? "checkIn" : "checkOut"].mock.calls[0]![1] as FormData;
  expect(data.getAll("photoCategories")).toEqual(["Interior", "Damage"]);
  expect(data.getAll("capturedAts")).toEqual([photo.capturedAt, photo.capturedAt]);
});

it("keeps watermarked photos after upload failure so the owner can retry without recapturing", async () => {
  await mount(); await addPhoto();
  mocks.checkIn.mockRejectedValueOnce(new Error("offline"));
  await review();
  await act(async () => submitConfirmed());
  expect(mocks.saved).not.toHaveBeenCalled(); expect(mocks.delete).not.toHaveBeenCalled();
  expect(JSON.stringify(tree!.toJSON())).toContain("Ảnh vẫn được giữ");
  expect(tree!.root.findAll((node) => (node.type as unknown) === "Image" && node.props.source.uri === photo.uri).length).toBeGreaterThan(0);
  const report = { id: 7, type: "CheckIn" };
  mocks.checkIn.mockResolvedValueOnce(report);
  await review();
  await act(async () => submitConfirmed());
  expect(mocks.saved).toHaveBeenCalledWith(report); expect(mocks.checkIn).toHaveBeenCalledTimes(2);
});

it("sends each camera angle with its photo and capture timestamp", async () => {
  await mount();
  await addAnglePhoto("Mặt sau");
  mocks.checkIn.mockResolvedValueOnce({ id: 7, type: "CheckIn" });
  await review();
  await act(async () => submitConfirmed());
  const data = mocks.checkIn.mock.calls[0]![1] as FormData;
  expect(data.getAll("images")).toHaveLength(1);
  expect(data.getAll("photoCategories")).toEqual(["Rear"]);
  expect(data.getAll("capturedAts")).toEqual([photo.capturedAt]);
});

it("compares pickup photos with fresh camera photos on mobile and can enlarge the original", async () => {
  const original = "https://example.invalid/pickup.jpg";
  await mount("CheckOut", {}, [{ id: 1, type: "CheckIn", images: [{ id: 1, imageUrl: original, photoCategory: "Front" }] } as InspectionReportResponse]);
  expect(JSON.stringify(tree!.toJSON())).toContain("Chưa có ảnh góc này");
  await addAnglePhoto("Mặt trước");
  expect(JSON.stringify(tree!.toJSON())).not.toContain("Chưa có ảnh góc này");
  const enlarge = tree!.root.find(node => (node.type as unknown) === "Pressable" && node.props.accessibilityLabel === "Xem ảnh lớn · Khi nhận xe · Phía trước");
  await act(async () => enlarge.props.onPress());
  const modal = tree!.root.find(node => (node.type as unknown) === "Modal" && node.props.visible);
  expect(modal.find(node => (node.type as unknown) === "Image").props.source.uri).toBe(original);
  await act(async () => modal.props.onRequestClose());
  expect(tree!.root.findAll(node => (node.type as unknown) === "Modal" && node.props.visible)).toHaveLength(0);
});

it("blocks duplicate submissions and posts checkout to the checkout service", async () => {
  await mount("CheckOut"); await addPhoto();
  const time = tree!.root.findByType(ReturnTimeField);
  await act(async () => time.props.onChange("2021-01-01 10:00"));
  let complete!: (value: unknown) => void;
  mocks.checkOut.mockImplementationOnce(() => new Promise((resolve) => { complete = resolve; }));
  await review();
  await act(async () => {
    const submit = submitConfirmed;
    submit(); submit();
  });
  expect(mocks.checkOut).toHaveBeenCalledTimes(1); expect(mocks.checkIn).not.toHaveBeenCalled();
  expect(button("Chụp ảnh xe").props.disabled).toBe(true);
  await act(async () => complete({ id: 8, type: "CheckOut" }));
  expect(mocks.saved).toHaveBeenCalledWith({ id: 8, type: "CheckOut" });
});

it("deletes removed photos and refuses to send a report without a photo", async () => {
  await mount(); await addPhoto();
  const remove = tree!.root.find((node) => (node.type as unknown) === "Pressable" && node.props.accessibilityLabel === "Xóa ảnh 1");
  await act(async () => remove.props.onPress());
  expect(mocks.delete).toHaveBeenCalledWith(photo.uri);
  await review();
  expect(button("Gửi biên bản cho khách xác nhận").props.disabled).toBe(true);
  // Even a programmatic call cannot bypass validation.
  await review();
  await act(async () => submitConfirmed());
  expect(mocks.checkIn).not.toHaveBeenCalled();
});


it("posts selected checkout fees and requires a reason before uploading", async () => {
  await mount("CheckOut", { surchargeTerms: [{ id: 201, feeType: "Cleaning", name: "Vệ sinh xe", calculationMethod: "Fixed", unitPrice: 100000, createdAt: "2020-01-01T00:00:00Z" }] });
  await addPhoto();
  await act(async () => tree!.root.findByType(ReturnTimeField).props.onChange("2021-01-01 10:00"));
  await act(async () => tree!.root.find(n => (n.type as unknown) === "Switch" && n.props.accessibilityLabel === "Vệ sinh xe").props.onValueChange(true));
  await review();
  await act(async () => submitConfirmed());
  expect(mocks.checkOut).not.toHaveBeenCalled();
  const field = tree!.root.findAll(n => (n.type as unknown) === "TextInput" && n.props.multiline)[0]!;
  await act(async () => field.props.onChangeText("Bùn đất trong xe"));
  mocks.checkOut.mockResolvedValueOnce({ id: 9, type: "CheckOut" });
  await review();
  await act(async () => submitConfirmed());
  expect(mocks.checkOut).toHaveBeenCalledTimes(1);
  const data = mocks.checkOut.mock.calls[0]![1] as FormData;
  expect(data.get("additionalSurcharges[0].termId")).toBe("201");
  expect(data.get("additionalSurcharges[0].quantity")).toBe("1");
  expect(data.get("additionalSurcharges[0].note")).toBe("Bùn đất trong xe");
});


it("only exposes camera capture and never opens the image library", async () => {
  await mount();
  expect(JSON.stringify(tree!.toJSON())).not.toContain("Chọn ảnh từ thư viện");
  await addPhoto();
  expect(mocks.library).not.toHaveBeenCalled();
  expect(tree!.root.findAll(n => (n.type as unknown) === "Image")).toHaveLength(1);
});

for (const type of ["CheckIn", "CheckOut"] as const) {
  for (const source of ["library", undefined] as const) {
    it(`${type} refuses photos from ${source ?? "an unknown source"} and keeps an existing camera photo`, async () => {
      await mount(type);
      await addPhoto();
      await act(async () => button("Chụp ảnh xe").props.onPress());
      const camera = tree!.root.find(node => (node.type as unknown) === "CameraCapture");
      const rejected = { ...photo, id: "rejected", uri: "file:///rejected.jpg", source };
      await act(async () => { camera.props.onCaptured(rejected); camera.props.onClose(); });
      expect(mocks.delete).toHaveBeenCalledWith(rejected.uri);
      expect(JSON.stringify(tree!.toJSON())).toContain("Vui lòng chụp ảnh trực tiếp bằng máy ảnh.");
      expect(tree!.root.findAll(n => (n.type as unknown) === "Image" && n.props.source.uri === rejected.uri)).toHaveLength(0);
      expect(tree!.root.findAll(n => (n.type as unknown) === "Image" && n.props.source.uri === photo.uri)).toHaveLength(1);
      expect(mocks.checkIn).not.toHaveBeenCalled();
      expect(mocks.checkOut).not.toHaveBeenCalled();
    });
  }
}

it("moves through the three steps without submitting or losing the entered condition", async () => {
  await mount();
  const odo = tree!.root.find(n => (n.type as unknown) === "TextInput" && n.props.accessibilityLabel === "Số km trên đồng hồ");
  await act(async () => odo.props.onChangeText("24380"));
  await act(async () => button("75%").props.onPress());
  await act(async () => button("Tiếp tục · Chụp ảnh").props.onPress());
  await act(async () => button("Tiếp tục · Xem biên bản").props.onPress());
  expect(odo.props.value).toBe("24380");
  expect(JSON.stringify(tree!.toJSON())).toContain("75%");
  expect(mocks.checkIn).not.toHaveBeenCalled();
  expect(button("Gửi biên bản cho khách xác nhận").props.disabled).toBe(true);
  await act(async () => button("Tình trạng xe").props.onPress());
  expect(odo.props.value).toBe("24380");
});

it("keeps supplementary and damage photos separate when damage is noted", async () => {
  await mount();
  await act(async () => tree!.root.find(n => (n.type as unknown) === "Switch").props.onValueChange(true));
  const desc = tree!.root.find(n => (n.type as unknown) === "TextInput" && n.props.multiline);
  await act(async () => desc.props.onChangeText("Vết xước bên trái"));
  await act(async () => button("Hình ảnh").props.onPress());
  await act(async () => button("Thêm ảnh hư hỏng").props.onPress());
  await act(async () => {
    const camera = tree!.root.find(n => (n.type as unknown) === "CameraCapture");
    camera.props.onCaptured(photo); camera.props.onClose();
  });
  await act(async () => button("Chụp ảnh xe").props.onPress());
  await act(async () => {
    const camera = tree!.root.find(n => (n.type as unknown) === "CameraCapture");
    camera.props.onCaptured({ ...photo, id: "2", uri: "file:///accessories.jpg" }); camera.props.onClose();
  });
  mocks.checkIn.mockResolvedValueOnce({ id: 7 });
  await review();
  await act(async () => submitConfirmed());
  expect((mocks.checkIn.mock.calls[0]![1] as FormData).getAll("photoCategories")).toEqual(["Damage", "Other"]);
});

it("shows eight exterior angles and only the dashboard for a motorbike", async () => {
  await mount("CheckIn", { vehicleType: "Motorbike" });
  await act(async () => button("Hình ảnh").props.onPress());
  expect(tree!.root.findAll(n => (n.type as unknown) === "Pressable" && n.props.accessibilityLabel?.startsWith("Thêm ảnh "))).toHaveLength(8);
  await act(async () => button("Đồng hồ · 1 góc").props.onPress());
  expect(tree!.root.findAll(n => (n.type as unknown) === "Pressable" && n.props.accessibilityLabel?.startsWith("Thêm ảnh "))).toHaveLength(1);
  expect(JSON.stringify(tree!.toJSON())).not.toContain("Thêm ảnh Tổng quan nội thất");
});
