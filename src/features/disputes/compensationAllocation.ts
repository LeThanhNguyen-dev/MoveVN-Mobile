export function validResponsibilityPercent(value: string) {
  return /^\d+(?:\.\d{1,2})?$/.test(value) && Number(value) >= 0 && Number(value) <= 100;
}

/** Round the customer's share to whole VND; the owner bears the exact remainder. */
export function compensationAllocation(total: number, customerPercent: number) {
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isFinite(customerPercent) || customerPercent < 0 || customerPercent > 100) return null;
  const customerAmount = Number((BigInt(total) * BigInt(Math.round(customerPercent * 100)) + 5000n) / 10000n);
  return { customerAmount, ownerAmount: total - customerAmount };
}
