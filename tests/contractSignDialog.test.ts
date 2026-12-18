import { createElement } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, TextInput } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { expect, it, vi } from "vitest";
import ContractSignDialog from "@/features/contracts/components/ContractSignDialog";
import type { ContractSummary } from "@/features/contracts/types";
import { verifySignOtp } from "@/features/contracts/contractService";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
vi.mock("react-native", () => ({
  KeyboardAvoidingView: "KeyboardAvoidingView", Modal: "Modal", ScrollView: "ScrollView",
  Text: "Text", View: "View", TextInput: "TextInput", Pressable: "Pressable",
  ActivityIndicator: "ActivityIndicator", StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaProvider: "SafeAreaProvider", SafeAreaView: "SafeAreaView" }));
vi.mock("@/components/AppText", () => ({ default: "Text" }));
vi.mock("@/theme/useTheme", async () => {
  const { themes } = await import("@/theme/tokens");
  return { useTheme: () => ({ theme: themes.light, mode: "light" }) };
});
vi.mock("@/features/contracts/contractService", () => ({ verifySignOtp: vi.fn() }));
vi.mock("@/features/contracts/signOtp", () => ({ hasUnexpiredSignOtp: async () => true, clearSignOtp: vi.fn() }));
vi.mock("@/components/appDialog/dialogStore", () => ({ showAppAlert: vi.fn() }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: vi.fn() }));

it("keeps signing actions outside the scrollable OTP form and inside the keyboard-safe area", async () => {
  const contract = { id: 17, status: "PendingSigning" } as ContractSummary;
  const onSigned = vi.fn();
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(createElement(ContractSignDialog, { contract, userId: 40, onClose: vi.fn(), onSigned }));
  });
  try {
    const area = tree.root.findByType(KeyboardAvoidingView);
    const form = area.findByType(ScrollView);
    expect(form.props.keyboardShouldPersistTaps).toBe("handled");
    expect(form.findAllByType(Pressable)).toHaveLength(0);
    const digits = form.findAllByType(TextInput);
    expect(digits).toHaveLength(6);
    await act(async () => digits[0]!.props.onChangeText("123456"));
    const confirm = area.findAllByType(Pressable)[1]!;
    await act(async () => confirm.props.onPress());
    expect(verifySignOtp).toHaveBeenCalledWith(17, "123456");
    expect(onSigned).toHaveBeenCalledWith(contract);
  } finally {
    await act(async () => tree.unmount());
  }
});
