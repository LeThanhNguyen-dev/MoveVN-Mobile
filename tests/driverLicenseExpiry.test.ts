import { expect, it } from "vitest";
import { formatLicenseDate, getLicenseExpiryState } from "@/features/driverLicenses/driverLicenseExpiry";

const now = new Date("2026-12-09T05:00:00Z");
it("expires at Vietnam midnight after the printed date, even with a stale API state", () => {
  const license = { licenseExpiryDate: "2026-12-09", expiryState: "Valid" as const };
  expect(getLicenseExpiryState(license, new Date("2026-12-09T16:59:59Z"))).toBe("ExpiringSoon");
  expect(getLicenseExpiryState(license, new Date("2026-12-09T17:00:00Z"))).toBe("Expired");
});
it.each([["2026-12-08", "Expired"], ["2026-12-09", "ExpiringSoon"], ["2027-01-08", "ExpiringSoon"], ["2027-01-09", "Valid"]])("classifies %s as %s", (date, state) => {
  expect(getLicenseExpiryState({ licenseExpiryDate: date }, now)).toBe(state);
});
it("keeps unreadable dates non-blocking and uses inferred unlimited status", () => {
  expect(getLicenseExpiryState(null, now)).toBe("Unknown");
  expect(getLicenseExpiryState({ expiryDate: "31/02/2030", expiryStatus: "FixedDate" }, now)).toBe("Unknown");
  expect(getLicenseExpiryState({ expiryState: "Unlimited" }, now)).toBe("Unlimited");
  expect(getLicenseExpiryState({ licenseExpiryStatus: "unlimited", licenseExpiryDate: "2020-01-01" }, now)).toBe("Unlimited");
});
it("displays date-only expiry without timezone conversion", () => {
  expect(formatLicenseDate("2035-07-15")).toBe("15/07/2035");
  expect(formatLicenseDate("15/07/2035")).toBe("15/07/2035");
  expect(formatLicenseDate("31/02/2030")).toBe("-");
});
