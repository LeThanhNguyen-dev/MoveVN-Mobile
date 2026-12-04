import Constants from "expo-constants";

import { DEFAULT_API_BASE_URL } from "@/constants/appConstants";

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

function isLocalHost(hostname: string) {
  if (["localhost", "[::1]", "::1"].includes(hostname)) return true;
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [first, second] = parts;
  return first === 10 || first === 127 || first === 192 && second === 168 || first === 172 && second! >= 16 && second! <= 31;
}

/** Local Expo and API run on the same computer; its LAN address can change. */
export function resolveApiBaseUrl(baseUrl: string, hostUri: string | undefined, development: boolean, followExpoHost = true) {
  const configured = normalizeBaseUrl(baseUrl);
  if (!development || !followExpoHost || !hostUri) return configured;
  try {
    const api = new URL(configured);
    const expo = new URL(hostUri.includes("://") ? hostUri : `http://${hostUri}`);
    // Remote APIs and Expo tunnels are deliberate endpoints, not LAN addresses.
    if (api.protocol !== "http:" || !isLocalHost(api.hostname) || !isLocalHost(expo.hostname)) return configured;
    api.hostname = expo.hostname;
    return normalizeBaseUrl(api.toString());
  } catch {
    return configured;
  }
}

export function getConfiguredApiBaseUrl() {
  const extraBaseUrl = Constants.expoConfig?.extra?.apiBaseUrl;
  const envBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  const baseUrl = typeof extraBaseUrl === "string" && extraBaseUrl.length > 0 ? extraBaseUrl : envBaseUrl;

  return resolveApiBaseUrl(baseUrl ?? DEFAULT_API_BASE_URL, Constants.expoConfig?.hostUri,
    typeof __DEV__ !== "undefined" && __DEV__, process.env.EXPO_PUBLIC_API_FOLLOW_EXPO_HOST !== "false");
}
