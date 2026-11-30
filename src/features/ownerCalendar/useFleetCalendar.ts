import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getApiErrorMessage } from "@/services/apiClient";
import { periodFor, vietnamToday, type CalendarFilters, type FleetCalendar } from "./calendarModel";
import { getFleetCalendar } from "./service";

export function useFleetCalendar(userId: number) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState<CalendarFilters>(() => ({
    ...periodFor("week", vietnamToday()),
    keyword: "", vehicleType: "", state: "", page: 1, pageSize: 10,
  }));
  const [data, setData] = useState<FleetCalendar | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload(value => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setData(null);

    void getFleetCalendar(filters, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(result.vehicles.totalCount / filters.pageSize));
        if (filters.page > lastPage) {
          setFilters(value => ({ ...value, page: lastPage }));
          return;
        }
        setData(result);
      })
      .catch(cause => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(cause, t("owner:calendar.errors.load")));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [filters, reload, userId, t]);

  return { filters, setFilters, data, loading, error, refresh };
}
