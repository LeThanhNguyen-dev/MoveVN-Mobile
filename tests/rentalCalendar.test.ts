import { afterEach, expect, it } from "vitest";
import { rentalCalendarDays, shiftRentalMonth } from "@/features/assistant/rentalCalendar";

const timezone = process.env.TZ;
afterEach(() => { if (timezone === undefined) delete process.env.TZ; else process.env.TZ = timezone; });

it.each(["Asia/Ho_Chi_Minh", "America/Los_Angeles", "Pacific/Kiritimati"])("keeps leap days and weekday alignment in %s", zone => {
  process.env.TZ = zone;
  const leap = rentalCalendarDays("2024-02");
  expect(leap.slice(0, 4)).toEqual([null, null, null, "2024-02-01"]);
  expect(leap.filter(Boolean)).toHaveLength(29);
  expect(leap.at(-1)).toBe("2024-02-29");
  expect(rentalCalendarDays("2025-02").filter(Boolean)).toHaveLength(28);
  expect(rentalCalendarDays("2100-02").filter(Boolean)).toHaveLength(28);
  expect(rentalCalendarDays("2026-06")[0]).toBe("2026-06-01");
});

it("moves across year boundaries without changing the first day of the month", () => {
  expect(shiftRentalMonth("2026-12", 1)).toBe("2027-01");
  expect(shiftRentalMonth("2027-01", -1)).toBe("2026-12");
  expect(shiftRentalMonth("2024-02", 12)).toBe("2025-02");
});

it.each(["", "2026", "2026-00", "2026-13", "2026-2", "invalid"])("does not fabricate days for invalid month %j", month => {
  expect(rentalCalendarDays(month)).toEqual([]);
  expect(shiftRentalMonth(month, 1)).toBe(month);
});
