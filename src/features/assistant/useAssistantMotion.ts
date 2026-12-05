import { useEffect, useState } from "react";
import { AccessibilityInfo, AppState } from "react-native";

/** Decorative loops pause in the background and respect the device preference. */
export function useAssistantMotion() {
  const [reduced, setReduced] = useState(true);
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(value => { if (mounted) setReduced(value); })
      .catch(() => { /* Keep motion off if the preference cannot be read. */ });
    const preference = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    const app = AppState.addEventListener("change", state => setActive(state === "active"));
    return () => { mounted = false; preference.remove(); app.remove(); };
  }, []);
  return active && !reduced;
}
