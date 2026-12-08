import { Headphones, Scale } from "lucide-react-native";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { openSupportTickets } from "@/features/supportTickets/ticketNavigation";
import { DetailButton } from "./detail/BookingDetailUI";

export default function BookingHelpActions({ bookingId, onDispute, disabled = false }: { bookingId: number; onDispute: () => void; disabled?: boolean }) {
  const { t } = useTranslation();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    <DetailButton variant="ghost" icon={Headphones} label={t("booking:detail.support")} disabled={disabled} onPress={() => openSupportTickets({ bookingId })} style={{ flexGrow: 1, flexBasis: 130, minWidth: 0 }} />
    <DetailButton variant="ghost" icon={Scale} label={t("disputes:bookingAction")} disabled={disabled} onPress={onDispute} style={{ flexGrow: 1, flexBasis: 130, minWidth: 0 }} />
  </View>;
}
