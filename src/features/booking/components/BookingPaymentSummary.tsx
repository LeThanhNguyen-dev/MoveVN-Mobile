import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { Wallet } from "lucide-react-native";
import { detailFont, useDetailTheme } from "@/features/vehicles/components/detail/detailTheme";
import { bookingPaymentState, escrowStatusPresentation, formatMoney, ownerEscrowSettlement } from "../bookingDisplay";
import type { BookingResponse } from "../types";
import { DetailCard, DetailPill, DetailRow, DetailSectionHeader } from "./detail/BookingDetailUI";

/** Payment history is separate from the original booking price after cancellation. */
export default function BookingPaymentSummary({ booking, owner = false }: { booking: BookingResponse; owner?: boolean }) {
  const { t } = useTranslation();
  const { p } = useDetailTheme();
  const state = bookingPaymentState(booking);
  const noteStyle = { color: p.muted, fontFamily: detailFont.regular, fontSize: 11, lineHeight: 17 };

  if (state.closed) {
    const refund = Math.max(booking.cancellationRefundAmount ?? 0, 0);
    const forfeited = Math.max(booking.cancellationForfeitedAmount ?? 0, 0);
    const pending = booking.escrowStatus === "Held";
    const label = refund > 0 ? booking.escrowStatus === "Refunded" ? "detail.escrowRefunded" : "detail.cancellationPartiallyRefunded"
      : booking.status === "Rejected" ? "status.rejected" : "status.cancelled";
    const rows = [
      ["detail.cancellationRefunded", refund],
      ["detail.cancellationForfeited", forfeited],
      ["detail.cancellationOwnerCompensation", booking.cancellationOwnerCompensation ?? 0],
      ["detail.cancellationPlatformFee", booking.cancellationPlatformFee ?? 0],
    ] as const;
    return (
      <DetailCard>
        <DetailSectionHeader icon={Wallet} title={t("booking:detail.cancellationPaymentTitle")}
          right={<DetailPill label={t(`booking:${label}`)} tone="neutral" />} />
        <View style={styles.rows}>
          {rows.filter(([, amount]) => amount > 0).map(([key, amount]) => (
            <DetailRow key={key} label={t(`booking:${key}`)} value={formatMoney(amount)} />
          ))}
        </View>
        <Text style={noteStyle}>{t(`booking:${pending ? "detail.cancellationSettlementPending" : refund > 0 || forfeited > 0
          ? "detail.cancellationSettledHint" : "detail.cancellationUnpaidHint"}`)}</Text>
      </DetailCard>
    );
  }

  const settlement = ownerEscrowSettlement(booking);
  const escrow = escrowStatusPresentation(booking.escrowStatus);
  const paymentLabel = state.depositPaid ? state.remaining > 0 ? "detail.depositPaid" : "detail.fullyPaid" : "detail.awaitingDeposit";
  return (
    <>
      <DetailCard>
        <DetailSectionHeader icon={Wallet} title={t("booking:detail.paymentSchedule")}
          right={<DetailPill label={t(`booking:${paymentLabel}`)} tone={state.depositPaid ? "mint" : "warn"} />} />
        <View style={styles.rows}>
          <DetailRow label={t(`booking:detail.${state.depositPaid ? "depositPaidAmount" : "depositDueAmount"}`)} value={formatMoney(booking.depositAmount)} />
          {state.remaining > 0 ? <DetailRow
            label={t(`booking:detail.${state.pickupCompleted ? "directPaymentAmount" : "remainingAtPickup"}`)}
            value={formatMoney(state.remaining)} /> : null}
        </View>
        {state.remaining > 0 && state.pickupCompleted ? <Text style={noteStyle}>{t("booking:detail.directPaymentHistoryHint")}</Text> : null}
        <Text style={noteStyle}>{t(`booking:detail.${!state.depositPaid ? "depositPendingOnlineHint" : state.remaining > 0
          ? "depositRemainingHint" : state.released ? "paymentReleasedHint" : "depositFullyPaidHint"}`)}</Text>
      </DetailCard>
      {owner && state.showOwnerSettlement ? (
        <DetailCard style={{ borderColor: p.mintBorder, backgroundColor: p.mintSoft }}>
          <DetailSectionHeader icon={Wallet} tone="mint"
            title={t(`booking:detail.${state.released ? "ownerSettlementReleasedTitle" : "ownerSettlementTitle"}`)}
            right={<DetailPill label={t(escrow.labelKey)} tone={escrow.tone} />} />
          <View style={styles.rows}>
            <DetailRow label={t(`booking:detail.${state.released ? "ownerEscrowReleased" : "ownerEscrowHeld"}`)} value={formatMoney(settlement.held)} />
            {settlement.feeFromEscrow > 0 ? <DetailRow label={t("booking:detail.ownerPlatformFeeDeducted")} value={`-${formatMoney(settlement.feeFromEscrow)}`} tone="danger" /> : null}
            <DetailRow label={t(`booking:detail.${state.released ? "ownerNetReceived" : "ownerNetReceive"}`)} value={formatMoney(settlement.netReceive)} tone="success" strong />
          </View>
          <Text style={noteStyle}>{t(`booking:detail.${state.released ? "ownerSettlementReleasedNote" : "ownerSettlementNote"}`)}</Text>
          {state.remaining > 0 && !state.pickupCompleted ? <Text style={noteStyle}>{t("booking:detail.ownerDirectRemainingHint", { amount: formatMoney(state.remaining) })}</Text> : null}
        </DetailCard>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ rows: { gap: 10 } });
