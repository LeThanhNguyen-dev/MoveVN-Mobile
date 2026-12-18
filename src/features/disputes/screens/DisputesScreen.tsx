import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "@/theme/useTheme";
import { getBookingById } from "@/features/booking/bookingService";
import { getMyDisputes } from "@/features/disputes/disputeService";
import { getApiErrorMessage } from "@/services/apiClient";

import CreateDisputeScreen, { type DisputeCreatePrefill } from "@/features/disputes/screens/CreateDisputeScreen";
import DisputeDetailScreen from "@/features/disputes/screens/DisputeDetailScreen";
import DisputeListScreen from "@/features/disputes/screens/DisputeListScreen";

export type { DisputeCreatePrefill };

type DisputeView = { name: "list" } | { name: "detail"; id: number } | { name: "create" };

// Cụm tranh chấp dùng chung cho Customer/Owner (mở từ tab Tài khoản,
// có thể điền sẵn từ màn chi tiết booking).
// Khi mở từ chi tiết booking (deep-link, initialCreate != null), caller có thể
// truyền onExit để nút back quay về đúng trang gốc thay vì rớt vào danh sách.
export default function DisputesScreen({
  role,
  fromCheckout = false,
  initialCreate,
  initialDetailId,
  onConsumedInitial,
  onBack,
  onOpenBooking,
  onRouteChange,
  onExit,
}: {
  role: "Customer" | "Owner";
  fromCheckout?: boolean;
  initialCreate?: DisputeCreatePrefill | null;
  initialDetailId?: number | null;
  onConsumedInitial?: () => void;
  onBack: () => void;
  onOpenBooking?: (bookingId: number) => void;
  onRouteChange?: (view: DisputeView["name"]) => void;
  onExit?: () => void;
}) {
  const [view, setView] = useState<DisputeView>(() =>
    initialDetailId ? { name: "detail", id: initialDetailId } : initialCreate ? { name: "create" } : { name: "list" },
  );
  const [prefill, setPrefill] = useState<DisputeCreatePrefill | null>(initialCreate ?? null);
  const { t } = useTranslation();
  const { theme } = useTheme();
  const [checking, setChecking] = useState(!!initialCreate?.bookingId && !initialDetailId);
  const [entryError, setEntryError] = useState("");
  const [retry, setRetry] = useState(0);
  const [bookingKeyword, setBookingKeyword] = useState("");
  const [entry] = useState(initialCreate);
  useEffect(() => {
    if (!entry?.bookingId || initialDetailId) return;
    let cancelled = false;
    setChecking(true);
    setEntryError("");
    void (async () => {
      try {
        const booking = await getBookingById(entry.bookingId!);
        const matches = [];
        let page = 1;
        let totalPages = 1;
        do {
          const result = await getMyDisputes({ keyword: booking.bookingCode, page, pageSize: 50 });
          if (cancelled) return;
          matches.push(...result.items.filter(item => item.bookingId === entry.bookingId && (!fromCheckout || (item.status !== "Resolved" && item.reportType !== "TrafficFine"))));
          totalPages = result.totalPages;
          page++;
        } while (page <= totalPages && matches.length < 2);
        if (cancelled) return;
        setBookingKeyword(booking.bookingCode);
        setView(matches.length === 1 ? { name: "detail", id: matches[0]!.id } : matches.length > 1 ? { name: "list" } : { name: "create" });
      } catch (error) {
        if (!cancelled) setEntryError(getApiErrorMessage(error, t("disputes:errors.loadListFailed")));
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => { cancelled = true; };
  }, [entry, initialDetailId, retry, t, fromCheckout]);
  // Chốt chế độ deep-link lúc mount — tránh đổi luồng giữa chừng khi prefill được consume.
  const [isDeepLink] = useState(() => initialCreate != null);

  function exitToOrigin() {
    setPrefill(null);
    onConsumedInitial?.();
    if (onExit) onExit();
    else onBack();
  }

  useEffect(() => {
    onRouteChange?.(view.name);
  }, [view.name, onRouteChange]);

  function openCreate(next?: DisputeCreatePrefill) {
    setPrefill(next ?? null);
    onConsumedInitial?.();
    setView({ name: "create" });
  }

  if (checking || entryError) return <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: theme.background }}>
    {checking ? <ActivityIndicator color={theme.brand} accessibilityLabel={t("disputes:detail.loading")} /> : <>
      <Text accessibilityRole="alert" style={{ color: theme.text }}>{entryError}</Text>
      <Pressable accessibilityRole="button" onPress={() => setRetry(value => value + 1)} style={{ padding: 14 }}><Text style={{ color: theme.brand }}>{t("common:retry")}</Text></Pressable>
    </>}
    <Pressable accessibilityRole="button" onPress={exitToOrigin} style={{ padding: 14 }}><Text style={{ color: theme.text }}>{t("common:back")}</Text></Pressable>
  </View>;

  if (view.name === "detail") {
    return (
      <DisputeDetailScreen
        disputeId={view.id}
        role={role}
        onOpenBooking={onOpenBooking}
        onBack={() => {
          // Vừa tạo từ chi tiết booking xong mà back thì về lại booking đó.
          if (isDeepLink && onExit) exitToOrigin();
          else setView({ name: "list" });
        }}
      />
    );
  }

  if (view.name === "create") {
    return (
      <CreateDisputeScreen
        role={role}
        initial={prefill}
        onBack={() => {
          // Vào từ booking nào thì Hủy/back về đúng trang đó.
          if (isDeepLink && onExit) exitToOrigin();
          else {
            setPrefill(null);
            setView({ name: "list" });
          }
        }}
        onCreated={(id) => {
          setPrefill(null);
          setView({ name: "detail", id });
        }}
      />
    );
  }

  return <DisputeListScreen initialKeyword={bookingKeyword} onBack={isDeepLink ? exitToOrigin : onBack} onOpenDetail={(id) => setView({ name: "detail", id })} onOpenBooking={onOpenBooking} onCreate={() => openCreate(isDeepLink ? entry ?? undefined : undefined)} />;
}
