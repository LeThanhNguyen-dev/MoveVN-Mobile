import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, RefreshCw } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import { getSessionGeneration, useAuthStore } from "@/features/auth/hooks/useAuth";
import { getApiErrorMessage } from "@/services/apiClient";
import { getBookingReviews, type ReviewResponse } from "../reviewService";
import { closeReviewPanel, useReviewNavigation, type ReviewEntry } from "../reviewNavigation";
import ReviewReplyBox from "./ReviewReplyBox";

function ReviewContent({ entry, userId }: { entry: ReviewEntry; userId: number }) {
  const { theme } = useTheme(); const { t, i18n } = useTranslation();
  const [reviews, setReviews] = useState<ReviewResponse[]>([]); const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""); const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(""); setReviews([]);
    void getBookingReviews(entry.bookingId, controller.signal).then(items => {
      if (!controller.signal.aborted) setReviews(items.filter(item => item.bookingId === entry.bookingId).sort((a, b) => Number(b.id === entry.reviewId) - Number(a.id === entry.reviewId)));
    }).catch(cause => { if (!controller.signal.aborted) setError(getApiErrorMessage(cause, t("mobile:memberParity.review.loadFailed"))); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [entry.bookingId, entry.reviewId, userId, reload]);
  return <><View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("common:closeAction")} onPress={closeReviewPanel} style={{ padding: 12 }}><ArrowLeft color={theme.text} /></Pressable>
    <AppText display style={{ flex: 1, color: theme.text, fontSize: 18, fontWeight: "700" }}>{t("mobile:memberParity.review.tripTitle")}</AppText>
    <Pressable accessibilityRole="button" accessibilityLabel={t("common:reviewReply.sectionAria")} onPress={() => setReload(value => value + 1)} style={{ padding: 12 }}><RefreshCw color={theme.brand} size={20} /></Pressable>
  </View><ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
    {loading ? <ActivityIndicator color={theme.brand} /> : error ? <AppText accessibilityRole="alert" style={{ color: theme.danger }}>{error}</AppText> : <>
      {!reviews.length && <AppText style={{ color: theme.muted }}>{t("mobile:memberParity.review.empty")}</AppText>}
      {entry.reviewId && reviews.length > 0 && !reviews.some(item => item.id === entry.reviewId) ? <AppText accessibilityRole="alert" style={{ color: theme.muted }}>{t("mobile:memberParity.review.missing")}</AppText> : null}
      {reviews.map(review => <View key={review.id} style={{ padding: 14, borderRadius: 16, borderWidth: 1, borderColor: review.id === entry.reviewId ? theme.brand : theme.border, backgroundColor: theme.surface, gap: 8 }}>
        <AppText style={{ color: theme.text, fontWeight: "700", fontSize: 14 }}>{review.reviewerName}</AppText>
        <AppText style={{ color: "#B7791F" }}>{"★".repeat(review.rating)}{"☆".repeat(Math.max(0, 5 - review.rating))}</AppText>
        <AppText style={{ color: theme.muted, fontSize: 11 }}>{new Date(review.createdAt).toLocaleDateString(i18n.language === "en" ? "en-GB" : "vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</AppText>
        <AppText selectable style={{ color: theme.text, lineHeight: 22 }}>{review.comment}</AppText>
        <ReviewReplyBox reviewId={review.id} revieweeId={review.revieweeId} reply={review.reply} canReply={review.revieweeId === userId && review.reviewerId !== userId}
          onSaved={updated => setReviews(values => values.map(item => item.id === updated.id ? updated : item))} onReload={() => setReload(value => value + 1)} />
      </View>)}
    </>}
  </ScrollView></>;
}

export default function ReviewCenter({ userId }: { userId: number }) {
  const navigation = useReviewNavigation(); const role = useAuthStore(state => state.activeRole); const { theme } = useTheme();
  useEffect(() => () => closeReviewPanel(), []);
  const visible = !!navigation.entry && navigation.userId === userId && navigation.generation === getSessionGeneration() && (role === "Owner" || role === "Customer");
  return <Modal visible={visible} onRequestClose={closeReviewPanel} animationType="slide" presentationStyle="fullScreen">
    {visible && navigation.entry && <SafeAreaProvider><SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}><ReviewContent key={`${userId}:${navigation.serial}`} entry={navigation.entry} userId={userId} /></SafeAreaView></SafeAreaProvider>}
  </Modal>;
}
