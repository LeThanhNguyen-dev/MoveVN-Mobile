import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { showAppAlert } from "@/components/appDialog/dialogStore";
import { withdrawDispute, withdrawalErrorMessage } from "@/features/disputes/disputeService";
import type { InspectionReportResponse } from "../types";
import { DetailButton } from "./detail/BookingDetailUI";

type Props = {
  dispute: NonNullable<InspectionReportResponse["activeDispute"]>;
  disabled: boolean;
  onView: () => void;
  onRefresh: () => Promise<void>;
};

export default function CheckoutDisputeActions({ dispute, disabled, onView, onRefresh }: Props) {
  const { t } = useTranslation("disputes");
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);

  async function withdraw() {
    if (lock.current || disabled || !dispute.canWithdraw) return;
    lock.current = true;
    setBusy(true);
    try {
      await withdrawDispute(dispute.id, dispute.updatedAt);
      showAppAlert(t("withdraw.done"));
    } catch (error) {
      showAppAlert(t("withdraw.button"), withdrawalErrorMessage(error));
    } finally {
      await onRefresh();
      lock.current = false;
      setBusy(false);
    }
  }

  return <>
    <DetailButton variant="secondary" disabled={disabled || busy} label={t("viewActive")} onPress={onView} />
    {dispute.canWithdraw && <DetailButton variant="danger" disabled={disabled || busy} busy={busy}
      label={t("withdraw.button")} onPress={() => showAppAlert(t("withdraw.button"), t("withdraw.hint"), [
        { text: t("withdraw.keep"), style: "cancel" },
        { text: t("withdraw.confirm"), style: "destructive", onPress: () => void withdraw() },
      ])} />}
  </>;
}
