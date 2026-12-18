import { createElement } from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import PinSetupModal from "@/features/pin/components/PinSetupModal";
import { requestSetupPinOtp, setupPin } from "@/features/pin/services/pinService";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock("react-native", () => ({
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Modal: "Modal",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  TextInput: "TextInput",
  View: "View",
  StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock("react-native-safe-area-context", () => ({ SafeAreaProvider: "SafeAreaProvider", SafeAreaView: "SafeAreaView" }));
vi.mock("lucide-react-native", () => ({ Eye: "Eye", EyeOff: "EyeOff", ShieldCheck: "ShieldCheck" }));
vi.mock("@/components/AppText", () => ({ default: "Text" }));
vi.mock("@/theme/useTheme", async () => {
  const { themes } = await import("@/theme/tokens");
  return { useTheme: () => ({ theme: themes.light }) };
});
vi.mock("@/features/auth/hooks/useAuth", () => ({ getAuthUser: () => ({ email: "tester@example.test" }) }));
vi.mock("@/features/auth/services/authService", () => ({ AppApiError: class extends Error {} }));
vi.mock("@/features/pin/services/pinService", () => ({
  requestSetupPinOtp: vi.fn(async () => undefined),
  setupPin: vi.fn(async () => undefined),
}));

let tree: ReactTestRenderer | undefined;

afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = undefined;
  vi.clearAllMocks();
});

const nativeNodes = (root: ReactTestInstance, name: string) => root.findAll((node) => node.type === name);

function button(root: ReactTestInstance, label: string) {
  const text = i18n.t(label);
  return nativeNodes(root, "Pressable").find((node) => nativeNodes(node, "Text").some((child) => child.children.includes(text)));
}

it("keeps the PIN confirmation action below the scrollable form while retaining secure input", async () => {
  const onSetupDone = vi.fn(async () => ({ ok: true }));
  await act(async () => {
    tree = create(createElement(PinSetupModal, { documentType: "CCCD", visible: true, onClose: vi.fn(), onSetupDone }));
  });

  const root = tree!.root;
  const [keyboardArea] = nativeNodes(root, "KeyboardAvoidingView");
  expect(keyboardArea?.props.behavior).toBe("padding");
  const [form] = nativeNodes(keyboardArea!, "ScrollView");
  expect(form?.props.keyboardShouldPersistTaps).toBe("handled");

  await act(async () => button(root, "accountSecurity:pin.forgot.sendOtp")!.props.onPress());
  expect(requestSetupPinOtp).toHaveBeenCalledOnce();
  await act(async () => nativeNodes(form!, "TextInput")[0]!.props.onChangeText("482619"));
  await act(async () => button(root, "accountSecurity:pin.setup.continue")!.props.onPress());

  const pinDigits = nativeNodes(form!, "TextInput");
  expect(pinDigits).toHaveLength(12);
  expect(pinDigits.every((digit) => digit.props.secureTextEntry && digit.props.keyboardType === "number-pad")).toBe(true);
  expect(button(form!, "accountSecurity:pin.setup.confirmSubmit")).toBeUndefined();
  expect(button(keyboardArea!, "accountSecurity:pin.setup.confirmSubmit")?.props.disabled).toBe(true);

  await act(async () => pinDigits[0]!.props.onChangeText("157408"));
  await act(async () => pinDigits[6]!.props.onChangeText("157408"));
  const confirm = button(keyboardArea!, "accountSecurity:pin.setup.confirmSubmit");
  expect(confirm?.props.disabled).toBe(false);
  await act(async () => confirm!.props.onPress());

  expect(setupPin).toHaveBeenCalledExactlyOnceWith({ pinCode: "157408", otp: "482619" });
  expect(onSetupDone).toHaveBeenCalledExactlyOnceWith("157408");
});
