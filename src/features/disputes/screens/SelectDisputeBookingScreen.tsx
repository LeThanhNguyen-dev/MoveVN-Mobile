import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import type { BookingResponse } from "@/features/booking/types";
import { formatDateTime, formatMoney } from "@/features/booking/utils/format";
import BookingStatusBadge from "@/features/booking/components/BookingStatusBadge";
import { isDisputeBookingEligible } from "@/features/disputes/disputeModel";

const searchText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

// Màn chọn booking riêng cho luồng tạo tranh chấp — thay cho list inline
// trong form (từng bị tràn đè các trường khác). Dùng FlatList ảo hóa nên
// danh sách dài vẫn mượt, mỗi dòng có badge trạng thái TV + thông tin đủ để chọn.
export default function SelectDisputeBookingScreen({
  role,
  reportType,
  bookings,
  loading,
  error,
  onRetry,
  selectedId,
  lockedBooking,
  onSelect,
  onBack,
}: {
  role: "Customer" | "Owner";
  reportType: string;
  bookings: BookingResponse[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  selectedId: string;
  lockedBooking: BookingResponse | null;
  onSelect: (booking: BookingResponse) => void;
  onBack: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [query, setQuery] = useState("");

  const eligible = useMemo(() => {
    const words = searchText(query).trim().split(/\s+/).filter(Boolean);
    const candidates = lockedBooking && !bookings.some(booking => booking.id === lockedBooking.id)
      ? [lockedBooking, ...bookings] : bookings;
    const now = Date.now();
    return candidates.filter(booking =>
      isDisputeBookingEligible(booking, reportType, now) &&
      words.every(word => searchText([
        booking.bookingCode,
        booking.vehicleName,
        booking.vehicleDetails?.licensePlate,
        booking.ownerName,
        booking.customerName,
      ].filter(Boolean).join(" ")).includes(word)),
    );
  }, [bookings, reportType, query, lockedBooking]);

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile:dispute.a11y.backToForm")}
          onPress={onBack}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>{t("mobile:dispute.selectBooking.title")}</Text>
        <View style={styles.backButtonPlaceholder} />
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t("disputes:create.bookingSearch")}
          placeholderTextColor={theme.placeholder}
          style={styles.input}
        />
        <Text style={styles.muted}>
          {reportType === "TrafficFine"
            ? t("mobile:dispute.selectBooking.hintTrafficFine")
            : t("mobile:dispute.selectBooking.hintWindow")}{" "}
          {t("disputes:create.bookingResults", { count: eligible.length })}
        </Text>
      </View>

      {error ? <View style={{ gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
        <Text accessibilityRole="alert" style={{ color: theme.danger, fontSize: 13 }}>{error}</Text>
        <Pressable accessibilityRole="button" onPress={onRetry} style={{ alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: theme.dangerBorder, backgroundColor: theme.dangerSoft }}>
          <Text style={{ color: theme.danger, fontSize: 13, fontWeight: "600" }}>{t("disputes:documents.retry")}</Text>
        </Pressable>
      </View> : null}
      {loading ? (
        <ActivityIndicator color={theme.brand} style={styles.loader} />
      ) : (
        <FlatList
          data={eligible}
          keyExtractor={(b) => String(b.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.muted}>{t("disputes:create.bookingNoResults")}</Text>}
          renderItem={({ item }) => {
            const active = selectedId === String(item.id);
            const counterpart = role === "Owner"
              ? item.customerName ? `${t("disputes:create.customerLabel")}: ${item.customerName}` : ""
              : item.ownerName ? `${t("disputes:create.ownerLabel")}: ${item.ownerName}` : "";
            return (
              <Pressable
                onPress={() => onSelect(item)}
                style={[styles.card, active && styles.cardActive]}
              >
                <View style={styles.cardHeader}>
                  <Text numberOfLines={1} style={[styles.bookingCode, active && styles.bookingCodeActive]}>
                    {item.bookingCode}
                  </Text>
                  <BookingStatusBadge status={item.status} />
                </View>
                  {item.vehicleName ? (
                    <Text numberOfLines={1} style={styles.vehicle}>{item.vehicleName}</Text>
                  ) : null}
                {item.vehicleDetails?.licensePlate ? <Text style={styles.muted}>{item.vehicleDetails.licensePlate}</Text> : null}
                <Text style={styles.muted}>
                  {formatDateTime(item.startDate)} → {formatDateTime(item.endDate)}
                </Text>
                <View style={styles.cardFooter}>
                  <Text style={styles.money}>{formatMoney(item.totalAmount)}</Text>
                  {counterpart ? (
                    <Text numberOfLines={1} style={styles.counterpart}>{counterpart}</Text>
                  ) : null}
                  {active ? <Text style={styles.picked}>{t("mobile:dispute.selectBooking.picked")}</Text> : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingTop: 2,
      paddingBottom: 8,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border,
    },
    backButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.surfaceAlt,
      alignItems: "center",
      justifyContent: "center",
    },
    backButtonPlaceholder: { width: 32, height: 32 },
    backText: { color: theme.text, fontSize: 22, fontWeight: "600", marginTop: -2 },
    headerTitle: { color: theme.text, fontSize: 16, fontWeight: "600" },
    searchWrap: { paddingHorizontal: 16, paddingTop: 12, gap: 6 },
    input: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: theme.text,
      fontSize: 14,
    },
    muted: { color: theme.muted, fontSize: 13 },
    loader: { marginTop: 32 },
    list: { gap: 10, paddingHorizontal: 16, paddingVertical: 12, paddingBottom: 24 },
    card: {
      gap: 4,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      borderRadius: 16,
      padding: 14,
    },
    cardActive: { borderColor: theme.brand, backgroundColor: theme.brandSoft },
    cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    bookingCode: { color: theme.text, fontSize: 15, fontWeight: "600", flex: 1 },
    bookingCodeActive: { color: theme.brand },
    vehicle: { color: theme.text, fontSize: 13, fontWeight: "600" },
    cardFooter: { flexDirection: "row", alignItems: "center", gap: 8 },
    money: { color: theme.text, fontSize: 13, fontWeight: "600" },
    counterpart: { color: theme.muted, fontSize: 12, flex: 1 },
    picked: { color: theme.brand, fontSize: 12, fontWeight: "600" },
  });
