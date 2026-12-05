import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useState } from "react";
import { AccessibilityInfo, AppState } from "react-native";

/** Only animate visible, foreground content; prefer a still illustration for reduced motion. */
export function useLoadingMotion(active = true) {
  const navigation = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => navigation?.isFocused() ?? true);
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    setFocused(navigation?.isFocused() ?? true);
    const focus = navigation?.addListener("focus", () => setFocused(true));
    const blur = navigation?.addListener("blur", () => setFocused(false));
    return () => { focus?.(); blur?.(); };
  }, [navigation]);

  useEffect(() => {
    let mounted = true;
    let changed = false;
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      changed = true;
      setReducedMotion(value);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted && !changed) setReducedMotion(value);
    }).catch(() => { /* Keep the still illustration if the preference cannot be read. */ });
    const state = AppState.addEventListener("change", (value) => setForeground(value === "active"));
    return () => { mounted = false; motion.remove(); state.remove(); };
  }, []);

  return active && focused && foreground && !reducedMotion;
}
