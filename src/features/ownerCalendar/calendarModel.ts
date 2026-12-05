export const calendarStates = ["Available", "Rented", "Reserved", "Pending", "Preparing", "Blocked", "Unavailable", "Overdue"] as const;
export type CalendarState = typeof calendarStates[number];
export const eventKinds = ["Pending", "Booking", "Finished", "Preparation", "Blocked", "Overdue"] as const;
export type CalendarEvent = { id: string; kind: typeof eventKinds[number]; startAt: string; endAt: string;
  bookingId: number | null; bookingCode: string | null; bookingStatus: string | null; label: string; estimatedReturn: boolean };
export type CalendarVehicle = { vehicleId: number; name: string; licensePlate: string; vehicleType: string; listingStatus: string;
  nowState: CalendarState; activeBookingId: number | null; activeBookingCode: string | null; events: CalendarEvent[] };
export type CalendarFilters = { fromDate: string; toDate: string; keyword: string; vehicleType: string; state: string; page: number; pageSize: number };
export type FleetCalendar = { fromDate: string; toDate: string; generatedAt: string; timeZone: string; turnaroundMinutes: number;
  summary: { vehicles: number; available: number; rented: number; blocked: number; overdue: number; pickupsNext24Hours: number; returnsNext24Hours: number };
  vehicles: { items: CalendarVehicle[]; page: number; pageSize: number; totalCount: number; totalPages: number } };
const DAY = 86400000;
export const vietnamToday = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
export const dateShift = (date: string, days: number) => new Date(Date.parse(date + "T00:00:00Z") + days * DAY).toISOString().slice(0, 10);
export const shortDate = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
export function validDates(from: string, to: string) {
  const valid = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  return valid(from) && valid(to) && from >= "2000-01-01" && to <= "2100-12-31" && from <= to && Date.parse(to) - Date.parse(from) < 62 * DAY;
}
export function periodFor(mode: "week" | "month", anchor: string) {
  const date = new Date(anchor + "T00:00:00Z");
  if (mode === "week") { const fromDate = dateShift(anchor, -((date.getUTCDay() + 6) % 7)); return { fromDate, toDate: dateShift(fromDate, 6) }; }
  date.setUTCDate(1); const fromDate = date.toISOString().slice(0, 10); date.setUTCMonth(date.getUTCMonth() + 1); date.setUTCDate(0);
  return { fromDate, toDate: date.toISOString().slice(0, 10) };
}
export const calendarDays = (from: string, to: string) => validDates(from, to)
  ? Array.from({ length: Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1 }, (_, index) => dateShift(from, index)) : [];
export const instant = (value: string) => Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + "Z");
export function eventsOnDay(events: CalendarEvent[], day: string) {
  const start = Date.parse(day + "T00:00:00+07:00");
  return events.filter(event => instant(event.startAt) < start + DAY && instant(event.endAt) > start);
}
export const eventColors: Record<CalendarEvent["kind"], string> = { Pending: "#B7791F", Booking: "#7C3AED", Finished: "#64748B", Preparation: "#0284C7", Blocked: "#EA580C", Overdue: "#E11D48" };
