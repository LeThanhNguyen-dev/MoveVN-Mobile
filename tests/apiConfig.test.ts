import { afterEach, describe, expect, it, vi } from "vitest";

const expo = vi.hoisted(() => ({ expoConfig: { hostUri: "192.168.1.96:8081", extra: {} as Record<string, unknown> } }));
vi.mock("expo-constants", () => ({ default: expo }));
import { getConfiguredApiBaseUrl, resolveApiBaseUrl } from "@/config/apiConfig";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); expo.expoConfig.extra = {}; });

describe("Local mobile API connectivity", () => {
  it("uses the current Expo host after Wi-Fi changes while retaining the API port and path", () => {
    expect(resolveApiBaseUrl("http://192.168.2.11:5171/", "192.168.1.96:8081", true)).toBe("http://192.168.1.96:5171");
    expect(resolveApiBaseUrl("http://10.1.1.5:9000/backend/", "exp://192.168.1.96:8081", true)).toBe("http://192.168.1.96:9000/backend");
  });

  it.each([
    ["http://192.168.2.11:5171", "192.168.1.96:8081", false, true],
    ["http://192.168.2.11:5171", "192.168.1.96:8081", true, false],
    ["https://api.example.com", "192.168.1.96:8081", true, true],
    ["http://api.example.com:5171", "192.168.1.96:8081", true, true],
    ["https://192.168.2.11:5171", "192.168.1.96:8081", true, true],
    ["http://192.168.2.11:5171", "example.exp.direct", true, true],
    ["http://192.168.2.11:5171", undefined, true, true],
  ] as const)("preserves intentional endpoints: %s, %s, dev=%s, follow=%s", (api, host, dev, follow) => {
    expect(resolveApiBaseUrl(api, host, dev, follow)).toBe(api);
  });

  it("supports local web and Android emulator hosts", () => {
    expect(resolveApiBaseUrl("http://192.168.2.11:5171", "localhost:8081", true)).toBe("http://localhost:5171");
    expect(resolveApiBaseUrl("http://localhost:5171", "10.0.2.2:8081", true)).toBe("http://10.0.2.2:5171");
  });

  it("resolves the runtime environment without rewriting env files", () => {
    vi.stubGlobal("__DEV__", true);
    vi.stubEnv("EXPO_PUBLIC_API_BASE_URL", "http://192.168.2.11:5171");
    expect(getConfiguredApiBaseUrl()).toBe("http://192.168.1.96:5171");
    vi.stubEnv("EXPO_PUBLIC_API_FOLLOW_EXPO_HOST", "false");
    expect(getConfiguredApiBaseUrl()).toBe("http://192.168.2.11:5171");
  });
});
