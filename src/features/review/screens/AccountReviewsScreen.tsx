import { useEffect, useMemo, useState } from "react";
import { BackHandler, Pressable, RefreshControl, ScrollView, StyleSheet, View, ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CarFront, ChevronLeft, ChevronRight, MessageSquareText, Star } from "lucide-react-native";
import AppText from "@/components/AppText";
import ProfileAvatar from "@/features/users/components/ProfileAvatar";
import ProfileStars from "@/features/users/components/ProfileStars";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getApiErrorMessage } from "@/services/apiClient";
import { useTheme } from "@/theme/useTheme";
import { detailFont as font } from "@/features/vehicles/components/detail/detailTheme";
import ReviewReplyBox from "../components/ReviewReplyBox";
import { getMyReviews, type AccountReviewDirection, type AccountReviewRole, type AccountReviewResponse } from "../reviewService";

type Props = { onBack: () => void; onOpenBooking: (bookingId: number, bookingRole: "Owner" | "Customer") => void };

export default function AccountReviewsScreen({ onBack, onOpenBooking }: Props) {
  const { theme } = useTheme();
  const { t, i18n } = useTranslation();
  const userId = useAuthStore(state => state.user?.userId);
  const activeRole = useAuthStore(state => state.activeRole);
  const [direction, setDirection] = useState<AccountReviewDirection>("received");
  const [role, setRole] = useState<AccountReviewRole>(activeRole === "Owner" ? "owner" : "customer");
  const [rating, setRating] = useState<number | undefined>();
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [data, setData] = useState<Awaited<ReturnType<typeof getMyReviews>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => { onBack(); return true; });
    return () => listener.remove();
  }, [onBack]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(""); setData(null);
    void getMyReviews(direction, role, page, rating, controller.signal)
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(cause => { if (!controller.signal.aborted) setError(getApiErrorMessage(cause, t("mobile:account.reviews.loadError"))); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [direction, role, page, rating, reload, t]);

  const chooseDirection = (value: AccountReviewDirection) => { setDirection(value); setRating(undefined); setPage(1); };
  const chooseRole = (value: AccountReviewRole) => { setRole(value); setRating(undefined); setPage(1); };
  const average = data?.averageRating;
  const filterOptions: Array<number | undefined> = [undefined, 5, 4, 3, 2, 1];

  return <View style={styles.screen}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("booking:detail.back")} onPress={onBack} style={styles.backButton}>
        <ArrowLeft color={theme.text} size={20} strokeWidth={2.2} />
      </Pressable>
      <View style={styles.headerCopy}>
        <AppText style={styles.kicker}>{t("mobile:account.reviews.kicker")}</AppText>
        <AppText display style={styles.title}>{t("mobile:account.reviews.title")}</AppText>
        <AppText style={styles.subtitle}>{t("mobile:account.reviews.subtitle")}</AppText>
      </View>
    </View>

    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => setReload(value => value + 1)} tintColor={theme.brand} />}>
      <View style={styles.segment} accessibilityRole="tablist" accessibilityLabel={t("mobile:account.reviews.directionLabel")}>
        {(["received", "written"] as const).map(value => {
          const selected = direction === value;
          return <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => chooseDirection(value)} style={[styles.segmentButton, selected && styles.segmentSelected]}>
            <AppText style={[styles.segmentText, selected && styles.segmentTextSelected]}>{t(`mobile:account.reviews.${value}`)}</AppText>
          </Pressable>;
        })}
      </View>

      <View style={styles.roleRow} accessibilityRole="tablist" accessibilityLabel={t("mobile:account.reviews.roleLabel")}>
        {(["owner", "customer"] as const).map(value => {
          const selected = role === value;
          return <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => chooseRole(value)} style={[styles.roleChip, selected && styles.roleChipSelected]}>
            <AppText style={[styles.roleChipText, selected && styles.roleChipTextSelected]}>{t(`mobile:account.reviews.role.${value}`)}</AppText>
          </Pressable>;
        })}
      </View>
      <AppText style={styles.roleHint}>{t(`mobile:account.reviews.hint.${direction}.${role}`)}</AppText>

      {data ? <View accessibilityLabel={t("mobile:account.reviews.summaryLabel")} style={styles.summary}>
        <View style={styles.scoreColumn}>
          <AppText display style={styles.score}>{average == null ? "—" : average.toFixed(1)}</AppText>
          {average != null ? <ProfileStars rating={average} size={11} /> : null}
          <AppText style={styles.reviewTotal}>{t("mobile:account.reviews.total", { count: data.totalReviews })}</AppText>
        </View>
        <View style={styles.distribution}>
          {[5, 4, 3, 2, 1].map(star => {
            const count = data.ratingCounts[String(star)] ?? 0;
            const ratio = data.totalReviews ? Math.round(count / data.totalReviews * 100) : 0;
            return <View key={star} style={styles.distributionRow}>
              <AppText style={styles.starLabel}>{t("mobile:account.reviews.starCount", { count: star })}</AppText>
              <View style={styles.track}><View style={[styles.trackFill, { width: `${ratio}%` }]} /></View>
              <AppText style={styles.starCount}>{count}</AppText>
            </View>;
          })}
        </View>
      </View> : null}

      <View style={styles.listHead}>
        <AppText style={styles.listCount}>{t("mobile:account.reviews.filteredCount", { count: data?.totalCount ?? 0 })}</AppText>
        <AppText style={styles.newest}>{t("mobile:account.reviews.newest")}</AppText>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ratingRow}>
        {filterOptions.map(value => {
          const selected = rating === value;
          return <Pressable key={value ?? "all"} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => { setRating(value); setPage(1); }} style={[styles.ratingChip, selected && styles.ratingChipSelected]}>
            <AppText style={[styles.ratingChipText, selected && styles.ratingChipTextSelected]}>{value == null ? t("mobile:account.reviews.allRatings") : t("mobile:account.reviews.starCount", { count: value })}</AppText>
          </Pressable>;
        })}
      </ScrollView>

      {loading && !data ? <View style={styles.center}><ActivityIndicator color={theme.brand} /><AppText style={styles.centerText}>{t("mobile:account.reviews.loading")}</AppText></View>
        : error ? <View style={styles.errorBox}><AppText accessibilityRole="alert" style={styles.errorText}>{error}</AppText><Pressable accessibilityRole="button" onPress={() => setReload(value => value + 1)} style={styles.retryButton}><AppText style={styles.retryText}>{t("common:retry")}</AppText></Pressable></View>
          : data?.items.length ? <View style={styles.reviewList}>
            {data.items.map(review => <ReviewCard key={`${direction}:${review.id}`} review={review} direction={direction} userId={userId ?? 0} locale={i18n.language === "en" ? "en-GB" : "vi-VN"} onOpenBooking={onOpenBooking} />)}
          </View> : <View style={styles.empty}>
            <MessageSquareText color={theme.faint} size={28} strokeWidth={1.8} />
            <AppText style={styles.emptyTitle}>{t(rating == null ? `mobile:account.reviews.empty.${direction}` : "mobile:account.reviews.noMatches")}</AppText>
            <AppText style={styles.emptyCopy}>{t(rating == null ? `mobile:account.reviews.emptyHint.${direction}` : "mobile:account.reviews.clearRating")}</AppText>
          </View>}

      {data && data.totalPages > 1 ? <View style={styles.pagination}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:account.reviews.previous")} disabled={page <= 1} onPress={() => setPage(value => value - 1)} style={[styles.pageButton, page <= 1 && styles.disabled]}><ChevronLeft color={theme.text} size={18} /></Pressable>
        <AppText style={styles.pageLabel}>{t("mobile:account.reviews.page", { page: data.page, total: data.totalPages })}</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:account.reviews.next")} disabled={page >= data.totalPages} onPress={() => setPage(value => value + 1)} style={[styles.pageButton, page >= data.totalPages && styles.disabled]}><ChevronRight color={theme.text} size={18} /></Pressable>
      </View> : null}
    </ScrollView>
  </View>;
}

function ReviewCard({ review, direction, userId, locale, onOpenBooking }: {
  review: AccountReviewResponse; direction: AccountReviewDirection; userId: number; locale: string;
  onOpenBooking: Props["onOpenBooking"];
}) {
  const { theme } = useTheme(); const { t } = useTranslation();
  const isWritten = direction === "written";
  const personName = isWritten ? review.revieweeName : review.reviewerName;
  const personAvatar = isWritten ? review.revieweeAvatar : review.reviewerAvatar;
  const canReply = !isWritten && review.revieweeId === userId && review.reviewerId !== userId;
  return <View style={stylesReview.card(theme)}>
    <View style={stylesReview.personRow}>
      <ProfileAvatar fullName={personName} avatarUrl={personAvatar} size={38} />
      <View style={stylesReview.personInfo}>
        <AppText style={stylesReview.personLabel(theme)}>{t(isWritten ? "mobile:account.reviews.reviewFor" : "mobile:account.reviews.reviewFrom")}</AppText>
        <AppText numberOfLines={1} style={stylesReview.personName(theme)}>{personName}</AppText>
      </View>
      <AppText style={stylesReview.date(theme)}>{new Date(review.createdAt).toLocaleDateString(locale, { timeZone: "Asia/Ho_Chi_Minh" })}</AppText>
    </View>
    <View style={stylesReview.ratingRow}>
      <ProfileStars rating={review.rating} size={13} />
      <View style={stylesReview.contextPill(theme)}><AppText style={stylesReview.contextText(theme)}>{t(`mobile:account.reviews.role.${review.bookingRole === "Owner" ? "owner" : "customer"}`)}</AppText></View>
    </View>
    <AppText selectable style={stylesReview.comment(theme)}>{review.comment?.trim() || t("mobile:account.reviews.noComment")}</AppText>
    <View style={stylesReview.bookingRow}>
      <Pressable accessibilityRole="link" onPress={() => onOpenBooking(review.bookingId, review.bookingRole)}><AppText style={stylesReview.bookingCode(theme)}>{review.bookingCode}</AppText></Pressable>
      {review.vehicleName ? <View style={stylesReview.vehicleRow}><CarFront color={theme.faint} size={13} /><AppText numberOfLines={1} style={stylesReview.vehicleName(theme)}>{review.vehicleName}</AppText></View> : null}
    </View>
    <ReviewReplyBox reviewId={review.id} revieweeId={review.revieweeId} reply={review.reply} canReply={canReply}
      onSaved={() => undefined} />
  </View>;
}

const createStyles = (theme: ReturnType<typeof useTheme>["theme"]) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: theme.border },
  backButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 19, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border },
  headerCopy: { flex: 1, minWidth: 0 },
  kicker: { color: theme.brand, fontFamily: font.extraBold, fontSize: 8, letterSpacing: 1, textTransform: "uppercase" },
  title: { color: theme.text, fontFamily: font.display, fontSize: 20, lineHeight: 26, marginTop: 2 },
  subtitle: { color: theme.muted, fontFamily: font.regular, fontSize: 10, lineHeight: 15, marginTop: 3 },
  content: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 28 },
  segment: { flexDirection: "row", padding: 3, borderRadius: 13, backgroundColor: theme.surfaceAlt, borderWidth: 1, borderColor: theme.border, gap: 3 },
  segmentButton: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 10, paddingHorizontal: 5 },
  segmentSelected: { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.border, elevation: 1 },
  segmentText: { color: theme.muted, fontFamily: font.semibold, fontSize: 10.5, textAlign: "center" },
  segmentTextSelected: { color: theme.brand, fontFamily: font.bold },
  roleRow: { flexDirection: "row", gap: 7, marginTop: 12 },
  roleChip: { minHeight: 34, alignItems: "center", justifyContent: "center", borderRadius: 10, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, paddingHorizontal: 11 },
  roleChipSelected: { borderColor: theme.brandBorder, backgroundColor: theme.brandSoft },
  roleChipText: { color: theme.muted, fontFamily: font.semibold, fontSize: 10 },
  roleChipTextSelected: { color: theme.brand },
  roleHint: { color: theme.muted, fontFamily: font.regular, fontSize: 10, lineHeight: 15, marginTop: 8 },
  summary: { flexDirection: "row", minHeight: 112, marginTop: 12, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, overflow: "hidden" },
  scoreColumn: { width: 92, alignItems: "center", justifyContent: "center", gap: 4, padding: 8, borderRightWidth: 1, borderRightColor: theme.divider },
  score: { color: theme.text, fontFamily: font.display, fontSize: 29, lineHeight: 34 },
  reviewTotal: { color: theme.muted, fontFamily: font.medium, fontSize: 8, textAlign: "center" },
  distribution: { flex: 1, justifyContent: "center", paddingHorizontal: 10, paddingVertical: 12, gap: 6 },
  distributionRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  starLabel: { width: 28, color: theme.muted, fontFamily: font.medium, fontSize: 8 },
  track: { height: 6, flex: 1, borderRadius: 4, backgroundColor: theme.surfaceAlt, overflow: "hidden" },
  trackFill: { height: 6, borderRadius: 4, backgroundColor: "#F4B740" },
  starCount: { width: 14, color: theme.muted, fontFamily: font.medium, fontSize: 8, textAlign: "right" },
  listHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 16, marginBottom: 8 },
  listCount: { color: theme.muted, fontFamily: font.semibold, fontSize: 10 },
  newest: { color: theme.faint, fontFamily: font.regular, fontSize: 9 },
  ratingRow: { gap: 6, paddingBottom: 10 },
  ratingChip: { minHeight: 31, alignItems: "center", justifyContent: "center", borderRadius: 9, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, paddingHorizontal: 10 },
  ratingChipSelected: { backgroundColor: theme.brand, borderColor: theme.brand },
  ratingChipText: { color: theme.muted, fontFamily: font.semibold, fontSize: 9 },
  ratingChipTextSelected: { color: theme.onBrand },
  reviewList: { gap: 10, paddingBottom: 8 },
  center: { alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 40 },
  centerText: { color: theme.muted, fontFamily: font.medium, fontSize: 11 },
  errorBox: { alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 24 },
  errorText: { color: theme.danger, fontFamily: font.semibold, fontSize: 12, textAlign: "center" },
  retryButton: { minHeight: 40, justifyContent: "center", paddingHorizontal: 18, borderRadius: 11, backgroundColor: theme.brand },
  retryText: { color: theme.onBrand, fontFamily: font.bold, fontSize: 11 },
  empty: { alignItems: "center", gap: 7, paddingHorizontal: 20, paddingVertical: 34, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: theme.border },
  emptyTitle: { color: theme.text, fontFamily: font.semibold, fontSize: 12, textAlign: "center" },
  emptyCopy: { color: theme.muted, fontFamily: font.regular, fontSize: 10, lineHeight: 15, textAlign: "center" },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.border },
  pageButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 11, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface },
  disabled: { opacity: 0.4 },
  pageLabel: { color: theme.muted, fontFamily: font.medium, fontSize: 10 },
});

const stylesReview = {
  card: (theme: ReturnType<typeof useTheme>["theme"]) => ({ padding: 12, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, gap: 8 } as const),
  personRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8 },
  personInfo: { flex: 1, minWidth: 0 },
  personLabel: (theme: ReturnType<typeof useTheme>["theme"]) => ({ color: theme.muted, fontFamily: font.regular, fontSize: 8 }),
  personName: (theme: ReturnType<typeof useTheme>["theme"]) => ({ color: theme.text, fontFamily: font.semibold, fontSize: 11, marginTop: 1 }),
  date: (theme: ReturnType<typeof useTheme>["theme"]) => ({ color: theme.faint, fontFamily: font.regular, fontSize: 8 }),
  ratingRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 7 },
  contextPill: (theme: ReturnType<typeof useTheme>["theme"]) => ({ borderRadius: 6, backgroundColor: theme.brandSoft, paddingHorizontal: 6, paddingVertical: 3 }),
  contextText: (theme: ReturnType<typeof useTheme>["theme"]) => ({ color: theme.brand, fontFamily: font.semibold, fontSize: 8 }),
  comment: (theme: ReturnType<typeof useTheme>["theme"]) => ({ color: theme.text, fontFamily: font.regular, fontSize: 11, lineHeight: 17 }),
  bookingRow: { flexDirection: "row" as const, alignItems: "center" as const, flexWrap: "wrap" as const, gap: 8 },
  bookingCode: (theme: ReturnType<typeof useTheme>["theme"]) => ({ color: theme.brand, fontFamily: font.bold, fontSize: 9.5 }),
  vehicleRow: { flexDirection: "row" as const, alignItems: "center" as const, gap: 4, maxWidth: "70%" as const },
  vehicleName: (theme: ReturnType<typeof useTheme>["theme"]) => ({ color: theme.muted, fontFamily: font.medium, fontSize: 9, flexShrink: 1 as const }),
};
