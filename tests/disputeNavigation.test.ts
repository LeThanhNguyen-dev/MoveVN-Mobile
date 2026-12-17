import { afterEach, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  activeRole: "Customer",
  roles: ["Customer", "Owner", "Staff", "Admin"],
  token: "session",
}));
vi.mock("@/features/auth/hooks/useAuth", () => ({
  getAuthUser: () => ({ userId: 9, roles: session.roles }),
  getSessionGeneration: () => 3,
  getToken: () => session.token,
  useAuthStore: { getState: () => session },
}));

import { canOpenDisputes, closeDisputes, openDisputes, useDisputeNavigation } from "@/features/disputes/disputeNavigation";

afterEach(() => {
  closeDisputes();
  session.token = "session";
  session.roles = ["Customer", "Owner", "Staff", "Admin"];
});

it.each(["Customer", "Owner"])("opens a dispute for active %s on mobile", role => {
  session.activeRole = role;
  expect(canOpenDisputes()).toBe(true);
  openDisputes({ disputeId: 21 });
  expect(useDisputeNavigation.getState()).toMatchObject({ disputeId: 21, userId: 9, generation: 3 });
});

it.each(["Staff", "Admin"])("blocks mobile dispute links for active %s even with multiple roles", role => {
  session.activeRole = role;
  expect(canOpenDisputes()).toBe(false);
  const initial = useDisputeNavigation.getState();
  openDisputes();
  openDisputes({ disputeId: 21 });
  expect(useDisputeNavigation.getState()).toBe(initial);
});

it("requires both a valid session and the selected participant role", () => {
  session.activeRole = "Customer";
  session.token = "";
  expect(canOpenDisputes()).toBe(false);
  session.token = "session";
  session.roles = ["Owner"];
  expect(canOpenDisputes()).toBe(false);
});
