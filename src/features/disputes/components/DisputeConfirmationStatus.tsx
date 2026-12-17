import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/theme/useTheme";
import type { Theme } from "@/theme/tokens";
import type { DisputeDetailResponse } from "../types";

export default function DisputeConfirmationStatus({ dispute, settlement = false }: { dispute: DisputeDetailResponse; settlement?: boolean }) {
  const { theme } = useTheme();
  const { t } = useTranslation("disputes");
  const styles = useMemo(() => createStyles(theme), [theme]);
  return <View style={styles.row}>
    {(["Customer", "Owner"] as const).map(party => {
      const confirmed = settlement
        ? party === "Customer" ? dispute.customerExternalConfirmed : dispute.ownerExternalConfirmed
        : party === "Customer" ? dispute.customerAccepted : dispute.ownerAccepted;
      return <View key={party} style={styles.item}>
        <Text style={styles.label}>{t(`party.${party}`)}</Text>
        <Text style={[styles.status, confirmed && styles.confirmed]}>{confirmed ? "✓  " : "◷  "}{t(confirmed ? "workflow.confirmed" : "workflow.awaitingConfirmation")}</Text>
      </View>;
    })}
  </View>;
}

const createStyles = (theme: Theme) => StyleSheet.create({
  row: { flexDirection: "row", gap: 10 },
  item: { flex: 1, minWidth: 0, padding: 12, gap: 6, borderWidth: 1, borderColor: theme.border, borderRadius: 10, backgroundColor: theme.surfaceAlt },
  label: { color: theme.text, fontSize: 13, fontWeight: "500" },
  status: { color: theme.muted, fontSize: 12, lineHeight: 18 },
  confirmed: { color: theme.success, fontWeight: "600" },
});
