import type { BookingResponse, InspectionReportResponse } from "./types";
import { checkoutPaymentState } from "./bookingPhases";

const timestamp = (value?: string | null) => value ? new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`).getTime() : NaN;

// Keep this state contract identical in web and mobile. Server authorization is authoritative.
export function bookingActions(booking: BookingResponse, reports: InspectionReportResponse[], role: "Owner" | "Customer" | undefined, now = Date.now()) {
  const checkIn = reports.find(report => report.type === "CheckIn");
  const checkOut = reports.find(report => report.type === "CheckOut");
  const owner = role === "Owner", customer = role === "Customer";
  const start = timestamp(booking.startDate);
  const handoverAt = Math.min(start, ...(booking.statusHistory ?? []).filter(item => item.toStatus === "InProgress").map(item => timestamp(item.createdAt)).filter(Number.isFinite));
  const started = handoverAt <= now;
  const holdBase = timestamp(booking.completedAt ?? checkOut?.createdAt);
  const activeReturn = ["InProgress", "Returning"].includes(booking.status);
  const restricted = !!booking.restrictionCode;
  return {
    approve: !restricted && owner && booking.status === "Pending",
    reject: owner && booking.status === "Pending",
    cancel: customer && booking.canCancelForRestriction === true ||
      start > now && (owner ? ["Approved", "DepositPaid"].includes(booking.status) : customer && (!restricted || booking.status !== "DepositPaid") && ["Pending", "Approved", "DepositPaid", "Confirmed"].includes(booking.status)),
    payDeposit: !restricted && customer && booking.status === "Approved" && timestamp(booking.paymentDueAt) > now && start > now,
    createCheckIn: !restricted && owner && booking.status === "DepositPaid" && booking.canCheckInNow === true && (!checkIn || checkIn.requiresRevision === true),
    confirmCheckIn: !restricted && customer && booking.status === "DepositPaid" && booking.canCheckInNow === true && !!checkIn && !checkIn.isCustomerConfirmed && !checkIn.requiresRevision,
    requestCheckInRevision: !restricted && customer && booking.status === "DepositPaid" && !!checkIn && !checkIn.isCustomerConfirmed && !checkIn.requiresRevision,
    reportNoShow: !restricted && customer && booking.status === "DepositPaid" && !checkIn && start <= now,
    reportReturn: customer && booking.status === "InProgress" && !checkOut && started,
    createCheckOut: owner && activeReturn && !checkOut && started,
    confirmCheckOut: customer && activeReturn && !!checkOut && !checkOut.isCustomerConfirmed && !checkOut.requiresRevision && !checkOut.activeDispute && started,
    disputeCheckOut: customer && activeReturn && !!checkOut && !checkOut.isCustomerConfirmed && !checkOut.requiresRevision && started,
    requestCheckOutRevision: !restricted && customer && activeReturn && !!checkOut && !checkOut.isCustomerConfirmed && !checkOut.requiresRevision && !checkOut.activeDispute && started,
    confirmReceipt: owner && booking.status === "Returned" && !!checkOut && !checkOut.requiresRevision && !checkoutPaymentState(booking, checkOut).blocked,
    settle: owner && booking.status === "Completed" && booking.escrowStatus === "Held" && started && (!Number.isFinite(holdBase) || now >= holdBase + 48 * 3600000),
    paySurcharge: customer && ["Returned", "Completed"].includes(booking.status) && !!checkOut && Math.max(checkOut.outstandingSurchargeAmount ?? booking.outstandingSurchargeAmount ?? 0, checkOut.externalPendingSurchargeAmount ?? booking.externalPendingSurchargeAmount ?? 0) > 0,
    confirmExternalSurcharge: owner && ["Returned", "Completed"].includes(booking.status) && !!checkOut && (checkOut.externalPendingSurchargeAmount ?? booking.externalPendingSurchargeAmount ?? 0) > 0,
  };
}
