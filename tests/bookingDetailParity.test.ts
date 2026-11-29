import { describe, expect, it } from "vitest";
import {
  actualHandoverTimes,
  escrowStatusPresentation,
  ownerEscrowSettlement,
} from "@/features/booking/bookingDisplay";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";

describe("mobile booking detail parity", () => {
  it("shows actual pickup and return timestamps from inspection reports", () => {
    const reports = [
      { type: "CheckIn", createdAt: "2026-11-20T08:05:00Z" },
      { type: "CheckOut", createdAt: "2026-11-23T08:00:00Z", actualReturnAt: "2026-11-23T08:12:00Z" },
    ] as InspectionReportResponse[];

    expect(actualHandoverTimes({ returnedAt: "2026-11-23T08:15:00Z" }, reports)).toEqual({
      pickup: "2026-11-20T08:05:00Z",
      returned: "2026-11-23T08:12:00Z",
    });
  });

  it("falls back to checkout and booking timestamps when actual fields are absent", () => {
    expect(actualHandoverTimes({ returnedAt: "2026-11-23T08:15:00Z" }, [
      { type: "CheckOut", createdAt: "2026-11-23T08:10:00Z" },
    ] as InspectionReportResponse[]).returned).toBe("2026-11-23T08:10:00Z");
    expect(actualHandoverTimes({ returnedAt: "2026-11-23T08:15:00Z" }, []).returned)
      .toBe("2026-11-23T08:15:00Z");
    expect(actualHandoverTimes({ returnedAt: null }, [])).toEqual({ pickup: null, returned: null });
  });

  it("calculates the escrow held, deducted fee and owner net receipt", () => {
    const booking = { escrowAmount: 2_000_000, platformFee: 200_000, escrowStatus: "Held" } as BookingResponse;
    expect(ownerEscrowSettlement(booking)).toEqual({
      held: 2_000_000,
      feeFromEscrow: 200_000,
      netReceive: 1_800_000,
      status: "Held",
    });
    expect(ownerEscrowSettlement({ ...booking, platformFee: 2_500_000 }).netReceive).toBe(0);
    expect(ownerEscrowSettlement({ ...booking, platformFee: -1 })).toMatchObject({
      feeFromEscrow: 0,
      netReceive: 2_000_000,
    });
  });

  it("presents escrow status without exposing the raw status", () => {
    expect(escrowStatusPresentation("Released")).toEqual({ labelKey: "booking:detail.escrowReleased", tone: "mint" });
    expect(escrowStatusPresentation("Refunded")).toEqual({ labelKey: "booking:detail.escrowRefunded", tone: "danger" });
    expect(escrowStatusPresentation("Held")).toEqual({ labelKey: "booking:detail.escrowHeld", tone: "brand" });
  });
});
