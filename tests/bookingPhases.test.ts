import { expect, it } from "vitest";
import { bookingPhases, checkoutPhases, type BookingContractState } from "@/features/booking/bookingPhases";
import { bookingActions } from "@/features/booking/bookingActions";
import { bookingPhases as webPhases, checkoutPhases as webCheckoutPhases } from "../../MoveVN-FrontEnd/src/features/booking/bookingPhases";
import viMobile from "../src/i18n/locales/vi/booking.json";
import viWeb from "../../MoveVN-FrontEnd/src/i18n/locales/vi/booking.json";
import enMobile from "../src/i18n/locales/en/booking.json";
import enWeb from "../../MoveVN-FrontEnd/src/i18n/locales/en/booking.json";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";

const base = { status: "DepositPaid", canCheckInNow: true } as BookingResponse;
const contract: BookingContractState = { id: 1, status: "Active", ownerSignStatus: "Signed", customerSignStatus: "Signed", createdAt: "2026-12-01T01:00:00Z" };
const checkIn = { type: "CheckIn", isCustomerConfirmed: true } as InspectionReportResponse;
const checkOut = { type: "CheckOut", isCustomerConfirmed: true } as InspectionReportResponse;

it("advances from both contract signatures to pickup and only completes return after vehicle receipt", () => {
  expect(bookingPhases(base, [], [])[0]).toMatchObject({ state: "current", status: "awaitingSignatures" });
  expect(bookingPhases(base, [], [{ ...contract, status: "PendingSigning", customerSignStatus: "Unsigned" }])[0]).toMatchObject({ state: "current", status: "awaitingCustomerSignature" });
  expect(bookingPhases(base, [], [contract]).map(phase => phase.state)).toEqual(["done", "current", "upcoming"]);
  expect(bookingPhases({ ...base, status: "InProgress" }, [checkIn], [contract]).map(phase => phase.state)).toEqual(["done", "done", "current"]);
  expect(bookingPhases({ ...base, status: "Returned" }, [checkIn, checkOut], [contract])[2]).toMatchObject({ state: "current", status: "awaitingVehicleReceipt" });
  expect(bookingPhases({ ...base, status: "Completed" }, [checkIn, checkOut], [contract]).map(phase => phase.state)).toEqual(["done", "done", "done"]);
});

it("does not skip signatures while loading or use a cancelled contract", () => {
  expect(bookingPhases(base, [{ ...checkIn, isCustomerConfirmed: false }], undefined)[0]?.status).toBe("loadingContract");
  expect(bookingPhases(base, [], [{ ...contract, status: "Cancelled" }])[0].state).toBe("current");
});

it.each(["Pending", "Approved", "Cancelled", "Rejected"])("does not pulse in %s", status => {
  expect(bookingPhases({ ...base, status }, [], []).some(phase => phase.state === "current")).toBe(false);
});

it.each([
  { outstandingSurchargeAmount: 50000 }, { externalPendingSurchargeAmount: 50000 }, { pendingSurchargeAmount: 50000 },
])("keeps vehicle receipt locked for unpaid, external or unconfirmed fees: %j", patch => {
  const booking = { ...base, status: "Returned" };
  const report = { ...checkOut, ...patch };
  expect(bookingActions(booking, [report], "Owner").confirmReceipt).toBe(false);
  expect(checkoutPhases(booking, report).map(step => step.state)).toEqual(["done", "done", "current", "upcoming"]);
});

it("unlocks receipt with no fees or fully paid fees and follows the report totals over stale booking totals", () => {
  const booking = { ...base, status: "Returned", outstandingSurchargeAmount: 50000, externalPendingSurchargeAmount: 50000 };
  const report = { ...checkOut, outstandingSurchargeAmount: 0, externalPendingSurchargeAmount: 0, paidSurchargeAmount: 50000 };
  expect(bookingActions(booking, [report], "Owner").confirmReceipt).toBe(true);
  expect(bookingActions({ ...base, status: "Returned" }, [], "Owner").confirmReceipt).toBe(false);
});

it("shows a missing or revised checkout report before the payment and receipt phases", () => {
  const booking = { ...base, status: "Returned" };
  const revised = { ...checkOut, requiresRevision: true };
  expect(bookingPhases(booking, [checkIn, revised], [contract])[2].status).toBe("revisionRequired");
  expect(checkoutPhases(booking, revised).map(step => step.state)).toEqual(["current", "upcoming", "upcoming", "upcoming"]);
  expect(bookingPhases(booking, [checkIn], [contract])[2].status).toBe("awaitingCheckOutReport");
});

it("keeps web and mobile phases and labels identical across all milestones", () => {
  expect(viMobile.phases).toEqual(viWeb.phases); expect(enMobile.phases).toEqual(enWeb.phases);
  for (const status of ["Pending", "Approved", "DepositPaid", "InProgress", "Returning", "Returned", "Completed", "Cancelled"]) {
    for (const contracts of [undefined, [], [contract], [{ ...contract, customerSignStatus: "Unsigned" }]]) {
      for (const reports of [[], [checkIn], [checkIn, checkOut], [checkIn, { ...checkOut, externalPendingSurchargeAmount: 50000 }]]) {
        const booking = { ...base, status };
        expect(bookingPhases(booking, reports, contracts)).toEqual(webPhases(booking as never, reports as never, contracts));
        expect(checkoutPhases(booking, reports.find(report => report.type === "CheckOut"))).toEqual(webCheckoutPhases(booking as never, reports.find(report => report.type === "CheckOut") as never));
      }
    }
  }
});
