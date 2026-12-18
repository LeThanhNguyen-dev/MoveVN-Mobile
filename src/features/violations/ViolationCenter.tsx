import { useCallback, useEffect, useRef } from "react";
import { Modal, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { getSessionGeneration, useAuthStore } from "@/features/auth/hooks/useAuth";
import { useTheme } from "@/theme/useTheme";
import { canReport, closeViolations, useViolationNavigation } from "./violationNavigation";
import ViolationsScreen from "./ViolationsScreen";
import VehicleAppealPanel from "./VehicleAppealPanel";
import { TicketHeader } from "@/features/supportTickets/TicketUi";

export default function ViolationCenter({ userId }: { userId: number }) {
  const state = useViolationNavigation(); useAuthStore(s => s.activeRole); const { theme } = useTheme();
  const { t } = useTranslation("violations");
  const back = useRef(closeViolations); const registerBack = useCallback((action: () => void) => { back.current = action; }, []);
  useEffect(() => () => closeViolations(), []);
  const visible = Boolean(state.entry && state.userId === userId && state.generation === getSessionGeneration() && canReport());
  const vehicleId = state.entry?.restrictionVehicleId;
  return <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={vehicleId ? closeViolations : () => back.current()}>
    {visible && state.entry && <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      {vehicleId ? <>
        <TicketHeader compact title={t("appeal.title")} onBack={closeViolations} />
        <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
          <VehicleAppealPanel key={vehicleId} vehicleId={vehicleId} held />
        </ScrollView>
      </> : <ViolationsScreen key={`${userId}:${state.serial}`} entry={state.entry} onClose={closeViolations} registerBack={registerBack} />}
    </SafeAreaView></SafeAreaProvider>}
  </Modal>;
}
