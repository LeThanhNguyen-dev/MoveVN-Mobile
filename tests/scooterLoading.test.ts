import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
const mocks = vi.hoisted(() => ({
  reduced: false,
  motion: undefined as ((value: boolean) => void) | undefined,
  state: undefined as ((value: string) => void) | undefined,
  focus: undefined as (() => void) | undefined,
  blur: undefined as (() => void) | undefined,
  loops: [] as { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[],
  remove: vi.fn(),
}));
vi.mock("@react-navigation/native", async () => {
  const { createContext } = await import("react");
  return { NavigationContext: createContext({ isFocused: () => true, addListener: (event: "focus" | "blur", callback: () => void) => {
    mocks[event] = callback;
    return mocks.remove;
  } }) };
});
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: { muted: "#666", border: "#ddd" } }) }));
vi.mock("react-native-svg", () => Object.fromEntries(["default", "G", "Rect", "Ellipse", "Path", "Circle"].map((tag) => [tag, tag === "default" ? "Svg" : tag])));
vi.mock("react-native", () => ({
  View: "View", Text: "Text", StyleSheet: { create: (value: unknown) => value },
  Easing: { linear: vi.fn(), sin: vi.fn(), inOut: vi.fn() },
  Animated: {
    View: "AnimatedView",
    Value: class { interpolate() { return 0; } setValue() {} },
    timing: vi.fn(), sequence: vi.fn(),
    loop: () => { const loop = { start: vi.fn(), stop: vi.fn() }; mocks.loops.push(loop); return loop; },
  },
  AppState: { currentState: "active", addEventListener: (_: string, callback: (value: string) => void) => { mocks.state = callback; return { remove: mocks.remove }; } },
  AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise.resolve(mocks.reduced),
    addEventListener: (_: string, callback: (value: boolean) => void) => { mocks.motion = callback; return { remove: mocks.remove }; },
  },
}));
import ScooterLoading from "@/components/ScooterLoading";

let tree: ReactTestRenderer | undefined;
const mount = async (props = {}) => { await act(async () => { tree = create(React.createElement(ScooterLoading, props)); }); };
beforeEach(() => { mocks.reduced = false; mocks.loops = []; vi.clearAllMocks(); });
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; });

it("announces the journey once while keeping the artwork decorative", async () => {
  await mount();
  const progress = tree!.root.findByProps({ accessibilityRole: "progressbar" });
  expect(progress.props.accessibilityLabel).toBe("Hành trình sắp bắt đầu...");
  expect(progress.props.accessibilityState).toEqual({ busy: true });
  expect(tree!.root.findByProps({ importantForAccessibility: "no-hide-descendants" })).toBeDefined();
});

it("stops native loops in background and resumes when active", async () => {
  await mount();
  const initial = [...mocks.loops];
  expect(initial).toHaveLength(2);
  expect(initial.every((loop) => loop.start.mock.calls.length === 1)).toBe(true);
  await act(async () => mocks.state!("background"));
  expect(initial.every((loop) => loop.stop.mock.calls.length === 1)).toBe(true);
  await act(async () => mocks.state!("active"));
  expect(mocks.loops).toHaveLength(4);
});

it("pauses on navigation blur and on a reduced-motion change", async () => {
  await mount();
  await act(async () => mocks.blur!());
  expect(mocks.loops.every((loop) => loop.stop.mock.calls.length === 1)).toBe(true);
  await act(async () => mocks.focus!());
  expect(mocks.loops).toHaveLength(4);
  await act(async () => mocks.motion!(true));
  expect(mocks.loops.every((loop) => loop.stop.mock.calls.length === 1)).toBe(true);
});

it("keeps a still illustration for reduced motion and inactive loaders", async () => {
  mocks.reduced = true;
  await mount();
  expect(mocks.loops).toHaveLength(0);
  await act(async () => mocks.motion!(false));
  expect(mocks.loops).toHaveLength(2);
  await act(async () => tree!.update(React.createElement(ScooterLoading, { active: false })));
  expect(mocks.loops.every((loop) => loop.stop.mock.calls.length === 1)).toBe(true);
});

it("cleans up animation and subscriptions on unmount", async () => {
  await mount();
  await act(async () => tree!.unmount()); tree = undefined;
  expect(mocks.loops.every((loop) => loop.stop.mock.calls.length === 1)).toBe(true);
  expect(mocks.remove).toHaveBeenCalledTimes(4);
});
