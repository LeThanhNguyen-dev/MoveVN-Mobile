import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ promotions: vi.fn(), navigate: vi.fn() }));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", ScrollView: "ScrollView", ActivityIndicator: "ActivityIndicator", StyleSheet: { create: (s: unknown) => s } }));
vi.mock("lucide-react-native", () => ({ Sparkles: "Sparkles", LockKeyhole: "LockKeyhole", Mail: "Mail" }));
vi.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: mocks.navigate }) }));
vi.mock("@/theme/useTheme", async () => {
  const { themes } = await import("@/theme/tokens");
  return { useTheme: () => ({ theme: themes.light }) };
});
vi.mock("@/components/AppText", () => ({ default: "AppText" }));
vi.mock("@/features/promotions/services/promotionService", () => ({ getActivePromotions: mocks.promotions }));
vi.mock("@/features/vouchers/components/DealsFilterBar", () => ({ default: "DealsFilterBar" }));
vi.mock("@/features/vouchers/components/DealsSegmentedNav", () => ({ default: "DealsSegmentedNav" }));
vi.mock("@/features/vouchers/components/PromotionDetailSheet", () => ({ default: "PromotionDetailSheet" }));
vi.mock("@/features/vouchers/components/VoucherTicketCard", () => ({ default: "VoucherTicketCard" }));
vi.mock("@/features/auth/components/AuthControls", () => ({ AuthButton: "AuthButton", AuthField: "AuthField", AuthNotice: "AuthNotice" }));
vi.mock("@/features/auth/components/AuthScreenHeader", () => ({ AuthScreenHeader: "AuthScreenHeader" }));
vi.mock("@/features/auth/components/AuthScreenLayout", () => ({ AuthScreenLayout: ({ children }: { children: React.ReactNode }) => children }));
vi.mock("@/features/auth/services/authSession", () => ({ completeSignIn: vi.fn() }));
vi.mock("@/features/auth/services/authService", () => ({ login: vi.fn() }));
vi.mock("@/features/auth/services/googleAuth", () => ({ signInWithGoogle: vi.fn() }));
vi.mock("@/features/auth/utils/authErrors", () => ({ getFriendlyAuthError: vi.fn() }));

import CustomerPromotionsScreen from "@/features/promotions/screens/CustomerPromotionsScreen";
import LoginScreen from "@/features/auth/screens/LoginScreen";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "@/navigation/types";

let tree: ReactTestRenderer | undefined;
afterEach(async () => {
  if (tree) await act(async () => tree!.unmount());
  tree = undefined;
  vi.clearAllMocks();
});
const host = (name: string) => tree!.root.find(node => (node.type as unknown) === name);
const offer = {
  id: 18, code: "WELCOME", name: "Ưu đãi cho chuyến đầu", discountType: "Fixed", discountValue: 50000,
  vehicleType: "All", startAt: "2026-01-01T00:00:00", maxUsageCount: 100, usageCount: 2,
};

it("loads and previews public offers without entering voucher hunt, then asks for login on claim", async () => {
  const login = vi.fn();
  mocks.promotions.mockResolvedValue([offer]);
  await act(async () => { tree = create(React.createElement(CustomerPromotionsScreen, { onRequireLogin: login })); });
  expect(mocks.promotions).toHaveBeenCalledOnce();
  expect(login).not.toHaveBeenCalled();
  expect(tree!.root.findAll(node => (node.type as unknown) === "DealsSegmentedNav")).toHaveLength(0);
  expect(JSON.stringify(tree!.toJSON())).toContain("Ưu đãi đang áp dụng");
  await act(async () => host("VoucherTicketCard").props.onOpenDetail());
  expect(host("PromotionDetailSheet").props.slide.promotionId).toBe(18);
  await act(async () => host("PromotionDetailSheet").props.onCta(18));
  expect(login).toHaveBeenCalledOnce();
  expect(mocks.navigate).not.toHaveBeenCalled();
});

it("lets a guest retry loading offers after a network failure", async () => {
  mocks.promotions.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce([offer]);
  await act(async () => { tree = create(React.createElement(CustomerPromotionsScreen, { onRequireLogin: vi.fn() })); });
  expect(JSON.stringify(tree!.toJSON())).toContain("Chưa tải được ưu đãi");
  const retry = tree!.root.findAll(node => (node.type as unknown) === "Pressable" && node.findAll(child => (child.type as unknown) === "AppText" && child.children.includes("Thử lại")).length > 0)[0]!;
  await act(async () => retry.props.onPress());
  expect(mocks.promotions).toHaveBeenCalledTimes(2);
  expect(host("VoucherTicketCard").props.data.code).toBe("WELCOME");
});

it("gates the empty-offers link instead of navigating a guest to the private voucher wallet", async () => {
  const login = vi.fn();
  mocks.promotions.mockResolvedValue([]);
  await act(async () => { tree = create(React.createElement(CustomerPromotionsScreen, { onRequireLogin: login })); });
  const link = tree!.root.findAll(node => (node.type as unknown) === "Pressable")[0]!;
  await act(async () => link.props.onPress());
  expect(login).toHaveBeenCalledOnce();
  expect(mocks.navigate).not.toHaveBeenCalled();
});

it("returns from login to the existing Guest route for both the back arrow and browse link", async () => {
  const popTo = vi.fn();
  const props = { navigation: { popTo }, route: { key: "login", name: "Login", params: { notice: "Tiếp tục đặt xe" } } } as unknown as NativeStackScreenProps<AuthStackParamList, "Login">;
  await act(async () => { tree = create(React.createElement(LoginScreen, props)); });
  await act(async () => host("AuthScreenHeader").props.onBack());
  const browse = tree!.root.findAll(node => (node.type as unknown) === "Pressable" && node.findAll(child => (child.type as unknown) === "AppText" && child.children.includes("Tiếp tục khám phá xe")).length > 0)[0]!;
  await act(async () => browse.props.onPress());
  expect(popTo.mock.calls).toEqual([["Guest"], ["Guest"]]);
});
