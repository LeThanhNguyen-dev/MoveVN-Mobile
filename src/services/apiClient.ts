import axios, { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import { getAssistantRequestLocale } from "@/features/assistant/assistantLanguage";

import { getConfiguredApiBaseUrl } from "@/config/apiConfig";
import { clearSession, getRefreshToken, getToken, setSession, getSessionGeneration, useAuthStore } from "@/features/auth/hooks/useAuth";
import type { ApiResponse, AuthResponse } from "@/features/auth/types";
import i18n from "@/i18n";
import { endpoints } from "@/services/endpoints";

export function getApiBaseUrl() {
  return getConfiguredApiBaseUrl();
}

export const apiClient = axios.create({
  timeout: 20000,
  baseURL: getApiBaseUrl(),
  headers: {
    Accept: "application/json",
  },
});

export const bareApiClient = axios.create({
  timeout: 20000,
  baseURL: getApiBaseUrl(),
  headers: {
    Accept: "application/json",
  },
});

// Backend resolve ngôn ngữ từ ?lang rồi Accept-Language; đọc i18n mỗi request
// để đổi ngôn ngữ không cần restart app.
function applyAcceptLanguage(config: InternalAxiosRequestConfig) {
  const headers = AxiosHeaders.from(config.headers);
  headers.set("Accept-Language", i18n.resolvedLanguage === "en" ? "en" : "vi");
  config.headers = headers;
  return config;
}

bareApiClient.interceptors.request.use(applyAcceptLanguage);

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  _roleRetry?: boolean;
  _generation?: number;
};

let refreshPromise: Promise<AuthResponse> | null = null;
let refreshGeneration = -1;
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

function shouldAttemptRefresh(error: AxiosError) {
  const config = error.config as RetryableRequestConfig | undefined;
  const requestUrl = config?.url ?? "";

  return (
    error.response?.status === 401 &&
    Boolean(config) &&
    !config?._retry &&
    !requestUrl.includes(endpoints.auth.refreshToken) &&
    !requestUrl.includes(endpoints.auth.login)
  );
}

function isInvalidRefreshError(error: unknown) {
  if (error instanceof AxiosError) {
    if (!error.response) return false;
    return [400, 401, 403].includes(error.response.status);
  }
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && ["AUTH_1020", "AUTH_1021", "401", "403"].includes(code)) {
    return true;
  }
  return error instanceof Error && (error.message === "Missing refresh token." || error.message === "Invalid refresh response.");
}

export async function refreshAuthSession() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new Error("Missing refresh token.");
  }

  if (!refreshPromise || refreshGeneration !== getSessionGeneration()) {
    const expected = getSessionGeneration();
    refreshGeneration = expected;
    refreshPromise = import("@/features/auth/services/authService")
      .then(({ refreshSession }) => refreshSession(refreshToken))
      .then(async (result) => {
        if (expected !== getSessionGeneration()) throw new Error("Session changed.");
        if (!result?.token?.accessToken || !result?.token?.refreshToken || !result?.user) {
          throw new Error("Invalid refresh response.");
        }
        await setSession({ token: result.token, user: result.user });
        return result;
      })
      .finally(() => {
        if (refreshGeneration === expected) refreshPromise = null;
      });
  }

  return refreshPromise;
}

apiClient.interceptors.request.use((config) => {
  applyAcceptLanguage(config);
  if (config.url?.startsWith("/api/assistant/")) {
    const headers = AxiosHeaders.from(config.headers);
    headers.set("Accept-Language", getAssistantRequestLocale());
    config.headers = headers;
  }
  const retryable = config as RetryableRequestConfig;
  if (retryable._generation !== undefined && retryable._generation !== getSessionGeneration()) {
    throw new axios.CanceledError("Session changed.");
  }
  retryable._generation = getSessionGeneration();
  const token = getToken();
  if (!token) {
    return config;
  }

  const headers = AxiosHeaders.from(config.headers);
  headers.set("Authorization", `Bearer ${token}`);
  config.headers = headers;

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as RetryableRequestConfig | undefined;
    if (request?._generation !== undefined && request._generation !== getSessionGeneration()) {
      return Promise.reject(error);
    }
    if (error.response?.status === 401 && request?._retry) {
      await clearSession();
      unauthorizedHandler?.();
      return Promise.reject(error);
    }
    if (
      error.response?.status === 403 &&
      request &&
      !request._roleRetry &&
      request.method?.toLowerCase() === "get" &&
      (useAuthStore.getState().user?.roles?.includes("Owner") || useAuthStore.getState().activeRole === "Owner")
    ) {
      request._roleRetry = true;
      try {
        const refreshed = await refreshAuthSession();
        if (!refreshed.user.roles?.includes("Owner")) return Promise.reject(error);
        const headers = AxiosHeaders.from(request.headers);
        headers.set("Authorization", `Bearer ${refreshed.token.accessToken}`);
        request.headers = headers;
        return apiClient(request);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }
    if (!shouldAttemptRefresh(error)) {
      return Promise.reject(error);
    }

    const originalRequest = error.config as RetryableRequestConfig;
    originalRequest._retry = true;

    try {
      const sentToken = AxiosHeaders.from(originalRequest.headers).get("Authorization");
      const currentToken = getToken();
      const accessToken = currentToken && sentToken !== `Bearer ${currentToken}`
        ? currentToken : (await refreshAuthSession()).token.accessToken;
      const headers = AxiosHeaders.from(originalRequest.headers);
      headers.set("Authorization", `Bearer ${accessToken}`);
      originalRequest.headers = headers;
      return apiClient(originalRequest);
    } catch (refreshError) {
      if (originalRequest._generation === getSessionGeneration() && isInvalidRefreshError(refreshError)) {
        await clearSession();
        unauthorizedHandler?.();
      }
      return Promise.reject(refreshError);
    }
  },
);

export async function requestJson<T>(path: string) {
  const res = await apiClient.get<T>(path);
  return res.data;
}

function getNetworkErrorMessage(isTimeout: boolean) {
  const isEn = i18n.resolvedLanguage === "en";
  if (isTimeout) {
    return isEn
      ? "The request timed out. Please check your connection and try again."
      : "Kết nối máy chủ quá thời gian chờ. Vui lòng kiểm tra mạng và thử lại.";
  }
  return isEn
    ? "No internet connection or server unreachable. Please check your Wi-Fi/4G and try again."
    : "Không có kết nối mạng hoặc máy chủ không phản hồi. Vui lòng kiểm tra Wi-Fi/4G và thử lại.";
}

export function getApiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof AxiosError) {
    if (!error.response) {
      const isTimeout = error.code === "ECONNABORTED" || /timeout/i.test(error.message ?? "");
      return getNetworkErrorMessage(isTimeout);
    }
    const payload = error.response.data as Partial<ApiResponse<unknown>> | undefined;
    return payload?.errors?.filter(Boolean).join(" ") || payload?.message || fallback;
  }
  if (error instanceof Error && /network error|failed to fetch|load failed|network request failed/i.test(error.message)) {
    return getNetworkErrorMessage(false);
  }
  return fallback;
}
