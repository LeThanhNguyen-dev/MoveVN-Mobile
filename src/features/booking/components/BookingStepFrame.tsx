import { useEffect, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, AppState, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/theme/useTheme";
import type { BookingPhase } from "../bookingPhases";

export default function BookingStepFrame({ phase, children }: { phase: BookingPhase; children: ReactNode }) {
  const { theme } = useTheme();
  const { t } = useTranslation("booking");
  const glow = useRef(new Animated.Value(0.25)).current;
  const [reduced, setReduced] = useState(true);
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value); }).catch(() => { /* Keep the ring static if the motion preference is unavailable. */ });
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    const appState = AppState.addEventListener("change", value => setActive(value === "active"));
    return () => { mounted = false; motion.remove(); appState.remove(); };
  }, []);
  useEffect(() => {
    glow.setValue(0.45);
    if (phase.state !== "current" || reduced || !active) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 0.9, duration: 1200, useNativeDriver: true, isInteraction: false }),
      Animated.timing(glow, { toValue: 0.2, duration: 1200, useNativeDriver: true, isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [glow, phase.state, reduced, active]);
  const current = phase.state === "current", done = phase.state === "done";
  const tint = done ? theme.success : current ? theme.mode === "dark" ? "#F4C95B" : "#8C650B" : theme.muted;
  const border = done ? theme.success : current ? "#D6A11A" : theme.border;
  return <View testID={`booking-phase-${phase.id}`} accessibilityLabel={`${t(`phases.${phase.id}`)}. ${t(`phases.status.${phase.status}`)}`} style={[styles.frame, { borderColor: border, backgroundColor: theme.surface }]}>
    {current ? <Animated.View pointerEvents="none" style={[styles.glow, { borderColor: "#E9B52D", opacity: glow }]} /> : null}
    <View style={[styles.heading, { borderBottomColor: theme.border, backgroundColor: done ? theme.successSoft : current ? theme.mode === "dark" ? "#352C18" : "#FFF7DF" : theme.surfaceAlt }]}>
      <View style={[styles.number, { borderColor: border }]}><Text style={[styles.numberText, { color: tint }]}>{done ? "✓" : phase.id === "Contract" ? "1" : phase.id === "CheckIn" ? "2" : "3"}</Text></View>
      <View style={styles.labels}><Text style={[styles.title, { color: theme.text }]}>{t(`phases.${phase.id}`)}</Text><Text accessibilityLiveRegion="polite" style={[styles.status, { color: tint }]}>{t(`phases.status.${phase.status}`)}</Text></View>
    </View>
    {children}
  </View>;
}

const styles = StyleSheet.create({
  frame: { borderWidth: 2, borderRadius: 18, gap: 0, minWidth: 0 },
  glow: { position: "absolute", top: -5, right: -5, bottom: -5, left: -5, borderWidth: 2, borderRadius: 22 },
  heading: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 14, borderBottomWidth: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  number: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  numberText: { fontSize: 13, fontWeight: "600" },
  labels: { flex: 1, gap: 4 },
  title: { fontSize: 14, fontWeight: "600" },
  status: { fontSize: 12, lineHeight: 18 },
});
