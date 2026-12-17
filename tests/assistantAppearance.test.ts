import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { themes } from "@/theme/tokens";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const native = vi.hoisted(() => ({
  reduced: false,
  currentState: "active",
  preference: null as null | ((value: boolean) => void),
  app: null as null | ((state: string) => void),
  start: vi.fn(), stop: vi.fn(), remove: vi.fn(), timing: vi.fn(),
}));
vi.mock("react-native", () => ({
  View: "View",
  processColor: () => 0xffa16af1,
  StyleSheet: { create: (styles: unknown) => styles },
  AccessibilityInfo: {
    isReduceMotionEnabled: () => Promise.resolve(native.reduced),
    addEventListener: (_event: string, listener: (value: boolean) => void) => { native.preference = listener; return { remove: native.remove }; },
  },
  AppState: {
    get currentState() { return native.currentState; },
    addEventListener: (_event: string, listener: (state: string) => void) => { native.app = listener; return { remove: native.remove }; },
  },
  Easing: { sin: "sin", inOut: (value: unknown) => value },
  Animated: {
    View: "AnimatedView",
    Value: class { setValue() {} interpolate() { return 0; } },
    timing: (_value: unknown, options: unknown) => { native.timing(options); return {}; },
    sequence: (animations: unknown[]) => animations,
    loop: () => ({ start: native.start, stop: native.stop }),
  },
}));
vi.mock("react-native-svg", () => ({ default: "Svg", ...Object.fromEntries(["Circle", "Defs", "Ellipse", "G", "LinearGradient", "Path", "Rect", "Stop"].map(name => [name, name])) }));
vi.mock("@/theme/useTheme", () => ({ useTheme: () => ({ theme: themes.light }) }));

import AssistantMascot from "@/features/assistant/components/AssistantMascot";
import { createAssistantTheme } from "@/features/assistant/assistantTheme";
// Load the installed parser at runtime without typechecking its source as app code.
const gradientModule = "react-native-svg/src/lib/extract/extractGradient";
const { default: extractGradient } = await import(gradientModule) as {
  default: (props: Record<string, unknown>, ref: null) => { gradient: number[] } | null;
};

let tree: ReactTestRenderer | undefined;
beforeEach(() => { vi.clearAllMocks(); native.reduced = false; native.currentState = "active"; native.preference = null; native.app = null; });
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; });
async function render() { await act(async () => { tree = create(React.createElement(AssistantMascot, { mood: "thinking" })); }); }

function luminance(hex: string) {
  const rgb = hex.replace("#", "").match(/../g)!.map(part => parseInt(part, 16) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return rgb[0]! * .2126 + rgb[1]! * .7152 + rgb[2]! * .0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0]! + .05) / (values[1]! + .05);
}

it.each(["light", "dark"] as const)("keeps %s chatbot text readable without changing the app theme", mode => {
  const original = structuredClone(themes[mode]);
  const chatbot = createAssistantTheme(themes[mode]);
  expect(themes[mode]).toEqual(original);
  expect(chatbot).not.toBe(themes[mode]);
  expect(contrast(chatbot.brand, chatbot.onBrand)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(chatbot.bubble, chatbot.onBrand)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(chatbot.accent, chatbot.brandSoft)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(chatbot.text, chatbot.surface)).toBeGreaterThanOrEqual(4.5);
});

it("runs decorative motion on the native driver without blocking list interactions", async () => {
  await render();
  expect(native.start).toHaveBeenCalledOnce();
  for (const [options] of native.timing.mock.calls) expect(options).toMatchObject({ useNativeDriver: true, isInteraction: false });
});

it("keeps the mascot gradient stops at their intended positions without SVG warnings", async () => {
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    await render();
    const gradients = tree!.root.findAllByType("LinearGradient" as never).map(node =>
      extractGradient(node.props, null)!.gradient.filter((_value, index) => index % 2 === 0));
    expect(gradients).toEqual([[0, 0.48, 1], [0, 1]]);
    expect(warning).not.toHaveBeenCalled();
  } finally {
    warning.mockRestore();
  }
});

it("honors reduce motion initially and when the device setting changes", async () => {
  native.reduced = true;
  await render();
  expect(native.start).not.toHaveBeenCalled();
  await act(async () => native.preference!(false));
  expect(native.start).toHaveBeenCalledOnce();
  await act(async () => native.preference!(true));
  expect(native.stop).toHaveBeenCalledOnce();
});

it("pauses in the background and removes the native listeners on unmount", async () => {
  await render();
  await act(async () => native.app!("background"));
  expect(native.stop).toHaveBeenCalledOnce();
  await act(async () => native.app!("active"));
  expect(native.start).toHaveBeenCalledTimes(2);
  await act(async () => tree!.unmount()); tree = undefined;
  expect(native.stop).toHaveBeenCalledTimes(2);
  expect(native.remove).toHaveBeenCalledTimes(2);
});
