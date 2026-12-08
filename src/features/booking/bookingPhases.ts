import type { BookingResponse, InspectionReportResponse } from "./types";

export type BookingPhaseId = "Contract" | "CheckIn" | "CheckOut";
export type BookingPhase = { id: BookingPhaseId; state: "upcoming" | "current" | "done" | "blocked"; status: string };
export type BookingContractState = { id: number; status: string; ownerSignStatus: string; customerSignStatus: string; createdAt: string };

export function checkoutPaymentState(booking: BookingResponse, report?: InspectionReportResponse) {
  const external = report?.externalPendingSurchargeAmount ?? booking.externalPendingSurchargeAmount ?? 0;
  const unpaid = Math.max(report?.outstandingSurchargeAmount ?? booking.outstandingSurchargeAmount ?? 0, external);
  const pending = report?.pendingSurchargeAmount ?? 0;
  return { external, unpaid, pending, blocked: unpaid > 0 || pending > 0 };
}

export function bookingPhases(booking: BookingResponse, reports: InspectionReportResponse[], contracts?: BookingContractState[]): [BookingPhase, BookingPhase, BookingPhase] {
  const checkIn = reports.find(report => report.type === "CheckIn");
  const checkOut = reports.find(report => report.type === "CheckOut");
  const stopped = ["Cancelled", "Rejected"].includes(booking.status);
  const started = ["InProgress", "Returning", "Returned", "Completed"].includes(booking.status);
  const paid = started || ["DepositPaid", "Confirmed"].includes(booking.status);
  const contract = contracts?.filter(item => !["Cancelled", "Terminated", "Superseded"].includes(item.status))
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt) || b.id - a.id)[0];
  const signed = started || !!checkIn?.isCustomerConfirmed
    || !!contract && ["Active", "Completed"].includes(contract.status) && contract.ownerSignStatus === "Signed" && contract.customerSignStatus === "Signed";
  const checkedIn = started || !!checkIn?.isCustomerConfirmed;
  const payment = checkoutPaymentState(booking, checkOut);
  const current = !paid || stopped || booking.restrictionCode ? null
    : !signed ? "Contract" : !checkedIn ? "CheckIn"
      : booking.status !== "Completed" || payment.blocked ? "CheckOut" : null;
  const state = (id: BookingPhaseId, done: boolean): BookingPhase["state"] => done ? "done"
    : stopped || booking.restrictionCode ? "blocked" : id === current ? "current" : "upcoming";
  return [
    { id: "Contract", state: state("Contract", signed), status: signed ? "signed"
      : stopped ? "stopped" : !paid ? "awaitingDeposit" : contracts === undefined ? "loadingContract"
        : contract?.ownerSignStatus === "Signed" ? "awaitingCustomerSignature"
          : contract?.customerSignStatus === "Signed" ? "awaitingOwnerSignature" : "awaitingSignatures" },
    { id: "CheckIn", state: state("CheckIn", checkedIn), status: checkedIn ? "checkedIn" : stopped ? "stopped"
      : !signed ? "awaitingContract" : checkIn?.requiresRevision ? "revisionRequired"
        : checkIn ? "awaitingCustomerCheckIn" : booking.canCheckInNow ? "awaitingCheckInReport" : "awaitingPickupTime" },
    { id: "CheckOut", state: state("CheckOut", booking.status === "Completed" && !payment.blocked), status: stopped ? "stopped"
      : booking.status === "Completed" && !payment.blocked ? "completed"
        : !checkedIn ? "awaitingCheckIn" : booking.status === "Completed" && payment.blocked ? "awaitingSurcharge"
          : checkOut?.requiresRevision ? "revisionRequired" : !checkOut ? "awaitingCheckOutReport"
            : booking.status === "Returned" ? payment.pending > 0 ? "awaitingCustomerCheckOut"
            : payment.unpaid > 0 ? payment.external > 0 ? "awaitingMoneyReceipt" : "awaitingSurcharge" : "awaitingVehicleReceipt"
              : "awaitingCustomerCheckOut" },
  ];
}

export function checkoutPhases(booking: BookingResponse, report?: InspectionReportResponse) {
  const payment = checkoutPaymentState(booking, report);
  const ready = !!report && !report.requiresRevision;
  const confirmed = ready && ["Returned", "Completed"].includes(booking.status);
  const complete = confirmed && !payment.blocked;
  const done = [ready, confirmed, complete, booking.status === "Completed" && complete];
  const active = done.findIndex(value => !value);
  return (["report", "customer", "payment", "receipt"] as const).map((id, index) => ({
    id, state: done[index] ? "done" as const : index === active ? "current" as const : "upcoming" as const,
  }));
}
