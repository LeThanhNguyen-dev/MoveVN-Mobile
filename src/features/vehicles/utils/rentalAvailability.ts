import type { BusyPeriod } from "../types";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export function isPickupTooSoon(value: string, now = Date.now()): boolean {
  return rentalTimestamp(value) < now + HOUR;
}

export function firstPickupSlot(now: number): number {
  return Math.ceil((now + HOUR) / HOUR) * HOUR;
}

// Offset-free picker values are Vietnam wall time, matching the booking API.
export function rentalTimestamp(value: string): number {
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
    ? value
    : `${value.length === 10 ? `${value}T00:00:00` : value}+07:00`);
}

export function unavailableIntervals(periods: readonly BusyPeriod[]): Array<[number, number]> {
  return periods.map((period): [number, number] => {
    // These bounds already include preparation time; do not add it twice.
    if (period.unavailableFrom && period.unavailableUntil) {
      return [rentalTimestamp(period.unavailableFrom), rentalTimestamp(period.unavailableUntil)];
    }
    if (period.startAt && period.endAt) {
      return [rentalTimestamp(period.startAt) - HOUR, rentalTimestamp(period.endAt) + HOUR];
    }
    // Support legacy timestamp responses as well as whole-day blocked ranges.
    if (period.startDate.includes("T") && period.endDate.includes("T")) {
      return [rentalTimestamp(period.startDate) - HOUR, rentalTimestamp(period.endDate) + HOUR];
    }
    return [rentalTimestamp(period.startDate.slice(0, 10)), rentalTimestamp(period.endDate.slice(0, 10)) + DAY];
  }).filter(([from, until]) => Number.isFinite(from) && Number.isFinite(until) && until > from);
}

export function isPickupUnavailable(value: string, periods: readonly BusyPeriod[]): boolean {
  if (isPickupTooSoon(value)) return true;
  const time = rentalTimestamp(value);
  return unavailableIntervals(periods).some(([from, until]) => time >= from && time < until);
}

export function isPeriodUnavailable(start: string, end: string, periods: readonly BusyPeriod[]): boolean {
  if (!start || !end) return false;
  const from = rentalTimestamp(start), until = rentalTimestamp(end);
  if (!Number.isFinite(from) || !Number.isFinite(until) || until <= from) return false;
  return unavailableIntervals(periods).some(([busyStart, busyEnd]) => from < busyEnd && until > busyStart);
}
