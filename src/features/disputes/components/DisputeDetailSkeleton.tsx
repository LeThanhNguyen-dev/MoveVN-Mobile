import { memo, useEffect, useMemo, useRef } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

function PulseBlock({
  width,
  height,
  radius = 8,
}: {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
}) {
  const { theme } = useTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ]),
    );
    anim?.start?.();
    return () => anim?.stop?.();
  }, [opacity]);

  return (
    <Animated.View
      style={{
        width: width ?? "100%",
        height,
        borderRadius: radius,
        backgroundColor: theme.surfaceAlt,
        opacity,
      }}
    />
  );
}

function DisputeDetailSkeleton({
  onBack,
  title,
  backLabel,
}: {
  onBack: () => void;
  title: string;
  backLabel: string;
}) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.screen} accessibilityRole="progressbar">
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={styles.refreshPlaceholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody}>
        {/* Header card */}
        <View style={styles.headerCard}>
          <View style={styles.rowBetween}>
            <PulseBlock width="52%" height={18} radius={6} />
            <PulseBlock width={88} height={24} radius={999} />
          </View>
          <View style={styles.chipRow}>
            <PulseBlock width={118} height={24} radius={999} />
            <PulseBlock width={48} height={24} radius={999} />
            <PulseBlock width={132} height={24} radius={999} />
          </View>
          <PulseBlock width="90%" height={13} radius={5} />
        </View>

        {/* Workflow summary card */}
        <View style={styles.card}>
          <View style={styles.stepsRow}>
            {[0, 1, 2, 3, 4].map((idx) => (
              <View key={idx} style={styles.stepItem}>
                <PulseBlock width={22} height={22} radius={11} />
                <PulseBlock width={40} height={9} radius={4} />
              </View>
            ))}
          </View>
          <View style={styles.divider} />
          <PulseBlock width="44%" height={14} radius={5} />
          <PulseBlock width="94%" height={12} radius={5} />
          <PulseBlock width="76%" height={12} radius={5} />
          <View style={styles.divider} />
          <View style={styles.chipRow}>
            <PulseBlock width={96} height={12} radius={5} />
            <PulseBlock width={120} height={12} radius={5} />
          </View>
        </View>

        {/* 4-tab bar */}
        <View style={styles.tabBar}>
          {[0, 1, 2, 3].map((idx) => (
            <View key={idx} style={styles.tabSlot}>
              <PulseBlock width="84%" height={26} radius={7} />
            </View>
          ))}
        </View>

        {/* Main section card */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <PulseBlock width="48%" height={15} radius={6} />
            <PulseBlock width={22} height={22} radius={11} />
          </View>
          <PulseBlock width="100%" height={56} radius={10} />
          <PulseBlock width={150} height={24} radius={999} />
          <PulseBlock width="100%" height={70} radius={10} />
          <PulseBlock width="100%" height={42} radius={10} />
        </View>

        {/* Collapsed section cards */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <PulseBlock width="54%" height={14} radius={6} />
            <PulseBlock width={22} height={22} radius={11} />
          </View>
        </View>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <PulseBlock width="46%" height={14} radius={6} />
            <PulseBlock width={22} height={22} radius={11} />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export default memo(DisputeDetailSkeleton);

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingTop: 4,
      paddingBottom: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: theme.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
    },
    backText: { color: theme.text, fontSize: 20, fontWeight: "600", marginTop: -2 },
    headerTitle: { color: theme.text, fontSize: 15, fontWeight: "700" },
    refreshPlaceholder: { width: 36, height: 36, borderRadius: 10, backgroundColor: theme.surfaceAlt, opacity: 0.5 },
    scrollBody: { padding: 12, gap: 10, paddingBottom: 28 },
    headerCard: { gap: 8, paddingHorizontal: 2 },
    rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    chipRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
    card: {
      gap: 9,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 12,
      backgroundColor: theme.surface,
    },
    stepsRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
    stepItem: { flex: 1, alignItems: "center", gap: 5 },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: theme.border },
    tabBar: {
      flexDirection: "row",
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      padding: 4,
      gap: 4,
    },
    tabSlot: { flex: 1, alignItems: "center" },
  });
