import { Check, RotateCcw } from "lucide-react-native";
import { Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/theme/useTheme";
import { detailFont as font } from "@/features/vehicles/components/detail/detailTheme";
import type { BookingResponse, InspectionReportResponse } from "../types";
import { checkoutPaymentState, checkoutPhases } from "../bookingPhases";

export default function ReturnProgress({ booking, report, role }: {
  booking: BookingResponse; report?: InspectionReportResponse; role: "Owner" | "Customer";
}) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  if (!["InProgress", "Returning", "Returned", "Completed"].includes(booking.status)) return null;
  const payment = checkoutPaymentState(booking, report);
  const steps = checkoutPhases(booking, report);
  const hint = booking.status === "Completed" && !payment.blocked ? "complete"
    : !report || report.requiresRevision ? "report" : !["Returned", "Completed"].includes(booking.status) ? "customer"
      : payment.blocked ? role === "Owner" && payment.external > 0 ? "receiveMoney" : "payment" : "receipt";
  const guidance = t(`booking:phases.checkoutHint.${hint}`);
  const doneCount = steps.filter((step) => step.state === "done").length;
  return <View style={{ backgroundColor: theme.infoSoft, borderRadius: 20, padding: 14, gap: 12, borderWidth: 1, borderColor: theme.infoBorder }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
      <View style={{ width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: theme.surface }}>
        <RotateCcw color={theme.info} size={15} strokeWidth={2.1} />
      </View>
      <Text accessibilityRole="header" style={{ flex: 1, color: theme.text, fontFamily: font.display, fontSize: 14, lineHeight: 19 }}>{t("booking:phases.checkoutTitle")}</Text>
      <Text style={{ color: theme.info, fontFamily: font.bold, fontSize: 10 }}>{t("mobile:inspection.returnProgress.progress", { done: doneCount, total: steps.length })}</Text>
    </View>
    <View style={{ gap: 9 }}>
      {steps.map((step, index) => (
        <View key={step.id} style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
          <View style={{
            width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center",
            backgroundColor: step.state === "done" ? theme.successSoft : theme.surface,
            borderWidth: 1, borderColor: step.state === "done" ? theme.success : step.state === "current" ? "#D6A11A" : theme.border,
          }}>
            {step.state === "done" ? <Check color={theme.success} size={12} strokeWidth={3} /> : <Text style={{ color: theme.muted, fontFamily: font.bold, fontSize: 9 }}>{index + 1}</Text>}
          </View>
          <Text style={{ flex: 1, color: step.state === "upcoming" ? theme.muted : theme.text, fontFamily: step.state === "current" ? font.semibold : font.regular, fontSize: 12 }}>{t(`booking:phases.checkout.${step.id}`)}</Text>
        </View>
      ))}
    </View>
    <Text accessibilityLiveRegion="polite" style={{ color: theme.text, fontFamily: font.regular, fontSize: 10.5, lineHeight: 16 }}>{guidance}</Text>
  </View>;
}
