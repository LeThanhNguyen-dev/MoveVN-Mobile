import { afterEach, describe, expect, it, vi } from "vitest";
import type { BusyPeriod } from "../src/features/vehicles/types";
import { isPeriodUnavailable, isPickupUnavailable, rentalTimestamp } from "../src/features/vehicles/utils/rentalAvailability";
import { getDefaultRentalPeriod, getFirstAvailableHour, withDateAndHour } from "../src/features/vehicles/utils/rentalPeriod";

const busy: BusyPeriod[] = [{
  type: "booking",
  startDate: "2030-05-15",
  endDate: "2030-05-15",
  startAt: "2030-05-15T02:00:00Z",
  endAt: "2030-05-15T03:00:00Z",
  unavailableFrom: "2030-05-15T01:00:00Z",
  unavailableUntil: "2030-05-15T04:00:00Z",
}];

afterEach(() => vi.useRealTimers());

describe("rental calendar availability", () => {
  it("requires a full hour from now even for an idle vehicle", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-05-15T21:55:00+07:00"));
    expect(isPickupUnavailable("2030-05-15T22:00", [])).toBe(true);
    expect(isPickupUnavailable("2030-05-15T22:55", [])).toBe(false);
    expect(getDefaultRentalPeriod()).toEqual({ startDate: "2030-05-15T23:00", endDate: "2030-05-16T23:00" });
    const date = new Date(2030, 4, 15);
    const unavailable = (hour: string) => isPickupUnavailable(withDateAndHour(date, hour), []);
    expect(getFirstAvailableHour(date, "22:00", unavailable)).toBe("23:00");
    vi.setSystemTime(new Date("2030-05-15T22:01:00+07:00"));
    expect(getFirstAvailableHour(date, "23:00", unavailable)).toBeNull();
    expect(getDefaultRentalPeriod().startDate).toBe("2030-05-16T00:00");
  });

  it("allows another rental on the same day after the preparation hour", () => {
    expect(isPeriodUnavailable("2030-05-15T11:00", "2030-05-15T13:00", busy)).toBe(false);
    expect(isPeriodUnavailable("2030-05-15T10:59", "2030-05-15T13:00", busy)).toBe(true);
    expect(isPeriodUnavailable("2030-05-15T07:00", "2030-05-15T08:00", busy)).toBe(false);
    expect(isPeriodUnavailable("2030-05-15T07:00", "2030-05-15T08:01", busy)).toBe(true);
  });

  it("keeps the date selectable and skips unavailable pickup hours", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-05-14T00:00:00Z"));
    const date = new Date(2030, 4, 15);
    const unavailable = (hour: string) => isPickupUnavailable(withDateAndHour(date, hour), busy);
    expect(getFirstAvailableHour(date, "11:00", unavailable)).toBe("11:00");
    const fallback = getFirstAvailableHour(date, "09:00", unavailable);
    expect(fallback).not.toBeNull();
    expect(unavailable(fallback!)).toBe(false);
    expect(isPickupUnavailable("2030-05-15T08:00", busy)).toBe(true);
    expect(isPickupUnavailable("2030-05-15T11:00", busy)).toBe(false);
  });

  it("can choose a same-day return and rejects ranges crossing a busy interval", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-05-14T00:00:00Z"));
    const date = new Date(2030, 4, 15);
    const start = "2030-05-15T11:00";
    const returnHour = getFirstAvailableHour(date, "08:00", (hour) => {
      const end = withDateAndHour(date, hour);
      return rentalTimestamp(end) <= rentalTimestamp(start) || isPeriodUnavailable(start, end, busy);
    });
    expect(returnHour).toBe("12:00");
    expect(isPeriodUnavailable("2030-05-15T07:00", "2030-05-15T12:00", busy)).toBe(true);
  });

  it("blocks whole-day ranges across months but permits return at their opening midnight", () => {
    const blocked: BusyPeriod[] = [{ type: "blocked", startDate: "2030-05-31", endDate: "2030-06-02" }];
    expect(isPeriodUnavailable("2030-05-30T12:00", "2030-05-31T00:00", blocked)).toBe(false);
    expect(isPeriodUnavailable("2030-05-30T12:00", "2030-05-31T00:01", blocked)).toBe(true);
    expect(isPickupUnavailable("2030-06-02T23:00", blocked)).toBe(true);
    expect(isPickupUnavailable("2030-06-03T00:00", blocked)).toBe(false);
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-05-14T00:00:00Z"));
    const date = new Date(2030, 5, 1);
    expect(getFirstAvailableHour(date, "08:00", (hour) =>
      isPickupUnavailable(withDateAndHour(date, hour), blocked))).toBeNull();
  });

  it("does not add another preparation hour to the server's exact interval", () => {
    const preparing: BusyPeriod[] = [{
      type: "preparation", startDate: "2030-05-15", endDate: "2030-05-15",
      startAt: "2030-05-15T03:00:00Z", endAt: "2030-05-15T03:00:00Z",
      unavailableFrom: "2030-05-15T03:00:00Z", unavailableUntil: "2030-05-15T04:00:00Z",
    }];
    expect(isPickupUnavailable("2030-05-15T09:00", preparing)).toBe(false);
    expect(isPickupUnavailable("2030-05-15T10:00", preparing)).toBe(true);
    expect(isPickupUnavailable("2030-05-15T11:00", preparing)).toBe(false);
  });

  it("interprets Vietnam wall time and offset timestamps as the same instant", () => {
    expect(rentalTimestamp("2030-05-15T11:00")).toBe(rentalTimestamp("2030-05-15T04:00:00Z"));
    expect(rentalTimestamp("2030-05-15T11:00+07:00")).toBe(rentalTimestamp("2030-05-15T04:00:00Z"));
    expect(isPeriodUnavailable("2030-05-15T04:00:00Z", "2030-05-15T06:00:00Z", busy)).toBe(false);
  });
});
