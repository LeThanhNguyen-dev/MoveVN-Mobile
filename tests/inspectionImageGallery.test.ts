import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { themes } from "@/theme/tokens";
import { groupInspectionPhotos, inspectionCaptureCategories } from "@/features/booking/inspectionPhotoGroups";
import type { InspectionReportResponse, CheckInOutImageResponse } from "@/features/booking/types";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const themeState = vi.hoisted(() => ({ mode: "light" as "light" | "dark" }));
vi.mock("react-native", () => ({ Image: "Image", Modal: "Modal", Pressable: "Pressable", ScrollView: "ScrollView", Text: "Text", View: "View", ActivityIndicator: "ActivityIndicator", StyleSheet: { create: (styles: unknown) => styles } }));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaView: "SafeAreaView" }));
vi.mock("lucide-react-native", () => Object.fromEntries(["Camera", "Columns2", "ClipboardCheck", "Fuel", "Gauge", "ShieldCheck", "TriangleAlert", "ArrowLeft", "Check", "ChevronDown", "ChevronLeft", "ChevronRight", "ImageOff", "Maximize2", "X"].map(name => [name, name])));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes[themeState.mode], mode: themeState.mode }) }));
vi.mock("@/features/booking/components/CheckoutSummary", () => ({ default: "CheckoutSummary" }));
vi.mock("@/features/booking/components/InspectionFinancialSummary", () => ({ default: "InspectionFinancialSummary" }));
vi.mock("@/features/booking/components/InspectionPdfButton", () => ({ default: "InspectionPdfButton" }));
vi.mock("@/features/booking/components/InspectionAngleIllustration", () => ({ default: "GuideArt" }));
vi.mock("@/features/vehicles/services/publicVehicleService", () => ({ getPublicVehicleImages: async () => [] }));
import InspectionImageGallery from "@/features/booking/components/InspectionImageGallery";
import InspectionReportCard from "@/features/booking/components/InspectionReportCard";
import InspectionComparison from "@/features/booking/components/InspectionComparison";

const images = [
  { id: 1, imageUrl: "https://example.invalid/dashboard.jpg", photoCategory: "Dashboard" },
  { id: 2, imageUrl: "https://example.invalid/rear.jpg", photoCategory: "Rear" },
  { id: 3, imageUrl: "https://example.invalid/damage.jpg", photoCategory: "Damage" },
  { id: 4, imageUrl: "https://example.invalid/legacy.jpg" },
  { id: 5, imageUrl: "https://example.invalid/front.jpg", photoCategory: "Front" },
] as CheckInOutImageResponse[];
let tree: ReactTestRenderer;
beforeEach(() => { themeState.mode = "light"; });
afterEach(async () => { if (tree) await act(async () => tree.unmount()); await i18n.changeLanguage("vi"); });

it.each(["CheckIn", "CheckOut"])("groups and captions photos in the shared %s report", async type => {
  const report = { id: 1, type, createdAt: "2026-12-04T00:00:00Z", images } as InspectionReportResponse;
  await act(async () => { tree = create(React.createElement(InspectionReportCard, { report })); });
  const gallery = tree.root.findByType(InspectionImageGallery);
  const output = JSON.stringify(gallery.findAllByType("Text" as never).map(node => node.props.children));
  for (const label of ["Bên ngoài", "Bên trong / đồng hồ", "Ảnh bổ sung / hư hỏng", "Chưa phân loại", "Phía sau", "Đồng hồ"]) expect(output).toContain(label);
  expect(gallery.findAllByType("Image" as never)).toHaveLength(images.length);
});

it("opens the selected group photo and navigates with the correct angle and image", async () => {
  await act(async () => { tree = create(React.createElement(InspectionImageGallery, { images })); });
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Xem ảnh biên bản 1 · Phía sau" }).props.onPress());
  let modal = tree.root.findByType("Modal" as never);
  expect(modal.findByType("Image" as never).props.source.uri).toBe(images[1]!.imageUrl);
  const next = modal.findAllByType("Pressable" as never).find(node => node.findAllByType("Text" as never).some(text => text.props.children === "Ảnh sau"))!;
  await act(async () => next.props.onPress());
  modal = tree.root.findByType("Modal" as never);
  expect(modal.findByType("Image" as never).props.source.uri).toBe(images[4]!.imageUrl);
  expect(modal.findByType("Image" as never).props.accessibilityLabel).toBe("Phía trước");
});

it("retains repeated, unknown and legacy photos and offers the right angles for each vehicle type", () => {
  const photos = [...images, { ...images[2]!, id: 6 }, { id: 7, imageUrl: "unknown", photoCategory: "Unknown" }];
  const groups = groupInspectionPhotos(photos);
  expect(groups.flatMap(group => group.photos)).toHaveLength(7);
  expect(groups.find(group => group.key === "unclassified")!.photos).toHaveLength(2);
  expect(inspectionCaptureCategories("Car", "inside")).toEqual(["Dashboard", "Interior"]);
  expect(inspectionCaptureCategories("Motorbike", "inside")).toEqual(["Dashboard"]);
});

const pickup = [
  { id: 10, imageUrl: "https://example.invalid/pickup-rear.jpg", photoCategory: "Rear" },
  { id: 11, imageUrl: "https://example.invalid/pickup-front.jpg", photoCategory: "Front" },
  { id: 12, imageUrl: "https://example.invalid/pickup-front-detail.jpg", photoCategory: "Front" },
  { id: 13, imageUrl: "https://example.invalid/pickup-legacy.jpg" },
] as CheckInOutImageResponse[];
const returned = [
  { id: 20, imageUrl: "https://example.invalid/return-front.jpg", photoCategory: "Front" },
  { id: 21, imageUrl: "https://example.invalid/return-front-detail.jpg", photoCategory: "Front" },
  { id: 22, imageUrl: "https://example.invalid/return-front-closeup.jpg", photoCategory: "Front" },
  { id: 23, imageUrl: "https://example.invalid/return-damage.jpg", photoCategory: "Damage" },
] as CheckInOutImageResponse[];

async function mountCheckout(before = pickup, after = returned) {
  await act(async () => { tree = create(React.createElement(InspectionReportCard, {
    report: { id: 2, type: "CheckOut", version: 1, createdAt: "2026-12-04T00:00:00Z", images: after } as InspectionReportResponse,
    checkInReport: { id: 1, type: "CheckIn", images: before } as InspectionReportResponse,
  })); });
}

it("shows one checkout photo view at a time and exposes the active tab", async () => {
  await mountCheckout();
  expect(tree.root.findAllByType(InspectionImageGallery)).toHaveLength(1);
  expect(tree.root.findAllByType(InspectionComparison)).toHaveLength(0);
  expect(tree.root.findByProps({ accessibilityLabel: "Ảnh trả xe" }).props.accessibilityState.selected).toBe(true);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Đối chiếu nhận / trả" }).props.onPress());
  expect(tree.root.findAllByType(InspectionImageGallery)).toHaveLength(0);
  expect(tree.root.findAllByType(InspectionComparison)).toHaveLength(1);
  expect(tree.root.findAllByType("Image" as never)).toHaveLength(2);
  expect(tree.root.findByProps({ accessibilityLabel: "Đối chiếu nhận / trả" }).props.accessibilityState.selected).toBe(true);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Ảnh trả xe" }).props.onPress());
  expect(tree.root.findAllByType(InspectionImageGallery)).toHaveLength(1);
  expect(tree.root.findAllByType(InspectionComparison)).toHaveLength(0);
});

it("navigates every same-angle photo independently and keeps the enlarged photo in sync", async () => {
  await mountCheckout();
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Đối chiếu nhận / trả" }).props.onPress());
  const comparison = () => tree.root.findByType(InspectionComparison);
  expect(comparison().findAllByType("Image" as never).map(node => node.props.source.uri)).toEqual([pickup[1]!.imageUrl, returned[0]!.imageUrl]);
  expect(tree.root.findByProps({ accessibilityLabel: "Ảnh trước · Khi nhận xe" }).props.disabled).toBe(true);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Ảnh sau · Khi nhận xe" }).props.onPress());
  expect(tree.root.findByProps({ accessibilityLabel: "Ảnh sau · Khi nhận xe" }).props.disabled).toBe(true);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Ảnh sau · Khi trả xe" }).props.onPress());
  expect(comparison().findAllByType("Image" as never).map(node => node.props.source.uri)).toEqual([pickup[2]!.imageUrl, returned[1]!.imageUrl]);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Xem ảnh lớn · Khi trả xe · Phía trước" }).props.onPress());
  let modal = tree.root.findByType("Modal" as never);
  expect(modal.findByType("Image" as never).props.source.uri).toBe(returned[1]!.imageUrl);
  expect(modal.findByType("Image" as never).props.resizeMode).toBe("contain");
  await act(async () => modal.findByProps({ accessibilityLabel: "Ảnh sau · Khi trả xe" }).props.onPress());
  modal = tree.root.findByType("Modal" as never);
  expect(modal.findByType("Image" as never).props.source.uri).toBe(returned[2]!.imageUrl);
  await act(async () => modal.props.onRequestClose());
  expect(comparison().findAllByType("Image" as never).map(node => node.props.source.uri)).toEqual([pickup[2]!.imageUrl, returned[2]!.imageUrl]);
});

it("selects matching angles from the sheet, resets photo positions and preserves missing and legacy photos", async () => {
  await mountCheckout();
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Đối chiếu nhận / trả" }).props.onPress());
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Ảnh sau · Khi nhận xe" }).props.onPress());
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Chọn góc chụp" }).props.onPress());
  let modal = tree.root.findByType("Modal" as never);
  expect(modal.findByProps({ accessibilityLabel: "Phía trước" }).props.accessibilityState.checked).toBe(true);
  await act(async () => modal.findByProps({ accessibilityLabel: "Phía sau" }).props.onPress());
  expect(tree.root.findAllByType("Modal" as never)).toHaveLength(0);
  expect(tree.root.findByType("Image" as never).props.source.uri).toBe(pickup[0]!.imageUrl);
  expect(JSON.stringify(tree.toJSON())).toContain("Chưa có ảnh góc này");
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Chọn góc chụp" }).props.onPress());
  await act(async () => tree.root.findByType("Modal" as never).findByProps({ accessibilityLabel: "Chưa phân loại" }).props.onPress());
  expect(tree.root.findByType("Image" as never).props.source.uri).toBe(pickup[3]!.imageUrl);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Chọn góc chụp" }).props.onPress());
  await act(async () => tree.root.findByType("Modal" as never).findByProps({ accessibilityLabel: "Phía trước" }).props.onPress());
  expect(tree.root.findAllByType("Image" as never)[0]!.props.source.uri).toBe(pickup[1]!.imageUrl);
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Chọn góc chụp" }).props.onPress());
  modal = tree.root.findByType("Modal" as never);
  await act(async () => modal.props.onRequestClose());
  expect(tree.root.findAllByType("Modal" as never)).toHaveLength(0);
});

it("keeps portrait and landscape thumbnails in equal frames without cropping", async () => {
  await act(async () => { tree = create(React.createElement(InspectionImageGallery, { images })); });
  const first = () => tree.root.findAllByType("Image" as never)[0]!;
  expect(first().props.resizeMode).toBe("contain");
  await act(async () => first().props.onLoad({ nativeEvent: { source: { width: 800, height: 1200 } } }));
  expect(first().props.style.aspectRatio).toBe(4 / 3);
  await act(async () => first().props.onLoad({ nativeEvent: { source: { width: 1200, height: 800 } } }));
  expect(first().props.style.aspectRatio).toBe(4 / 3);
});

it("shows a simple gallery without pickup photos and an empty state without return photos", async () => {
  await mountCheckout([]);
  expect(tree.root.findAllByProps({ accessibilityRole: "tab" })).toHaveLength(0);
  expect(tree.root.findAllByType(InspectionImageGallery)).toHaveLength(1);
  await act(async () => tree.unmount());
  await mountCheckout([], []);
  expect(JSON.stringify(tree.toJSON())).toContain("Biên bản chưa có ảnh đính kèm.");
  expect(tree.root.findAllByType(InspectionImageGallery)).toHaveLength(0);
  expect(tree.root.findAllByType(InspectionComparison)).toHaveLength(0);
});

it.each(["light", "dark"] as const)("supports English photo controls with the %s theme", async mode => {
  themeState.mode = mode;
  await i18n.changeLanguage("en");
  await mountCheckout();
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Compare pickup / return" }).props.onPress());
  await act(async () => tree.root.findByProps({ accessibilityLabel: "Choose camera angle" }).props.onPress());
  await act(async () => tree.root.findByType("Modal" as never).findByProps({ accessibilityLabel: "Damage details" }).props.onPress());
  expect(tree.root.findByType("Image" as never).props.source.uri).toBe(returned[3]!.imageUrl);
  const output = JSON.stringify(tree.toJSON());
  expect(output).toContain("No photo for this angle");
  expect(output).toContain(themes[mode].surface);
  expect(output).not.toContain("inspection.comparison.");
});
