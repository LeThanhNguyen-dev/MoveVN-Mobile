const pad = (value: number) => String(value).padStart(2, "0");

function calendarMonth(month: string): Date | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  return new Date(`${month}-01T00:00:00.000Z`);
}

export function shiftRentalMonth(month: string, amount: number): string {
  const date = calendarMonth(month);
  if (!date || !Number.isInteger(amount)) return month;
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}

/** Monday-first calendar; UTC arithmetic is independent of the phone's time zone. */
export function rentalCalendarDays(month: string): (string | null)[] {
  const first = calendarMonth(month);
  if (!first) return [];
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1);
  last.setUTCDate(0);
  return [
    ...Array.from({ length: (first.getUTCDay() + 6) % 7 }, () => null),
    ...Array.from({ length: last.getUTCDate() }, (_, index) => `${month}-${pad(index + 1)}`),
  ];
}
