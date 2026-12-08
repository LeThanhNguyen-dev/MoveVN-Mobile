import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.stubGlobal("React", React);
vi.mock("@/services/deviceStorage", () => ({ getItemAsync: vi.fn(async () => null), setItemAsync: vi.fn(async () => {}), deleteItemAsync: vi.fn(async () => {}) }));
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

const mocks = vi.hoisted(() => ({
  createApplication: vi.fn(),
  getMyApplication: vi.fn(),
  submitApplication: vi.fn(),
  updateBankInfo: vi.fn(),
  uploadNationalId: vi.fn(),
  refreshAuthSession: vi.fn(),
  setActiveRole: vi.fn(),
  translate: (key: string) => key,
}));

vi.mock("@/features/owner/services/ownerService", () => ({ ...mocks }));
vi.mock("@/features/auth/hooks/useAuth", () => ({ useAuthStore: { getState: () => ({ setActiveRole: mocks.setActiveRole }) } }));
vi.mock("@/features/owner/screens/OwnerCccdVerificationScreen", () => ({ default: "OwnerCccdVerificationScreen" }));
vi.mock("@/features/driverLicenses/screens/DriverLicenseScreen", () => ({ default: "DriverLicenseScreen" }));
vi.mock("@/services/apiClient", () => ({ refreshAuthSession: mocks.refreshAuthSession }));
vi.mock("@/components/AppText", () => ({ default: ({ children }: { children: React.ReactNode }) => React.createElement("Text", null, children) }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: {
  brand: "#126e82", text: "#16252b", muted: "#607078", faint: "#87949a", border: "#d6dfe2",
  success: "#24734f", successSoft: "#e7f4ec", brandSoft: "#e8f3f5", danger: "#b33a3a",
  dangerSoft: "#f9eaea", surfaceAlt: "#f3f6f7", brandBorder: "#a8ccd2", onBrand: "#ffffff",
} }) }));
vi.mock("@/features/driverLicenses/driverLicenseDisplay", () => ({ driverLicenseStatusLabel: {} }));
vi.mock("@/features/pin/components/MaskedDocumentValue", () => ({ default: () => null }));
vi.mock("@/utils/documentImage", () => ({ prepareDocumentImage: vi.fn() }));
vi.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: vi.fn(), requestMediaLibraryPermissionsAsync: vi.fn(),
  launchCameraAsync: vi.fn(), launchImageLibraryAsync: vi.fn(), MediaTypeOptions: { Images: "Images" },
}));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: mocks.translate }) }));
vi.mock("react-native", () => ({
  View: "View", Text: "Text", TextInput: "TextInput", Pressable: "Pressable", ScrollView: "ScrollView",
  ActivityIndicator: "ActivityIndicator", Image: "Image", StyleSheet: { create: (styles: unknown) => styles },
}));
vi.mock("lucide-react-native", () => Object.fromEntries(
  ["AlertTriangle", "ArrowLeft", "ArrowRight", "Camera", "CheckCircle2", "Circle", "CreditCard", "FileBadge", "IdCard", "Clock", "ImagePlus", "RefreshCw"].map((name) => [name, name]),
));

import OwnerVerificationScreen from "@/features/owner/screens/OwnerVerificationScreen";

const application = {
  id: 12,
  status: "WaitingBankInfo",
  nationalIdVerified: true,
  bankInfoCompleted: false,
  isOwner: false,
  nextStep: "BankInfo" as const,
  bankName: "",
  bankAccountNumber: "",
  bankAccountHolderName: "",
  createdAt: "2026-01-01T00:00:00Z",
};
let tree: ReactTestRenderer | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getMyApplication.mockResolvedValue({ ...application });
  mocks.createApplication.mockResolvedValue({ id: 12, status: "WaitingBankInfo", nextStep: "BankInfo" });
  mocks.updateBankInfo.mockResolvedValue({ ...application, status: "ReadyToSubmit", bankInfoCompleted: true });
  mocks.submitApplication.mockResolvedValue({ status: "Approved", isOwner: true, requiresTokenRefresh: true, nextStep: "OwnerDashboard" });
  mocks.refreshAuthSession.mockResolvedValue({ user: { roles: ["Customer", "Owner"] } });
});

afterEach(async () => {
  if (tree) await act(async () => tree!.unmount());
  tree = undefined;
});

async function mount(onBack = vi.fn()) {
  await act(async () => { tree = create(React.createElement(OwnerVerificationScreen, { onBack })); });
  return onBack;
}

function pressableWithText(key: string) {
  return tree!.root.findAll((node) => node.type as unknown === "Pressable")
    .find((node) => node.findAll((child) => child.type as unknown === "Text")
      .some((child) => child.children.join("").includes(key)));
}

it("opens the shared wallet bank setup from the verification overview", async () => {
  const onOpenWalletBank = vi.fn();
  await act(async () => { tree = create(React.createElement(OwnerVerificationScreen, { onBack: vi.fn(), onOpenWalletBank })); });
  await act(async () => pressableWithText("setupBank")!.props.onPress());
  expect(onOpenWalletBank).toHaveBeenCalledOnce();
  expect(pressableWithText("upgradeOwner")).toBeUndefined();
});

it("refreshes Owner access after all verification requirements are complete", async () => {
  mocks.getMyApplication.mockResolvedValue({ ...application, bankInfoCompleted: true, driverLicenseVerified: true, emailVerified: true });
  const onOwnerUpgraded = vi.fn();
  const onBack = vi.fn();
  await act(async () => { tree = create(React.createElement(OwnerVerificationScreen, { onBack, onOwnerUpgraded })); });
  await act(async () => { await pressableWithText("upgradeOwner")!.props.onPress(); });
  expect(mocks.submitApplication).toHaveBeenCalledTimes(1);
  expect(mocks.refreshAuthSession).toHaveBeenCalledTimes(1);
  expect(mocks.setActiveRole).toHaveBeenCalledWith("Owner");
  expect(onOwnerUpgraded).toHaveBeenCalledOnce();
  expect(onBack).not.toHaveBeenCalled();
});

it("does not offer the upgrade action before CCCD verification", async () => {
  mocks.getMyApplication.mockResolvedValue({ ...application, nationalIdVerified: false });
  await mount();
  expect(pressableWithText("upgradeOwner")).toBeUndefined();
  expect(mocks.submitApplication).not.toHaveBeenCalled();
});
