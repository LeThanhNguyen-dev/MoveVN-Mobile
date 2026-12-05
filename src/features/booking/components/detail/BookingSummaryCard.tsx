import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Car, CircleCheck, Clock3, KeyRound, PackageCheck, UserRound, Wallet } from "lucide-react-native";
import {
  detailFont as font,
  useDetailTheme,
  type DetailPalette,
} from "@/features/vehicles/components/detail/detailTheme";
import type { BookingResponse, InspectionReportResponse } from "@/features/booking/types";
import { actualHandoverTimes, formatVietnamDateTime } from "@/features/booking/bookingDisplay";
import { bookingStatusLabel, formatDate, formatMoney } from "@/features/booking/utils/format";
import { DetailPill, DetailStat, DetailSummaryCard } from "./BookingDetailUI";

import BookedVehicleDetails from "./BookedVehicleDetails";

type PillTone = "brand" | "mint" | "warn" | "danger" | "neutral";

function statusTone(status: string): PillTone {
  if (status === "Completed") return "mint";
  if (status === "Cancelled" || status === "Rejected") return "danger";
  if (status === "Pending" || status === "Approved") return "warn";
  return "brand";
}

/** Card tóm tắt chuyến đi / đơn thuê: ảnh xe vuông nhỏ, thông tin hai bên và mốc nhận - trả xe. */
export default function BookingSummaryCard({
  booking,
  reports = [],
  imageUri,
  onOpenVehicle,
  onOpenUserProfile,
}: {
  booking: BookingResponse;
  reports?: InspectionReportResponse[];
  imageUri: string | null;
  onOpenVehicle?: () => void;
  onOpenUserProfile?: (userId: number) => void;
}) {
  const { p } = useDetailTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(p), [p]);
  const [showVehicle, setShowVehicle] = useState(false);
  const toggleVehicle = () => setShowVehicle(value => !value);
  const actualTimes = actualHandoverTimes(booking, reports);
  const vehicleName = booking.vehicleName || t("booking:list.vehicleFallback", { id: booking.vehicleId });
  const ownerName = booking.ownerName || `#${booking.ownerId}`;
  const customerName = booking.customerName || `#${booking.customerId}`;

  return (
    <DetailSummaryCard style={styles.card}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button" accessibilityState={{ expanded: showVehicle }}
          accessibilityLabel={t("mobile:trip.summary.viewVehicle", { name: vehicleName })}
          onPress={toggleVehicle}
          style={styles.photoWrap}
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="cover" />
          ) : (
            <View style={[styles.photo, styles.photoFallback]}>
              <Car color={p.faint} size={28} strokeWidth={1.8} />
              <Text style={styles.photoFallbackText}>MoveVN</Text>
            </View>
          )}
        </Pressable>

        <View style={styles.info}>
          <Text style={styles.kicker} numberOfLines={1}>
            {booking.bookingCode}
          </Text>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showVehicle }} onPress={toggleVehicle}>
            <Text style={styles.title} numberOfLines={2}>
              {vehicleName}
            </Text>
          </Pressable>
          <View style={styles.meta}>
            <Pressable
              accessibilityRole={onOpenUserProfile ? "link" : undefined}
              disabled={!onOpenUserProfile}
              onPress={() => onOpenUserProfile?.(booking.ownerId)}
              style={styles.metaItem}
            >
              <UserRound color={p.muted} size={12} strokeWidth={2.1} />
              <Text style={styles.metaText} numberOfLines={1}>
                {t("mobile:trip.summary.ownerLine", { name: ownerName })}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole={onOpenUserProfile ? "link" : undefined}
              disabled={!onOpenUserProfile}
              onPress={() => onOpenUserProfile?.(booking.customerId)}
              style={styles.metaItem}
            >
              <UserRound color={p.muted} size={12} strokeWidth={2.1} />
              <Text style={styles.metaText} numberOfLines={1}>
                {t("mobile:trip.summary.customerLine", { name: customerName })}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {showVehicle ? <BookedVehicleDetails booking={booking} onOpenListing={onOpenVehicle} /> : null}

      <View style={styles.facts}>
        <DetailStat icon={KeyRound} label={t("booking:detail.pickup")} value={formatDate(booking.startDate)} />
        <DetailStat icon={PackageCheck} label={t("booking:detail.return")} value={formatDate(booking.endDate)} />
        <DetailStat icon={Clock3} label={t("mobile:trip.summary.durationLabel")} value={t("mobile:trip.summary.durationValue", { days: booking.totalDays })} tone="brand" />
        <DetailStat icon={Wallet} label={t("mobile:trip.summary.depositLabel")} value={formatMoney(booking.depositAmount)} />
      </View>

      {(actualTimes.pickup || actualTimes.returned) ? (
        <View style={styles.actualTimes}>
          {actualTimes.pickup ? (
            <View style={styles.actualTimeRow}>
              <CircleCheck color={p.mint} size={16} strokeWidth={2.2} />
              <View style={styles.actualTimeBody}>
                <Text style={styles.actualTimeLabel}>{t("booking:detail.actualPickupTime")}</Text>
                <Text style={styles.actualTimeValue}>{formatVietnamDateTime(actualTimes.pickup)}</Text>
              </View>
            </View>
          ) : null}
          {actualTimes.returned ? (
            <View style={styles.actualTimeRow}>
              <CircleCheck color={p.mint} size={16} strokeWidth={2.2} />
              <View style={styles.actualTimeBody}>
                <Text style={styles.actualTimeLabel}>{t("booking:detail.actualReturnTime")}</Text>
                <Text style={styles.actualTimeValue}>{formatVietnamDateTime(actualTimes.returned)}</Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.priceRow}>
        <View style={styles.priceMeta}>
          <DetailPill label={bookingStatusLabel(booking.status)} tone={statusTone(booking.status)} />
          <Text style={styles.created} numberOfLines={1}>
            {t("mobile:trip.summary.createdAt", { date: formatDate(booking.createdAt) })}
          </Text>
        </View>
        <View style={styles.priceBlock}>
          <Text style={styles.priceLabel}>{t("booking:create.total")}</Text>
          <Text style={styles.price} numberOfLines={1}>
            {formatMoney(booking.totalAmount)}
          </Text>
        </View>
      </View>
    </DetailSummaryCard>
  );
}

const createStyles = (p: DetailPalette) =>
  StyleSheet.create({
    // Rộng hơn các card nội dung một chút để card nhận/trả xe nổi bật hơn.
    card: { marginTop: 12, marginHorizontal: 8 },
    top: { flexDirection: "row", gap: 12 },
    photoWrap: { flexShrink: 0 },
    photo: { width: 104, height: 104, borderRadius: 18, backgroundColor: p.surfaceAlt },
    photoFallback: { alignItems: "center", justifyContent: "center", gap: 3 },
    photoFallbackText: { color: p.faint, fontFamily: font.bold, fontSize: 9.5, letterSpacing: 0.5 },
    info: { flex: 1, minWidth: 0, gap: 4 },
    kicker: {
      color: p.brand,
      fontFamily: font.extraBold,
      fontSize: 9,
      letterSpacing: 0.8,
      textTransform: "uppercase",
    },
    title: {
      color: p.ink,
      fontFamily: font.display,
      fontSize: 17,
      lineHeight: 21,
      letterSpacing: -0.3,
    },
    meta: { gap: 3, marginTop: 2 },
    metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
    metaText: { color: p.muted, fontFamily: font.medium, fontSize: 10.5, flexShrink: 1 },
    priceRow: {
      flexDirection: "row",
      alignItems: "flex-end",
      justifyContent: "space-between",
      gap: 10,
      marginTop: 12,
    },
    priceMeta: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
    created: { color: p.faint, fontFamily: font.medium, fontSize: 10 },
    priceBlock: { alignItems: "flex-end", flexShrink: 0 },
    priceLabel: {
      color: p.faint,
      fontFamily: font.bold,
      fontSize: 8.5,
      letterSpacing: 0.6,
      textTransform: "uppercase",
      marginBottom: 1,
    },
    price: {
      color: p.brand,
      fontFamily: font.display,
      fontSize: 18,
      lineHeight: 22,
      letterSpacing: -0.4,
      fontVariant: ["tabular-nums"],
    },
    facts: {
      flexDirection: "row",
      alignItems: "stretch",
      marginTop: 12,
      paddingVertical: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: p.line,
      backgroundColor: p.surfaceSoft,
    },
    actualTimes: {
      gap: 8,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderColor: p.line,
    },
    actualTimeRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    actualTimeBody: { flex: 1, minWidth: 0 },
    actualTimeLabel: { color: p.muted, fontFamily: font.bold, fontSize: 10.5 },
    actualTimeValue: {
      color: p.ink,
      fontFamily: font.semibold,
      fontSize: 12,
      lineHeight: 17,
      marginTop: 1,
      fontVariant: ["tabular-nums"],
    },
  });
