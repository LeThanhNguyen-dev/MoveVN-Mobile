import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";
import Svg, { Circle, Path } from "react-native-svg";
import AppText from "@/components/AppText";
import ScooterIllustration from "@/components/ScooterIllustration";
import { useLoadingMotion } from "@/components/useLoadingMotion";
import { useTheme } from "@/theme/useTheme";

type Props = { size?: "inline" | "compact" | "small" | "medium"; label?: string; active?: boolean; style?: StyleProp<ViewStyle> };

/** Shared content loader. Native transform animations require no per-frame React updates. */
export default function ScooterLoading({ size = "medium", label, active = true, style }: Props) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const animate = useLoadingMotion(active);
  const travel = useRef(new Animated.Value(0)).current;
  const bounce = useRef(new Animated.Value(0)).current;
  const width = { inline: 44, compact: 112, small: 180, medium: 240 }[size];
  const height = width * 220 / 300;
  const message = label ?? t("mobile:loading.journey");

  useEffect(() => {
    if (!animate) return;
    const road = Animated.loop(Animated.timing(travel, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: true, isInteraction: false }));
    const ride = Animated.loop(Animated.sequence([
      Animated.timing(bounce, { toValue: -2, duration: 220, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      Animated.timing(bounce, { toValue: 0, duration: 220, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
    ]));
    road.start(); ride.start();
    return () => { road.stop(); ride.stop(); travel.setValue(0); bounce.setValue(0); };
  }, [animate, travel, bounce]);

  return (
    <View style={[styles.root, size === "compact" && styles.compact, size === "inline" && styles.inline, style]} accessible accessibilityRole="progressbar" accessibilityLabel={message} accessibilityState={{ busy: true }}>
      <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.stage, { left: (width - 300) / 2, top: (height - 220) / 2, transform: [{ scale: width / 300 }] }]}>
          <Animated.View style={{ transform: [{ translateY: bounce }] }}>
            {[97, 221].map((left) => (
              <Animated.View key={left} style={[styles.wheel, { left: left - 19, transform: [{ rotate: travel.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}>
                <Svg width={38} height={38} viewBox="-19 -19 38 38">
                  <Circle r={19} fill="#40364f" /><Circle r={11.5} fill="#91849f" stroke="#c7bdd8" strokeWidth={3} />
                  <Path d="M0-10V10M-9-5L9 5M-9 5L9-5" stroke="#ded6e9" strokeWidth={2.5} /><Circle r={3.5} fill="#e6e0ee" />
                </Svg>
              </Animated.View>
            ))}
            <ScooterIllustration />
          </Animated.View>
          <View style={[styles.road, { borderTopColor: theme.border }]}>
            <Animated.View style={[styles.dashes, { transform: [{ translateX: travel.interpolate({ inputRange: [0, 1], outputRange: [0, -56] }) }] }]}>
              {Array.from({ length: 7 }, (_, index) => <View key={index} style={[styles.dash, { backgroundColor: theme.border }]} />)}
            </Animated.View>
          </View>
        </View>
      </View>
      {size !== "inline" ? <AppText style={[styles.label, size === "compact" && styles.compactLabel, { color: theme.muted }]}>{message}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", justifyContent: "center", paddingVertical: 16, gap: 6 },
  compact: { paddingVertical: 8, gap: 2 },
  inline: { paddingVertical: 0, gap: 0 },
  compactLabel: { fontSize: 12 },
  stage: { position: "absolute", width: 300, height: 220 },
  wheel: { position: "absolute", top: 157, width: 38, height: 38 },
  road: { position: "absolute", left: 15, top: 198, width: 270, height: 18, overflow: "hidden", borderTopWidth: 1 },
  dashes: { flexDirection: "row", gap: 34, paddingTop: 9, width: 392 },
  dash: { width: 22, height: 2, borderRadius: 1 },
  label: { fontSize: 14, textAlign: "center", paddingHorizontal: 16 },
});
