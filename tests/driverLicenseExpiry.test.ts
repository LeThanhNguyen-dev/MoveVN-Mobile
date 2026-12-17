import { expect, it } from "vitest";
import { formatLicenseDate, getLicenseBookingExpiryCheck, getLicenseExpiryState } from "@/features/driverLicenses/driverLicenseExpiry";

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
it("allows return on expiry date but blocks a rental ending after expiry", () => {
  const license = { licenseExpiryDate: "2026-12-15", expiryStatus: "FixedDate" };
  expect(getLicenseBookingExpiryCheck(license, "2026-12-15T22:00", now).blocked).toBe(false);
  expect(getLicenseBookingExpiryCheck(license, "2026-12-16T09:00", now).blocked).toBe(true);
});
it("blocks a currently valid license when the rental ends after expiry", () => {
  const license = { licenseExpiryDate: "2027-02-15", expiryStatus: "FixedDate" };
  expect(getLicenseBookingExpiryCheck(license, "2027-02-16T09:00", new Date("2027-01-01T05:00Z")).blocked).toBe(true);
});
it("uses the Vietnam calendar day for return timestamps with an offset", () => {
  const license = { licenseExpiryDate: "2026-12-15", expiryStatus: "FixedDate" };
  expect(getLicenseBookingExpiryCheck(license, "2026-12-15T17:30:00Z", now).blocked).toBe(true);
  expect(getLicenseBookingExpiryCheck(license, "2026-12-15T22:00:00+07:00", now).blocked).toBe(false);
});
it("does not block a rental when the API explicitly reports an unknown expiry", () => {
  const license = { licenseExpiryDate: "2020-01-01", licenseExpiryStatus: "Unknown" };
  expect(getLicenseBookingExpiryCheck(license, "2027-12-15T09:00", now).blocked).toBe(false);
});
