import { memo, useEffect, useId, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { useAssistantMotion } from "../useAssistantMotion";
import { useAssistantTheme } from "../assistantTheme";

export type AssistantMood = "happy" | "wink" | "thinking" | "oops";

const AssistantMascot = memo(function AssistantMascot({
  size = 42,
  mood = "happy",
  animated = true,
}: { size?: number; mood?: AssistantMood; animated?: boolean }) {
  const id = `assistant${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const motion = useAssistantMotion();
  const float = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!motion || !animated) { float.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      Animated.timing(float, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
    ]));
    loop.start();
    return () => { loop.stop(); float.setValue(0); };
  }, [animated, float, motion]);

  return <Animated.View
    pointerEvents="none"
    accessible={false}
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    style={{ width: size, height: size, transform: [
      { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
      { rotate: float.interpolate({ inputRange: [0, 1], outputRange: mood === "thinking" ? ["-5deg", "5deg"] : ["-2deg", "2deg"] }) },
    ] }}
  >
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <Defs>
        <LinearGradient id={`${id}shell`} x1="20" y1="15" x2="85" y2="90" gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor="#CDB4FF"/><Stop offset={0.48} stopColor="#A16AF1"/><Stop offset={1} stopColor="#7542D1"/>
        </LinearGradient>
        <LinearGradient id={`${id}face`} x1="31" y1="34" x2="74" y2="71" gradientUnits="userSpaceOnUse">
          <Stop offset={0} stopColor="#342153"/><Stop offset={1} stopColor="#211632"/>
        </LinearGradient>
      </Defs>
      <Ellipse cx="50" cy="92" rx="24" ry="4" fill="#8255C8" opacity=".12"/>
      <Path d="M50 22V15" stroke="#AD83F1" strokeWidth="4" strokeLinecap="round"/><Circle cx="50" cy="11" r="5" fill="#DFB8FF"/>
      <Rect x="9" y="42" width="12" height="24" rx="6" fill="#A576E6"/><Rect x="79" y="42" width="12" height="24" rx="6" fill="#A576E6"/>
      <Rect x="17" y="24" width="66" height="58" rx="23" fill={`url(#${id}shell)`} stroke="#D8BAFF" strokeWidth="1.5"/>
      <Rect x="25" y="34" width="50" height="37" rx="15" fill={`url(#${id}face)`}/>
      <G>
        {mood === "thinking" ? <><Circle cx="41" cy="49" r="3.3" fill="#F2DEFF"/><Circle cx="62" cy="49" r="3.3" fill="#F2DEFF"/><Path d="m56 41 8-2" stroke="#D5B4FF" strokeWidth="2" strokeLinecap="round"/></>
          : mood === "oops" ? <><Path d="m34 45 9 3m14 0 9-3" stroke="#F2DEFF" strokeWidth="2.5" strokeLinecap="round"/><Circle cx="39" cy="51" r="2.5" fill="#F2DEFF"/><Circle cx="61" cy="51" r="2.5" fill="#F2DEFF"/></>
          : mood === "wink" ? <Path d="M35 49q4-6 8 0M57 48l8 2-8 2" stroke="#F2DEFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
          : <Path d="M35 49q4-6 8 0M57 49q4-6 8 0" stroke="#F2DEFF" strokeWidth="3.5" strokeLinecap="round"/>}
      </G>
      {mood === "thinking" ? <Ellipse cx="51" cy="61" rx="3.2" ry="3.7" stroke="#DFB8FF" strokeWidth="2"/>
        : mood === "oops" ? <Path d="M45 62q5-4 10 0" stroke="#DFB8FF" strokeWidth="2.5" strokeLinecap="round"/>
        : <Path d="M43 58q7 9 14 0" stroke="#DFB8FF" strokeWidth="2.5" strokeLinecap="round"/>}
      <Ellipse cx="32" cy="57" rx="4" ry="2" fill="#D08CF0" opacity=".45"/><Ellipse cx="68" cy="57" rx="4" ry="2" fill="#D08CF0" opacity=".45"/>
      <Path d="M37 82v4M63 82v4" stroke="#B38AEE" strokeWidth="8" strokeLinecap="round"/>
      {mood === "wink" && <><Path d="m82 70 10-13" stroke="#C2A0FA" strokeWidth="7" strokeLinecap="round"/><Path d="m91 58-1-6m2 5 4-4" stroke="#DDC6FF" strokeWidth="3.5" strokeLinecap="round"/></>}
      {mood === "thinking" && <><Circle cx="85" cy="28" r="3" fill="#D8BAFF"/><Circle cx="92" cy="17" r="5" fill="#E9D5FF" opacity=".8"/></>}
      {mood === "oops" && <Path d="M78 30q-5 6 0 8 5-2 0-8" fill="#D9C1FF"/>}
      <Path d="m82 22 2-5 2 5 5 2-5 2-2 5-2-5-5-2Z" fill="#D3A0FB"/>
    </Svg>
  </Animated.View>;
});

export default AssistantMascot;

export function AssistantThinking() {
  const { theme } = useAssistantTheme();
  return <View style={styles.thinking} accessible={false} pointerEvents="none">
    <AssistantMascot size={40} mood="thinking" />
    <View style={styles.dots}>{[0, 1, 2].map(index => <ThinkingDot key={index} index={index} color={theme.accent} />)}</View>
  </View>;
}

function ThinkingDot({ index, color }: { index: number; color: string }) {
  const motion = useAssistantMotion();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!motion) { progress.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(index * 140),
      Animated.timing(progress, { toValue: 1, duration: 340, useNativeDriver: true, isInteraction: false }),
      Animated.timing(progress, { toValue: 0, duration: 340, useNativeDriver: true, isInteraction: false }),
      Animated.delay(650 - index * 140),
    ]));
    loop.start();
    return () => { loop.stop(); progress.setValue(0); };
  }, [index, motion, progress]);
  return <Animated.View style={[styles.dot, { backgroundColor: color, opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [.4, 1] }), transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }] }]} />;
}

const styles = StyleSheet.create({
  thinking: { flexDirection: "row", alignItems: "center", gap: 8 },
  dots: { flexDirection: "row", alignItems: "center", gap: 4 },
  dot: { width: 4, height: 4, borderRadius: 2 },
});
