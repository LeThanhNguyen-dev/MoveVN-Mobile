import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AuthResponse } from "@/features/auth/types";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
vi.mock("@/services/deviceStorage", () => ({ getItemAsync: vi.fn(async () => null), setItemAsync: vi.fn(async () => {}), deleteItemAsync: vi.fn(async () => {}) }));
vi.mock("react-native", () => ({
  View: "View", Text: "Text", Pressable: "Pressable", ScrollView: "ScrollView", Switch: "Switch", ActivityIndicator: "ActivityIndicator",
  StyleSheet: { create: (styles: unknown) => styles }, BackHandler: { addEventListener: () => ({ remove: vi.fn() }) },
}));
vi.mock("lucide-react-native", () => Object.fromEntries([
  "CalendarCheck", "Gift", "LayoutGrid", "MessageSquare", "UserRound", "ChevronRight", "CircleHelp", "FileText", "Search",
].map(name => [name, name])));
vi.mock("expo-status-bar", () => ({ StatusBar: "StatusBar" }));
vi.mock("@/components/AppText", () => ({ default: "AppText" }));
vi.mock("@/components/LanguageToggle", () => ({ default: "LanguageToggle" }));
vi.mock("@/theme/useTheme", async () => {
  const { themes } = await import("@/theme/tokens");
  return { useTheme: () => ({ theme: themes.light, mode: "light" }) };
});
vi.mock("@/theme/useLanguageStore", () => ({ initializeLanguage: vi.fn(), useLanguageStore: (selector: (s: object) => unknown) => selector({ isHydrated: true }) }));
vi.mock("@/theme/useThemeStore", () => ({ initializeTheme: vi.fn(), useThemeStore: (selector: (s: object) => unknown) => selector({ setMode: vi.fn() }) }));
vi.mock("@react-navigation/native", () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
  DefaultTheme: { colors: {} }, DarkTheme: { colors: {} }, useFocusEffect: vi.fn(),
}));
vi.mock("@react-navigation/native-stack", () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children, ...props }: { children: React.ReactNode }) => React.createElement("StackNavigator", props, children),
    Screen: ({ children, ...props }: { children?: unknown }) => React.createElement("StackScreen", { ...props, render: children }),
  }),
}));
vi.mock("@/features/auth/services/authSession", () => ({ restoreSession: vi.fn(async () => {}) }));
vi.mock("@/features/auth/screens/LoginScreen", () => ({ default: "LoginScreen" }));
vi.mock("@/features/auth/screens/RegisterScreen", () => ({ default: "RegisterScreen" }));
vi.mock("@/features/auth/screens/OwnerRegisterScreen", () => ({ default: "OwnerRegisterScreen" }));
vi.mock("@/features/auth/screens/ForgotPasswordScreen", () => ({ default: "ForgotPasswordScreen" }));
vi.mock("@/features/auth/screens/ResetPasswordScreen", () => ({ default: "ResetPasswordScreen" }));
vi.mock("@/features/auth/screens/VerifyEmailScreen", () => ({ default: "VerifyEmailScreen" }));
vi.mock("@/features/app/screens/CustomerExploreScreen", () => ({ default: "CustomerExploreScreen" }));
vi.mock("@/features/vehicles/screens/VehicleListScreen", () => ({ default: "VehicleListScreen" }));
vi.mock("@/features/vehicles/screens/VehicleDetailScreen", () => ({ default: "VehicleDetailScreen" }));
vi.mock("@/features/booking/screens/CreateBookingScreen", () => ({ default: "CreateBookingScreen" }));
vi.mock("@/features/app/screens/SupportCenterScreen", () => ({ default: "SupportCenterScreen" }));
vi.mock("@/features/cms/screens/PolicyListScreen", () => ({ default: "PolicyListScreen" }));
vi.mock("@/features/promotions/screens/CustomerPromotionsScreen", () => ({ default: "CustomerPromotionsScreen" }));
vi.mock("@/navigation/CustomerNavigator", () => ({ default: (props: { initialQuickBook?: unknown }) => {
  const [initial] = React.useState(props.initialQuickBook);
  return React.createElement("CustomerNavigator", { ...props, resumedBooking: initial });
} }));
vi.mock("@/navigation/OwnerNavigator", () => ({ default: "OwnerNavigator" }));
vi.mock("@/features/app/screens/RoleNotSupportedScreen", () => ({ default: "RoleNotSupportedScreen" }));
vi.mock("@/features/presence/usePresenceConnection", () => ({ usePresenceConnection: vi.fn() }));
vi.mock("@/features/notifications/useNotificationConnection", () => ({ useNotificationConnection: vi.fn() }));
vi.mock("@/features/notifications/usePushNotifications", () => ({ usePushNotifications: vi.fn() }));
vi.mock("@/features/chat/useChatConnection", () => ({ useChatConnection: vi.fn() }));
vi.mock("@/features/favorites/useFavoriteSession", () => ({ useFavoriteSession: vi.fn() }));
vi.mock("@/features/notifications/pushNavigation", () => ({ usePushNavigation: (selector: (s: object) => unknown) => selector({ pending: null }) }));
vi.mock("@/features/review/components/ReviewCenter", () => ({ default: "ReviewCenter" }));
vi.mock("@/features/notifications/components/NotificationCenter", () => ({ default: "NotificationCenter" }));
vi.mock("@/features/notifications/components/ToastHost", () => ({ default: "ToastHost" }));
vi.mock("@/components/appDialog/AppDialogHost", () => ({ default: "AppDialogHost" }));
vi.mock("@/features/supportTickets/SupportTicketCenter", () => ({ default: "SupportTicketCenter" }));
vi.mock("@/features/availabilityAlerts/AvailabilityAlertCenter", () => ({ default: "AvailabilityAlertCenter" }));
vi.mock("@/features/violations/ViolationCenter", () => ({ default: "ViolationCenter" }));
vi.mock("@/features/disputes/DisputeCenter", () => ({ default: "DisputeCenter" }));

import RootNavigator from "@/navigation/RootNavigator";
import AuthNavigator from "@/navigation/AuthNavigator";
import ExploreNavigator from "@/navigation/ExploreNavigator";
import GuestNavigator from "@/navigation/GuestNavigator";
import MobileBottomBar from "@/navigation/MobileBottomBar";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { useBookingTour } from "@/features/onboarding/bookingTour";
import i18n from "@/i18n";

const booking = { vehicleId: 23, startDate: "2026-12-20T09:00", endDate: "2026-12-22T09:00" };
const session: AuthResponse = {
  token: { accessToken: "test", accessTokenJti: "jti", refreshToken: "refresh", accessTokenExpiresAt: "2027-01-01", refreshTokenExpiresAt: "2027-02-01", sessionId: "test" },
  user: { userId: 7, fullName: "Test customer", email: "guest-test@example.com", roles: ["Customer"], status: "Active", isEmailVerified: true },
};
let trees: ReactTestRenderer[] = [];
async function mount(element: React.ReactElement) {
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(element); });
  trees.push(tree);
  return tree;
}
const host = (tree: ReactTestRenderer, type: string) => tree.root.find(node => (node.type as unknown) === type);
const screen = (tree: ReactTestRenderer, name: string) => tree.root.find(node => (node.type as unknown) === "StackScreen" && node.props.name === name);
async function chooseTab(tree: ReactTestRenderer, tab: string) {
  await act(async () => tree.root.findByType(MobileBottomBar).props.onChange(tab));
}

beforeEach(() => {
  useAuthStore.setState({ token: null, user: null, activeRole: null, isHydrated: true });
  useBookingTour.setState({ userId: null, step: null });
});
afterEach(async () => {
  for (const tree of trees.reverse()) await act(async () => tree.unmount());
  trees = [];
  vi.clearAllMocks();
  await i18n.changeLanguage("vi");
});

it("opens anonymous users on Guest and resets an old account's tour without mounting member centers", async () => {
  useBookingTour.setState({ userId: 99, step: "payment" });
  const tree = await mount(React.createElement(RootNavigator));
  expect(host(tree, "StackNavigator").props.initialRouteName).toBe("Guest");
  expect(useBookingTour.getState().step).toBeNull();
  expect(tree.root.findAll(node => (node.type as unknown) === "NotificationCenter")).toHaveLength(0);
});

it("keeps trips and messages in a guest explanation until the user chooses to log in", async () => {
  const login = vi.fn();
  const tree = await mount(React.createElement(GuestNavigator, { onLogin: login, onRegister: vi.fn(), onSupport: vi.fn(), onPolicies: vi.fn(), onBook: vi.fn() }));
  expect(tree.root.findByType(MobileBottomBar).props.activeKey).toBe("explore");
  await chooseTab(tree, "trips");
  expect(JSON.stringify(tree.toJSON())).toContain("Chuyến đi của bạn bắt đầu từ đây");
  await chooseTab(tree, "messages");
  expect(JSON.stringify(tree.toJSON())).toContain("Kết nối trong hành trình thuê xe");
  expect(login).not.toHaveBeenCalled();
  const button = tree.root.findAll(node => (node.type as unknown) === "Pressable" && node.findAll(child => (child.type as unknown) === "AppText" && child.children.includes("Đăng nhập")).length > 0)[0]!;
  await act(async () => button.props.onPress());
  expect(login).toHaveBeenCalledOnce();
});

it("offers public promotions, help, policies and registration from the guest shell", async () => {
  const login = vi.fn(), register = vi.fn(), support = vi.fn(), policies = vi.fn();
  const tree = await mount(React.createElement(GuestNavigator, { onLogin: login, onRegister: register, onSupport: support, onPolicies: policies, onBook: vi.fn() }));
  await chooseTab(tree, "deals");
  expect(login).not.toHaveBeenCalled();
  await act(async () => host(tree, "CustomerPromotionsScreen").props.onRequireLogin());
  expect(login).toHaveBeenCalledWith(expect.stringContaining("ưu đãi"));
  await chooseTab(tree, "account");
  for (const [text, action] of [["Tạo tài khoản", register], ["Hướng dẫn thuê xe", support], ["Chính sách & điều khoản", policies]] as const) {
    const button = tree.root.findAll(node => (node.type as unknown) === "Pressable").find(node => node.findAll(child => (child.type as unknown) === "AppText" && child.children.some(value => typeof value === "string" && value.includes(text))).length > 0)!;
    await act(async () => button.props.onPress());
    expect(action).toHaveBeenCalledOnce();
  }
  await act(async () => { await i18n.changeLanguage("en"); });
  expect(JSON.stringify(tree.toJSON())).toContain("Welcome to MoveVN");
  expect(JSON.stringify(tree.toJSON())).not.toContain("guest.account.title");
});

it("registers only public explore screens for guests and sends the exact booking to login", async () => {
  const login = vi.fn(), navigate = vi.fn();
  const tree = await mount(React.createElement(ExploreNavigator, { user: null, onAvatarPress: vi.fn(), onRequireLogin: login }));
  const names = tree.root.findAll(node => (node.type as unknown) === "StackScreen").map(node => node.props.name);
  expect(names).toEqual(["ExploreMain", "VehicleList", "VehicleDetail"]);
  const detail = await mount(screen(tree, "VehicleDetail").props.render({ navigation: { navigate }, route: { params: booking } }));
  await act(async () => host(detail, "VehicleDetailScreen").props.onBookPress(booking));
  expect(login).toHaveBeenCalledWith(booking);
  expect(navigate).not.toHaveBeenCalled();
});

it("keeps authenticated booking navigation available", async () => {
  const navigate = vi.fn(), onBookingCreated = vi.fn();
  const tree = await mount(React.createElement(ExploreNavigator, { user: session.user, onAvatarPress: vi.fn(), onBookingCreated }));
  expect(screen(tree, "CreateBooking")).toBeDefined();
  const detail = await mount(screen(tree, "VehicleDetail").props.render({ navigation: { navigate }, route: { params: booking } }));
  await act(async () => host(detail, "VehicleDetailScreen").props.onBookPress(booking));
  expect(navigate).toHaveBeenCalledWith("CreateBooking", booking);
  const checkout = await mount(screen(tree, "CreateBooking").props.render({ navigation: { navigate }, route: { params: booking } }));
  await act(async () => host(checkout, "CreateBookingScreen").props.onCreated(42));
  expect(onBookingCreated).toHaveBeenCalledExactlyOnceWith(42);
});

it("requests login only after booking and clears the saved intent when returning to Guest", async () => {
  const requested = vi.fn(), navigate = vi.fn();
  const tree = await mount(React.createElement(AuthNavigator, { onBookingRequested: requested }));
  const guest = await mount(screen(tree, "Guest").props.render({ navigation: { navigate } }));
  await act(async () => guest.root.findByType(GuestNavigator).props.onBook(booking));
  expect(requested).toHaveBeenLastCalledWith(booking);
  expect(navigate).toHaveBeenCalledWith("Login", { notice: expect.stringContaining("thời gian thuê") });
  await act(async () => screen(tree, "Guest").props.listeners.focus());
  expect(requested).toHaveBeenLastCalledWith(null);
});

it("hands the selected vehicle and dates to the customer flow once and clears them before the next session", async () => {
  const tree = await mount(React.createElement(RootNavigator));
  await act(async () => tree.root.findByType(AuthNavigator).props.onBookingRequested(booking));
  await act(async () => useAuthStore.setState({ ...session, activeRole: "Customer" }));
  expect(host(tree, "CustomerNavigator").props.resumedBooking).toEqual({ vehicleId: 23, startAt: booking.startDate, endAt: booking.endDate });
  await act(async () => useAuthStore.setState({ token: null, user: null, activeRole: null }));
  await act(async () => useAuthStore.setState({ ...session, activeRole: "Customer" }));
  expect(host(tree, "CustomerNavigator").props.resumedBooking).toBeNull();
});

it("continues a guest booking as Customer when the signed-in account also has Owner access", async () => {
  const tree = await mount(React.createElement(RootNavigator));
  await act(async () => tree.root.findByType(AuthNavigator).props.onBookingRequested(booking));
  await act(async () => useAuthStore.setState({ token: session.token, user: { ...session.user, roles: ["Owner", "Customer"] }, activeRole: "Owner" }));
  expect(useAuthStore.getState().activeRole).toBe("Customer");
  expect(host(tree, "CustomerNavigator").props.resumedBooking?.vehicleId).toBe(23);
  expect(tree.root.findAll(node => (node.type as unknown) === "OwnerNavigator")).toHaveLength(0);
});
