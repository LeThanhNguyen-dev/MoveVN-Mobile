import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import { getAuthUser, getSessionGeneration } from "@/features/auth/hooks/useAuth";
import type { ApiResponse } from "@/features/auth/types";
import i18n from "@/i18n";
import { calendarStates, eventKinds, instant, validDates, type CalendarFilters, type FleetCalendar } from "./calendarModel";

export async function getFleetCalendar(filters: CalendarFilters, signal?: AbortSignal): Promise<FleetCalendar> {
  const owner = getAuthUser(); const generation = getSessionGeneration();
  if (!owner?.roles.includes("Owner")) throw new Error(i18n.t("mobile:memberParity.calendar.notOwner"));
  if (!validDates(filters.fromDate, filters.toDate) || filters.keyword.trim().length > 100
    || !["", "Car", "Motorbike"].includes(filters.vehicleType) || filters.state && !calendarStates.includes(filters.state as typeof calendarStates[number])
    || !Number.isSafeInteger(filters.page) || filters.page < 1 || filters.page > 100000
    || !Number.isSafeInteger(filters.pageSize) || filters.pageSize < 1 || filters.pageSize > 50)
    throw new Error(i18n.t("owner:calendar.errors.invalidDates"));
  const response = await apiClient.get<ApiResponse<FleetCalendar>>(endpoints.owner.calendar, { params: { ...filters, keyword: filters.keyword.trim() }, signal });
  if (generation !== getSessionGeneration() || owner.userId !== getAuthUser()?.userId) throw new Error(i18n.t("mobile:memberParity.calendar.notOwner"));
  const data = response.data.data;
  if (!response.data.status || !data) throw new Error(response.data.message || i18n.t("owner:calendar.errors.load"));
  if (!data.summary || !data.vehicles || !Array.isArray(data.vehicles.items)
    || !validDates(data.fromDate, data.toDate) || !Number.isSafeInteger(data.vehicles.totalCount) || data.vehicles.totalCount < 0
    || data.fromDate !== filters.fromDate || data.toDate !== filters.toDate || !Number.isFinite(instant(data.generatedAt))
    || Object.values(data.summary).some(value => !Number.isSafeInteger(value) || value < 0)
    || !Number.isSafeInteger(data.vehicles.totalPages) || data.vehicles.totalPages < 0 || data.vehicles.page !== filters.page
    || data.vehicles.pageSize !== filters.pageSize || data.vehicles.items.length > data.vehicles.totalCount
    || data.vehicles.items.some(vehicle => !Number.isSafeInteger(vehicle.vehicleId) || vehicle.vehicleId <= 0 || !Array.isArray(vehicle.events)
      || !calendarStates.includes(vehicle.nowState)
      || vehicle.events.some(event => !eventKinds.includes(event.kind) || !Number.isFinite(instant(event.startAt)) || !Number.isFinite(instant(event.endAt)))))
    throw new Error(i18n.t("mobile:memberParity.calendar.invalidResponse"));
  return data;
}
