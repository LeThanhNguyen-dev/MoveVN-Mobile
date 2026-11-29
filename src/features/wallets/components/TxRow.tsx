import { useMemo } from "react";
import { StyleSheet, View } from "react-native"
import { useTranslation } from "react-i18next";
import AppText from "@/components/AppText";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgePercent,
  Ban,
  Landmark,
  RefreshCcw,
  ShieldCheck,
  Wallet,
} from "lucide-react-native";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import type { WalletTransactionDto } from "@/features/wallets/types";
import { formatDateTime, formatMoney, txTypeLabel } from "@/features/wallets/utils/format";
import { formatWalletNote } from "@/features/wallets/walletNoteDisplay";

function iconForType(type: string) {
  switch (type) {
    case "TopUp":
    case "Refund":
    case "PayoutReversal":
    case "DisputeCompensation":
      return ArrowDownLeft;
    case "BookingPayment":
    case "Withdrawal":
    case "Penalty":
      return ArrowUpRight;
    case "BookingEarning":
      return Wallet;
    case "AutoPayout":
      return Landmark;
    case "AdminAdjust":
      return ShieldCheck;
    case "BookingEarningReversal":
      return Ban;
    case "PlatformFeeRevenue":
      return BadgePercent;
    default:
      return RefreshCcw;
  }
}

export function isIncoming(type: string, amount: number) {
  if (amount > 0) return true;
  if (amount < 0) return false;
  return ["TopUp", "BookingEarning", "Refund", "PayoutReversal", "DisputeCompensation"].includes(type);
}

export default function TxRow({ tx }: { tx: WalletTransactionDto }) {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { t } = useTranslation();
  const Icon = iconForType(tx.type);
  const incoming = isIncoming(tx.type, tx.amount);
  const note = formatWalletNote(tx.note);

  return (
    <View style={styles.row}>
      <View style={[styles.iconBox, incoming ? styles.iconIn : styles.iconOut]}>
        <Icon color={incoming ? theme.success : theme.danger} size={18} strokeWidth={2.2} />
      </View>
      <View style={styles.mid}>
        <View style={styles.titleRow}>
          <AppText display style={styles.title} numberOfLines={1}>{txTypeLabel(tx.type)}</AppText>
          <View style={[styles.directionBadge, incoming ? styles.badgeIn : styles.badgeOut]}>
            <AppText style={[styles.directionText, incoming ? styles.badgeTextIn : styles.badgeTextOut]}>
              {t(`accountWallet:tx.${incoming ? "income" : "expense"}`)}
            </AppText>
          </View>
        </View>
        {note ? (
          <AppText numberOfLines={1} style={styles.note}>{note}</AppText>
        ) : null}
        <AppText style={styles.time}>{formatDateTime(tx.createdAt)}</AppText>
        <AppText style={styles.balance}>
          {t("accountWallet:tx.balanceAfter", { amount: formatMoney(tx.balanceAfter) })}
        </AppText>
      </View>
      <AppText style={[styles.amount, incoming ? styles.amountIn : styles.amountOut]}>
        {incoming ? "+" : "−"}{formatMoney(Math.abs(tx.amount))}
      </AppText>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
    iconIn: { backgroundColor: theme.successSoft },
    iconOut: { backgroundColor: theme.dangerSoft },
    mid: { flex: 1, gap: 1 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    title: { color: theme.text, fontSize: 13.5, fontWeight: "700", flexShrink: 1 },
    directionBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
    badgeIn: { backgroundColor: theme.successSoft },
    badgeOut: { backgroundColor: theme.dangerSoft },
    directionText: { fontSize: 10, fontWeight: "800" },
    badgeTextIn: { color: theme.success },
    badgeTextOut: { color: theme.danger },
    note: { color: theme.muted, fontSize: 12 },
    time: { color: theme.placeholder, fontSize: 11 },
    balance: { color: theme.muted, fontSize: 11 },
    amount: { fontSize: 14, fontWeight: "800" },
    amountIn: { color: theme.success },
    amountOut: { color: theme.danger },
  });
