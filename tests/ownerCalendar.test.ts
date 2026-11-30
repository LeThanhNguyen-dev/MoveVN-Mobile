import { beforeEach, expect, it, vi } from "vitest";
import fixture from "./fixtures/owner-calendar.json";
import type { CalendarFilters, CalendarEvent } from "@/features/ownerCalendar/calendarModel";
import { calendarDays, dateShift, eventsOnDay, instant, periodFor, validDates, vietnamToday } from "@/features/ownerCalendar/calendarModel";
const mocks = vi.hoisted(() => ({ get: vi.fn(), generation: 1, user: { userId: 10, roles: ["Owner"] } }));
vi.mock("@/services/apiClient", () => ({ apiClient: { get: mocks.get } }));
vi.mock("@/features/auth/hooks/useAuth", () => ({ getAuthUser: () => mocks.user, getSessionGeneration: () => mocks.generation }));
import { getFleetCalendar } from "@/features/ownerCalendar/service";
const filters: CalendarFilters = { fromDate: "2026-11-30", toDate: "2026-12-06", keyword: "", vehicleType: "", state: "", page: 1, pageSize: 10 };
beforeEach(() => { vi.clearAllMocks(); mocks.user = { userId: 10, roles: ["Owner"] }; mocks.generation++; mocks.get.mockResolvedValue({ data: { status: true, data: structuredClone(fixture) } }); });

it("builds Monday-based weeks and leap-year months without month-end overflow", () => {
  expect(periodFor("week", "2026-12-06")).toEqual({ fromDate: "2026-11-30", toDate: "2026-12-06" });
  expect(periodFor("month", "2024-02-29")).toEqual({ fromDate: "2024-02-01", toDate: "2024-02-29" });
  expect(periodFor("month", "2026-12-31")).toEqual({ fromDate: "2026-12-01", toDate: "2026-12-31" });
});
it("validates real dates and the inclusive 62-day limit", () => {
  expect(validDates("2026-02-30", "2026-03-01")).toBe(false);
  expect(validDates("2026-11-30", "2026-11-29")).toBe(false);
  expect(validDates("1999-12-31", "2000-01-01")).toBe(false);
  expect(validDates("2026-01-01", dateShift("2026-01-01", 61))).toBe(true);
  expect(validDates("2026-01-01", dateShift("2026-01-01", 62))).toBe(false);
  expect(calendarDays("2024-02-28", "2024-03-01")).toHaveLength(3);
});
it("uses Vietnam midnight and half-open intervals for day cells", () => {
  const event = { ...fixture.vehicles.items[0]!.events[0]!, startAt: "2026-11-30T17:00:00Z", endAt: "2026-12-01T17:00:00Z" } as CalendarEvent;
  expect(eventsOnDay([event], "2026-11-30")).toHaveLength(0);
  expect(eventsOnDay([event], "2026-12-01")).toHaveLength(1);
  expect(eventsOnDay([event], "2026-12-02")).toHaveLength(0);
  expect(instant("2026-11-30T17:00:00")).toBe(Date.parse("2026-11-30T17:00:00Z"));
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-11-30T17:30:00Z")); expect(vietnamToday()).toBe("2026-12-01"); vi.restoreAllMocks();
});
it("sends scoped filters and a cancellation signal without accepting an owner ID", async () => {
  const signal = new AbortController().signal;
  await getFleetCalendar({ ...filters, keyword: "  Toyota ", state: "Rented", vehicleType: "Car" }, signal);
  expect(mocks.get).toHaveBeenCalledWith("/api/owner/calendar", { params: { ...filters, keyword: "Toyota", state: "Rented", vehicleType: "Car" }, signal });
});
it.each([{ page: 0 }, { pageSize: 51 }, { vehicleType: "Truck" }, { state: "Wrong" }, { keyword: "x".repeat(101) }, { fromDate: "2026-02-30" }])("rejects invalid filters before an API call: %j", async patch => {
  await expect(getFleetCalendar({ ...filters, ...patch })).rejects.toThrow(); expect(mocks.get).not.toHaveBeenCalled();
});
it("does not let a customer fetch an owner calendar", async () => {
  mocks.user.roles = ["Customer"]; await expect(getFleetCalendar(filters)).rejects.toThrow(); expect(mocks.get).not.toHaveBeenCalled();
});
it("discards a calendar response after the account changes", async () => {
  let resolve!: (data: unknown) => void; mocks.get.mockReturnValue(new Promise(value => { resolve = value; }));
  const result = getFleetCalendar(filters); mocks.generation++; mocks.user.userId = 99;
  resolve({ data: { status: true, data: fixture } }); await expect(result).rejects.toThrow();
});
it("reports backend errors and malformed rows instead of inventing empty results", async () => {
  mocks.get.mockResolvedValueOnce({ data: { status: false, message: "Forbidden" } }); await expect(getFleetCalendar(filters)).rejects.toThrow("Forbidden");
  const invalid = structuredClone(fixture); invalid.vehicles.items[0]!.events[0]!.startAt = "invalid";
  mocks.get.mockResolvedValueOnce({ data: { status: true, data: invalid } }); await expect(getFleetCalendar(filters)).rejects.toThrow();
});
