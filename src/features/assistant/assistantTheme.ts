import { useMemo } from "react";
import type { Theme as AppTheme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

export type AssistantTheme = AppTheme & {
  accent: string;
  bubble: string;
  launcher: string;
  onMuted: string;
};

/** A private chatbot palette. Never mutates the app's shared theme. */
export function createAssistantTheme(theme: AppTheme): AssistantTheme {
  const dark = theme.mode === "dark";
  return {
    ...theme,
    background: theme.surface,
    input: dark ? "#281F32" : "#FAF8FD",
    border: dark ? "#554064" : "#E8DCF7",
    divider: dark ? "#3D3049" : "#EEE7F4",
    muted: dark ? "#B9AAC7" : "#71677B",
    placeholder: dark ? "#B9AAC7" : "#71677B",
    brand: "#8050C9",
    onBrand: "#FFFFFF",
    brandSoft: dark ? "#30223F" : "#F4EDFC",
    brandBorder: dark ? "#554064" : "#E8DCF7",
    accent: dark ? "#D4B4FB" : "#7040B9",
    bubble: "#8050C9",
    launcher: dark ? "#38274B" : "#F1E4FC",
    onMuted: dark ? "#D4C5E2" : "#71677B",
  };
}

export function useAssistantTheme() {
  const { theme } = useTheme();
  return { theme: useMemo(() => createAssistantTheme(theme), [theme]) };
}
