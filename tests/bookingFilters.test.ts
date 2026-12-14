import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";
vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({ customer: vi.fn(), owner: vi.fn() }));
vi.mock("react-native", () => ({ ActivityIndicator: "ActivityIndicator", FlatList: "FlatList", Pressable: "Pressable", RefreshControl: "RefreshControl", ScrollView: "ScrollView", Text: "Text", TextInput: "TextInput", View: "View", StyleSheet: { create: (x: unknown) => x } }));
vi.mock("lucide-react-native", () => ({ CalendarCheck: "Icon", ClipboardList: "Icon", ArrowLeft: "Icon" }));
vi.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
vi.mock("@react-navigation/native", () => ({ useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]) }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.light }) }));
vi.mock("@/services/apiClient", () => ({ getApiErrorMessage: (_e: unknown, fallback: string) => fallback }));
vi.mock("@/features/booking/bookingService", () => ({ getMyBookings: mocks.customer }));
vi.mock("@/features/booking/bookingOwnerService", () => ({ getOwnerBookings: mocks.owner }));
vi.mock("@/features/booking/components/BookingCard", () => ({ default: "BookingCard" }));
vi.mock("@/features/booking/components/BookingCardSkeleton", () => ({ default: "BookingCardSkeleton" }));
import { EMPTY_SEARCH, toBookingSearchRequest, validateSearchFilters } from "@/features/booking/components/BookingSearchFilters";


it("validates date filters before any request", () => {
  expect(validateSearchFilters({ ...EMPTY_SEARCH, fromDate: "2026-02-30" })).toBeTruthy();
  expect(validateSearchFilters({ ...EMPTY_SEARCH, fromDate: "2026-10-20", toDate: "2026-10-01" })).toBeTruthy();
  expect(validateSearchFilters({ ...EMPTY_SEARCH, fromDate: "2026-10-01", toDate: "2026-10-20" })).toBeNull();
});

it("defaults full-day boundaries and encodes Vietnam local times for the booking API", () => {
  expect(EMPTY_SEARCH.fromTime).toBe("00:00");
  expect(EMPTY_SEARCH.toTime).toBe("23:59");
  expect(toBookingSearchRequest({ ...EMPTY_SEARCH, keyword: " 51k21846 ", fromDate: "2026-06-26", toDate: "2026-06-26", dateBasis: "RecordedRental" })).toEqual({
    keyword: "51k21846", dateBasis: "RecordedRental", fromAt: "2026-06-25T17:00:00.000Z", toAt: "2026-06-26T16:59:59.999Z",
  });
});

it("validates start/end clock time and applies the range to actual rental records", () => {
  expect(validateSearchFilters({ ...EMPTY_SEARCH, fromDate: "2026-06-26", fromTime: "24:00" })).toBeTruthy();
  expect(validateSearchFilters({ ...EMPTY_SEARCH, fromDate: "2026-06-26", toDate: "2026-06-26", fromTime: "18:00", toTime: "09:00" })).toBeTruthy();
  expect(toBookingSearchRequest({ ...EMPTY_SEARCH, fromDate: "2026-06-26", toDate: "2026-06-26", dateBasis: "RecordedRental" }).dateBasis).toBe("RecordedRental");
});

it("passes vehicle and deposit filters through the existing booking list query", () => {
  expect(toBookingSearchRequest({ ...EMPTY_SEARCH, vehicleType: "Motorbike", depositStatus: "Unpaid" })).toMatchObject({
    vehicleType: "Motorbike",
    depositStatus: "Unpaid",
  });
});
