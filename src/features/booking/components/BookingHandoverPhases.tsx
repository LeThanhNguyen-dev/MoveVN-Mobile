import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import ContractBlock from "@/features/contracts/components/ContractBlock";
import { bookingPhases, type BookingContractState, type BookingPhaseId } from "../bookingPhases";
import type { BookingResponse, InspectionReportResponse } from "../types";
import BookingStepFrame from "./BookingStepFrame";
import InspectionSummaryLink from "./InspectionSummaryLink";

export default function BookingHandoverPhases({ booking, reports, userId, owner, onChanged, onOpen, onPhaseChange }: {
  booking: BookingResponse; reports: InspectionReportResponse[]; userId: number; owner: boolean;
  onChanged: () => void; onOpen: (type: "CheckIn" | "CheckOut") => void;
  onPhaseChange?: (phase: BookingPhaseId | null) => void;
}) {
  const { t } = useTranslation("booking");
  const [contractState, setContracts] = useState<{ bookingId: number; items: BookingContractState[] } | null>(null);
  const loaded = useCallback((items: BookingContractState[]) => setContracts({ bookingId: booking.id, items }), [booking.id]);
  const phases = bookingPhases(booking, reports, contractState?.bookingId === booking.id ? contractState.items : undefined);
  const current = phases.find(phase => phase.state === "current")?.id ?? null;
  useEffect(() => { onPhaseChange?.(current); }, [current, onPhaseChange]);
  return <View accessibilityLabel={t("phases.title")} style={{ gap: 18 }}>
    {phases.map(phase => <BookingStepFrame key={phase.id} phase={phase}>
      {phase.id === "Contract" ? <ContractBlock key={booking.id} restricted={!!booking.restrictionCode} bookingStatus={booking.status} bookingId={booking.id} userId={userId} canManage={owner} onChanged={onChanged} onContractsLoaded={loaded} />
        : <View style={{ paddingHorizontal: 14, paddingVertical: 8 }}><InspectionSummaryLink booking={booking} type={phase.id} phase={phase} report={reports.find(report => report.type === phase.id)} onPress={() => onOpen(phase.id as "CheckIn" | "CheckOut")} /></View>}
    </BookingStepFrame>)}
  </View>;
}
