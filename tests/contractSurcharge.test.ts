import { describe, expect, it } from "vitest";
import { describeContractSurcharge, isLateReturnTerm, missingLateReturnPolicy } from "@/features/contracts/contractSurcharge";

describe("contract late return fee wording", () => {
  it("spells out grace, hourly fee, daily switch and cap", () => {
    const description = describeContractSurcharge({ feeType: "LateReturn", calculationMethod: "PerHour", unitPrice: 40_000, lateGraceHours: 2, lateDayThresholdHours: 6, lateDailyRate: 150_000, maxAmount: 500_000 });
    for (const phrase of ["Miễn phí trong 2 giờ đầu", "40.000 VNĐ/giờ", "vượt 6 giờ", "150.000 VNĐ/ngày", "tổng số giờ trễ / 24, làm tròn lên", "không cộng thêm phí theo giờ", "tối đa: 500.000 VNĐ"]) expect(description).toContain(phrase);
  });

  it("keeps other charges intact and reports when no late return policy is configured", () => {
    expect(describeContractSurcharge({ feeType: "Cleaning", calculationMethod: "Fixed", unitPrice: 50_000, description: "Vệ sinh theo thực tế" })).toBe("Vệ sinh theo thực tế");
    expect(isLateReturnTerm({ feeType: "Cleaning" })).toBe(false);
    expect(isLateReturnTerm({ feeType: "LateReturn" })).toBe(true);
    expect(missingLateReturnPolicy).toContain("chưa có căn cứ tính tự động");
  });
});
