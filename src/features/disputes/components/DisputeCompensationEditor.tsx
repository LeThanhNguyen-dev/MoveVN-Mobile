import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "@/theme/useTheme";
import type { Theme } from "@/theme/tokens";
import type { CompensationDirection } from "@/features/disputes/types";

export default function DisputeCompensationEditor({
  direction,
  total,
  customerPercent,
  ownerPercent,
  disabled,
  onDirection,
  onTotal,
  onCustomerPercent,
  onOwnerPercent,
}: {
  direction: CompensationDirection;
  total: string;
  customerPercent: string;
  ownerPercent: string;
  disabled?: boolean;
  onDirection: (value: CompensationDirection) => void;
  onTotal: (value: string) => void;
  onCustomerPercent: (value: string) => void;
  onOwnerPercent: (value: string) => void;
}) {
  const { t } = useTranslation("disputes");
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const modes: { value: CompensationDirection; label: string }[] = [
    { value: "NoCompensation", label: t("compensationDirection.NoCompensation") },
    { value: "CustomerPaysOwner", label: t("allocation.customerOnly") },
    { value: "OwnerRefundsCustomer", label: t("allocation.ownerOnly") },
  ];
  return <View style={styles.root}>
    <Text style={styles.title}>{t("allocation.title")}</Text>
    <Text style={styles.hint}>{t("allocation.hint")}</Text>
    <View style={styles.chips}>
      {modes.map(mode => <Text
        key={mode.value}
        accessibilityRole="button"
        onPress={() => !disabled && onDirection(mode.value)}
        style={[styles.chip, direction === mode.value && styles.activeChip, disabled && styles.disabled]}
      >{mode.label}</Text>)}
    </View>
    {direction !== "NoCompensation" ? <>
      <Text style={styles.label}>{t("allocation.total")}</Text>
      <TextInput editable={!disabled} value={total} onChangeText={onTotal} keyboardType="number-pad" style={styles.input} />
      <View style={styles.row}>
        <View style={styles.cell}><Text style={styles.label}>{t("allocation.customerPercent")}</Text><TextInput editable={!disabled} value={customerPercent} onChangeText={onCustomerPercent} keyboardType="decimal-pad" style={styles.input} /></View>
        <View style={styles.cell}><Text style={styles.label}>{t("allocation.ownerPercent")}</Text><TextInput editable={!disabled} value={ownerPercent} onChangeText={onOwnerPercent} keyboardType="decimal-pad" style={styles.input} /></View>
      </View>
      <Text style={styles.hint}>{t("allocation.sumHint")}</Text>
    </> : null}
  </View>;
}

const createStyles = (theme: Theme) => StyleSheet.create({
  root: { gap: 9 },
  title: { color: theme.text, fontSize: 13, fontWeight: "800" },
  hint: { color: theme.muted, fontSize: 12, lineHeight: 18 },
  label: { color: theme.text, fontSize: 12, fontWeight: "700" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  chip: { color: theme.muted, borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8, fontSize: 11, fontWeight: "700" },
  activeChip: { color: theme.brand, borderColor: theme.brand, backgroundColor: theme.brandSoft },
  row: { flexDirection: "row", gap: 8 },
  cell: { flex: 1, gap: 5 },
  input: { color: theme.text, backgroundColor: theme.input, borderWidth: 1, borderColor: theme.border, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 9, fontSize: 13 },
  disabled: { opacity: 0.45 },
});
