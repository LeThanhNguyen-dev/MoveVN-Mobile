import { createElement, type ComponentProps } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
import CreateBookingScreen from "@/features/booking/screens/CreateBookingScreen";
import { createBooking } from "@/features/booking/bookingService";
import type { BookingResponse } from "@/features/booking/types";
import { showToast } from "@/features/notifications/toastStore";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
vi.mock("react-native", () => ({
  ActivityIndicator: "ActivityIndicator",
  KeyboardAvoidingView: "KeyboardAvoidingView",
  Modal: "Modal",
  Platform: { OS: "android" },
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  StyleSheet: { create: (styles: unknown) => styles },
  View: "View",
}));
vi.mock("lucide-react-native", () => ({ ChevronLeft: "ChevronLeft", ShieldCheck: "ShieldCheck" }));
vi.mock("@/components/AppText", () => ({ default: "Text" }));
vi.mock("@/theme/useTheme", async () => {
  const { themes } = await import("@/theme/tokens");
  return { useTheme: () => ({ theme: themes.light }) };
});
vi.mock("@/features/vehicles/services/publicVehicleService", () => ({
  getPublicVehicleById: vi.fn(async () => ({ address: "Địa điểm nhận xe", latitude: 16.05, longitude: 108.2, pricePerDay: 150000 })),
  getVehicleAvailability: vi.fn(async () => ({ busyPeriods: [] })),
  getDeliveryConfig: vi.fn(async () => ({ freeKm: 5, perKm: 10000, maxKm: 50 })),
  createPricingQuote: vi.fn(async () => null),
}));
vi.mock("@/features/booking/bookingService", () => ({ createBooking: vi.fn() }));
vi.mock("@/features/notifications/toastStore", () => ({ showToast: vi.fn() }));
vi.mock("@/features/promotions/services/promotionService", () => ({ validatePromotion: vi.fn() }));
vi.mock("@/features/voucherClaims/services/voucherClaimService", () => ({ getEligibleVouchersForBooking: vi.fn() }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (err: Error) => err.message }));
vi.mock("@/features/driverLicenses/services/driverLicenseService", () => ({ getMyDriverLicense: vi.fn(async () => null) }));
vi.mock("@/features/onboarding/bookingTour", () => {
  const state = { step: null };
  return { useBookingTour: Object.assign((selector: (s: typeof state) => unknown) => selector(state), { getState: () => state }) };
});
vi.mock("@/features/vehicles/components/RentalPeriodSheet", () => ({ default: "RentalPeriodSheet" }));
vi.mock("@/features/booking/components/createBooking/CheckoutHandoverCard", () => ({ default: "CheckoutHandoverCard" }));
vi.mock("@/features/booking/components/createBooking/CheckoutPaymentCard", () => ({ default: "CheckoutPaymentCard" }));
vi.mock("@/features/booking/components/createBooking/CheckoutSubmitDock", () => ({ default: "CheckoutSubmitDock" }));
vi.mock("@/features/booking/components/createBooking/CheckoutTripCard", () => ({ default: "CheckoutTripCard" }));
vi.mock("@/features/booking/components/createBooking/CheckoutVoucherSheet", () => ({ default: "CheckoutVoucherSheet" }));
vi.mock("@/features/onboarding/components/TourOverlay", () => ({ default: "TourOverlay" }));
vi.mock("@/features/driverLicenses/components/LicenseExpiryNotice", () => ({ default: "LicenseExpiryNotice" }));
vi.mock("@/features/driverLicenses/screens/DriverLicenseScreen", () => ({ default: "DriverLicenseScreen" }));

const created = { id: 42, bookingCode: "BK-DEMO-42" } as BookingResponse;
let tree: ReactTestRenderer | undefined;
const submitDock = () => tree!.root.find((node) => (node.type as unknown) === "CheckoutSubmitDock");

async function render() {
  type ScreenProps = ComponentProps<typeof CreateBookingScreen>;
  const route: ScreenProps["route"] = {
    key: "checkout",
    name: "CreateBooking",
    params: { vehicleId: 7, startDate: "2030-01-04T02:00:00Z", endDate: "2030-01-05T02:00:00Z" },
  };
  const onCreated = vi.fn();
  await act(async () => {
    tree = create(createElement(CreateBookingScreen, { route, navigation: { goBack: vi.fn() }, onCreated }));
  });
  return onCreated;
}

afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = undefined;
  vi.resetAllMocks();
});

it("opens the created booking immediately and ignores repeated submit taps", async () => {
  const response = Promise.withResolvers<BookingResponse>();
  vi.mocked(createBooking).mockReturnValueOnce(response.promise);
  const onCreated = await render();

  await act(async () => {
    const { onSubmit } = submitDock().props;
    onSubmit();
    onSubmit();
  });
  expect(createBooking).toHaveBeenCalledOnce();
  expect(onCreated).not.toHaveBeenCalled();

  await act(async () => response.resolve(created));
  expect(onCreated).toHaveBeenCalledExactlyOnceWith(created.id);
  expect(showToast).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ type: "success", message: expect.stringContaining(created.bookingCode) }));
});

it("stays on checkout on failure and can open the booking after a successful retry", async () => {
  vi.mocked(createBooking).mockRejectedValueOnce(new Error("Không thể tạo đơn")).mockResolvedValueOnce(created);
  const onCreated = await render();

  await act(async () => submitDock().props.onSubmit());
  expect(submitDock().props.error).toBe("Không thể tạo đơn");
  expect(submitDock().props.submitting).toBe(false);
  expect(onCreated).not.toHaveBeenCalled();
  expect(showToast).not.toHaveBeenCalled();

  await act(async () => submitDock().props.onSubmit());
  expect(onCreated).toHaveBeenCalledExactlyOnceWith(created.id);
});
