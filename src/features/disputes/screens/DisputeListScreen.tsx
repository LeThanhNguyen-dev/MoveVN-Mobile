import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  disputeStatusLabels,
  formatDisputeDateTime,
  formatDisputeMoney,
  problemLabels,
} from "@/features/disputes/components/disputeLabels";
import {
  FINE_STATUS_FILTERS,
  STATUS_FILTERS,
  TYPE_FILTERS,
  fineStatusFilterLabel,
  statusFilterLabel,
  typeFilterLabel,
} from "@/features/disputes/components/disputeFilters";
import { getDisputeStatusStyle, getFineStatusStyle } from "@/features/disputes/components/disputeStatusStyles";
import { getMyDisputes } from "@/features/disputes/disputeService";
import type { DisputeListItem } from "@/features/disputes/types";

const PAGE_SIZE = 10;

// Port RN của khối danh sách trong FrontEnd DisputePage (chỉ luồng Customer/Owner).
export default function DisputeListScreen({
  onBack,
  onOpenDetail,
  onOpenBooking,
  onCreate,
  initialKeyword = "",
}: {
  onBack: () => void;
  onOpenDetail: (id: number) => void;
  onOpenBooking?: (bookingId: number) => void;
  onCreate: () => void;
  initialKeyword?: string;
}) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const requestId = useRef(0);
  const [items, setItems] = useState<DisputeListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [fineStatusFilter, setFineStatusFilter] = useState("");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [keywordDraft, setKeywordDraft] = useState(initialKeyword);
  const [keyword, setKeyword] = useState(initialKeyword);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const activeFilterCount =
    (statusFilter ? 1 : 0) + (typeFilter ? 1 : 0) + (fineStatusFilter ? 1 : 0) + (keyword ? 1 : 0);

  const load = useCallback(
    async (nextPage: number) => {
      const current = ++requestId.current;
      setLoading(true);
      setError("");
      try {
        const params: {
          page?: number;
          pageSize?: number;
          status?: string;
          reportType?: string;
          trafficFineStatus?: string;
          keyword?: string;
        } = {
          page: nextPage,
          pageSize: PAGE_SIZE,
        };
        if (statusFilter) params.status = statusFilter;
        if (typeFilter) params.reportType = typeFilter;
        if (typeFilter === "TrafficFine" && fineStatusFilter) params.trafficFineStatus = fineStatusFilter;
        if (keyword) params.keyword = keyword;
        const result = await getMyDisputes(params);
        if (current !== requestId.current) return;
        setItems(result.items);
        setTotalCount(result.totalCount);
        setTotalPages(result.totalPages ?? Math.ceil(result.totalCount / PAGE_SIZE));
        setPage(result.page);
      } catch (err) {
        if (current !== requestId.current) return;
        setItems([]);
        setError(getApiErrorMessage(err, t("disputes:errors.loadListFailed")));
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    },
    [statusFilter, typeFilter, fineStatusFilter, keyword, t],
  );

  useEffect(() => {
    void load(1);
    return () => { requestId.current++; };
  }, [load]);

  function resetFilters() {
    setStatusFilter("");
    setTypeFilter("");
    setFineStatusFilter("");
    setKeywordDraft("");
    setKeyword("");
    setPage(1);
  }

  const header = (
    <View style={styles.headerBlock}>
      <View style={styles.padded}>
        <View style={styles.searchRow}>
          <TextInput
            value={keywordDraft}
            onChangeText={setKeywordDraft}
            onSubmitEditing={() => {
              setKeyword(keywordDraft.trim());
              setPage(1);
            }}
            returnKeyType="search"
            placeholder={t("disputes:list.searchPlaceholder")}
            placeholderTextColor={theme.placeholder}
            style={[styles.input, styles.searchInput]}
          />
          {keywordDraft || keyword ? (
            <Pressable
              onPress={() => {
                setKeywordDraft("");
                setKeyword("");
                setPage(1);
              }}
              style={styles.clearButton}
            >
              <Text style={styles.clearText}>{t("mobile:dispute.list.clearKeyword")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipScroll}
        contentContainerStyle={styles.chips}
      >
        {STATUS_FILTERS.map((s) => {
          const active = statusFilter === s;
          return (
            <Pressable
              key={s || "all"}
              onPress={() => {
                setStatusFilter(s);
                setPage(1);
              }}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{statusFilterLabel(s)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.countRow, styles.padded]}>
        <Text style={styles.countBadge}>{t("disputes:list.count", { count: totalCount })}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilterSheetOpen(true)}
          style={[styles.filterPill, (typeFilter || fineStatusFilter) ? styles.chipActive : undefined]}
        >
          <Text style={[styles.chipText, (typeFilter || fineStatusFilter) ? styles.chipTextActive : undefined]}>
            {typeFilter ? typeFilterLabel(typeFilter) : t("disputes:create.typeLabel")}
            {fineStatusFilter ? ` · ${fineStatusFilterLabel(fineStatusFilter)}` : ""} ▾
          </Text>
        </Pressable>
        {activeFilterCount > 0 ? (
          <Pressable onPress={resetFilters}>
            <Text style={styles.resetText}>{t("mobile:dispute.list.resetCount", { count: activeFilterCount })}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile:dispute.a11y.backToAccount")}
          onPress={onBack}
          hitSlop={8}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <Text style={styles.screenTitle}>{t("disputes:title.mine")}</Text>
        <View style={styles.backButtonPlaceholder} />
      </View>

      {loading ? (
        <ScrollView contentContainerStyle={styles.scrollGrow}>
          {header}
          <ActivityIndicator color={theme.brand} style={styles.loader} />
        </ScrollView>
      ) : error ? (
        <ScrollView contentContainerStyle={styles.scrollGrow}>
          {header}
          <View style={styles.center}>
            <Text style={styles.error}>{error}</Text>
            <Pressable onPress={() => void load(page)} style={styles.retryButton}>
              <Text style={styles.retryText}>{t("common:retry")}</Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : items.length === 0 ? (
        <ScrollView contentContainerStyle={styles.scrollGrow}>
          {header}
          <View style={styles.center}>
            <Text style={styles.title}>{t("disputes:list.emptyTitle")}</Text>
            <Text style={styles.mutedCenter}>{t("disputes:list.emptyDescription")}</Text>
            {activeFilterCount > 0 ? (
              <Pressable onPress={resetFilters} style={styles.retryButton}>
                <Text style={styles.retryText}>{t("booking:list.clearFilters")}</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListHeaderComponent={header}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load(1)} tintColor={theme.brand} />}
          renderItem={({ item }) => {
            const st = item.trafficFineStatus
              ? getFineStatusStyle(item.trafficFineStatus, mode)
              : getDisputeStatusStyle(item.status, mode);
            const vehicleInfo = [item.vehicleName, item.vehicleLicensePlate].filter(Boolean).join(" · ");
            const actionNeeded =
              item.status !== "Resolved" &&
              (item.status === "NeedMoreEvidence" ||
                item.status === "DecisionIssued" ||
                item.status === "AwaitingExternalSettlement" ||
                item.trafficFineStatus === "AwaitingCustomerResponse" ||
                item.trafficFineStatus === "AwaitingPayment" ||
                item.trafficFineStatus === "PaymentProofSubmitted");
            return (
              <Pressable onPress={() => onOpenDetail(item.id)} style={[styles.card, actionNeeded && styles.cardActionNeeded]}>
                <View style={styles.cardHeader}>
                  <View style={styles.idRow}>
                    <Text style={styles.caseId}>#TC-{item.id}</Text>
                    {onOpenBooking ? (
                      <Pressable
                        accessibilityRole="link"
                        onPress={(e) => {
                          e.stopPropagation?.();
                          onOpenBooking(item.bookingId);
                        }}
                        style={styles.bookingLinkPill}
                      >
                        <Text numberOfLines={1} style={styles.bookingLinkText}>{item.bookingCode} ↗</Text>
                      </Pressable>
                    ) : (
                      <Text numberOfLines={1} style={styles.bookingCode}>· {item.bookingCode}</Text>
                    )}
                  </View>
                  <View style={[styles.badge, { backgroundColor: st.bg, borderColor: st.border }]}>
                    <View style={[styles.dot, { backgroundColor: st.dot }]} />
                    <Text style={[styles.badgeText, { color: st.text }]}>
                      {item.trafficFineStatus
                        ? fineStatusFilterLabel(item.trafficFineStatus)
                        : disputeStatusLabels[item.status] ?? item.status}
                    </Text>
                  </View>
                </View>
                {vehicleInfo ? (
                  <Text numberOfLines={1} style={styles.vehicleLine}>{vehicleInfo}</Text>
                ) : null}
                <Text style={styles.muted}>
                  {formatDisputeDateTime(item.createdAt)} · {item.openedByName}
                </Text>
                <View style={styles.tagRow}>
                  <View style={styles.typeChip}>
                    <Text style={styles.typeChipText}>{problemLabels[item.reportType] ?? item.reportType}</Text>
                  </View>
                  {actionNeeded ? (
                    <View style={styles.actionChip}>
                      <Text style={styles.actionChipText}>● {t("disputes:workflow.nextAction")}</Text>
                    </View>
                  ) : null}
                  {item.adminManaged ? (
                    <View style={styles.adminChip}>
                      <Text style={styles.adminChipText}>{t("mobile:dispute.list.adminManaged")}</Text>
                    </View>
                  ) : null}
                </View>
                <Text numberOfLines={2} style={styles.body}>
                  {item.description}
                </Text>
                {item.reportType === "TrafficFine" && item.trafficFineAmount != null ? (
                  <View style={styles.fineRow}>
                    <Text style={styles.fineMoney}>{formatDisputeMoney(item.trafficFineAmount)}</Text>
                    {item.trafficFineStatus ? (
                      <FineBadge status={item.trafficFineStatus} />
                    ) : null}
                    <Text style={styles.muted}>{t("disputes:list.dueAt", { date: formatDisputeDateTime(item.trafficFineDueAt) })}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          }}
          ListFooterComponent={
            totalPages > 1 ? (
              <View style={styles.pager}>
                <Pressable disabled={page <= 1} onPress={() => void load(page - 1)} style={styles.pageButton}>
                  <Text style={styles.pageText}>‹</Text>
                </Pressable>
                <Text style={styles.muted}>
                  {page}/{totalPages}
                </Text>
                <Pressable
                  disabled={page >= totalPages}
                  onPress={() => void load(page + 1)}
                  style={styles.pageButton}
                >
                  <Text style={styles.pageText}>›</Text>
                </Pressable>
              </View>
            ) : undefined
          }
        />
      )}

      <Pressable onPress={onCreate} style={styles.createButton}>
        <Text style={styles.createText}>{`+ ${t("disputes:hero.create")}`}</Text>
      </Pressable>

      <Modal visible={filterSheetOpen} transparent animationType="slide" onRequestClose={() => setFilterSheetOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setFilterSheetOpen(false)}>
          <Pressable style={styles.sheetCard} onPress={() => undefined}>
            <View style={styles.filterHeadRow}>
              <Text style={styles.title}>{t("disputes:create.typeLabel")}</Text>
              <Pressable onPress={() => setFilterSheetOpen(false)}>
                <Text style={styles.resetText}>{t("common:close")}</Text>
              </Pressable>
            </View>
            <View style={styles.sheetChips}>
              {TYPE_FILTERS.map((typeKey) => {
                const active = typeFilter === typeKey;
                return (
                  <Pressable
                    key={typeKey || "all"}
                    onPress={() => {
                      setTypeFilter(typeKey);
                      if (typeKey !== "TrafficFine") setFineStatusFilter("");
                      setPage(1);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{typeFilterLabel(typeKey)}</Text>
                  </Pressable>
                );
              })}
            </View>
            {typeFilter === "TrafficFine" ? (
              <>
                <Text style={styles.sectionLabel}>{t("mobile:dispute.list.sectionFine")}</Text>
                <View style={styles.sheetChips}>
                  {FINE_STATUS_FILTERS.map((f) => {
                    const active = fineStatusFilter === f;
                    return (
                      <Pressable
                        key={f || "all"}
                        onPress={() => {
                          setFineStatusFilter(f);
                          setPage(1);
                        }}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{fineStatusFilterLabel(f)}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function FineBadge({ status }: { status: string }) {
  const { theme, mode } = useTheme();
  const { t } = useTranslation();
  const st = getFineStatusStyle(status, mode);
  const label =
    status === "Submitted"
      ? t("mobile:dispute.list.fineSubmitted")
      : status === "AwaitingCustomerResponse"
        ? t("mobile:dispute.list.fineAwaitingCustomer")
        : status === "ResponsibilityDisputed"
          ? t("mobile:dispute.list.fineDisputed")
          : status === "AwaitingPayment"
            ? t("mobile:dispute.list.fineAwaitingPayment")
            : status === "PaymentProofSubmitted"
              ? t("mobile:dispute.list.fineAwaitingProof")
              : status === "Resolved"
                ? t("mobile:dispute.list.fineResolved")
                : status === "Rejected"
                  ? t("mobile:dispute.list.fineRejected")
                  : status;
  return (
    <View style={[fineStyles(theme).badge, { backgroundColor: st.bg, borderColor: st.border }]}>
      <View style={[fineStyles(theme).dot, { backgroundColor: st.dot }]} />
      <Text style={[fineStyles(theme).text, { color: st.text }]}>{label}</Text>
    </View>
  );
}

const fineStyles = (theme: Theme) =>
  StyleSheet.create({
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    dot: { width: 6, height: 6, borderRadius: 3 },
    text: { fontSize: 11, fontWeight: "600" },
  });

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
    screenTitle: { color: theme.text, fontSize: 16, fontWeight: "700" },
    scrollGrow: { flexGrow: 1, paddingBottom: 100 },
    headerBlock: { paddingTop: 8, gap: 10 },
    padded: { paddingHorizontal: 16 },
    searchRow: { flexDirection: "row", alignItems: "center", gap: 8 },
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
    searchInput: { flex: 1 },
    clearButton: {
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    clearText: { color: theme.muted, fontSize: 13, fontWeight: "600" },
    filterHeadRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
    sectionLabel: { color: theme.muted, fontSize: 12, fontWeight: "700", letterSpacing: 0.4, marginTop: 2 },
    resetText: { color: theme.brand, fontSize: 12, fontWeight: "600" },
    // Full-bleed: ScrollView tràn 2 mép màn hình, nội dung có padding 16.
    chipScroll: { flexGrow: 0, marginHorizontal: 0 },
    chips: { flexGrow: 0, flexDirection: "row", gap: 8, paddingVertical: 4, paddingHorizontal: 16 },
    chip: {
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    chipActive: { borderColor: theme.brand, backgroundColor: theme.brandSoft },
    chipText: { color: theme.text, fontSize: 12.5, fontWeight: "600" },
    chipTextActive: { color: theme.brand },
    countRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, paddingVertical: 2 },
    filterPill: {
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      borderRadius: 999,
      paddingHorizontal: 11,
      paddingVertical: 5,
    },
    sheetBackdrop: { flex: 1, backgroundColor: "rgba(15,23,42,0.48)", justifyContent: "flex-end" },
    sheetCard: { backgroundColor: theme.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, gap: 12 },
    sheetChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    countBadge: {
      color: theme.text,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
      fontSize: 12,
      fontWeight: "600",
      overflow: "hidden",
    },
    muted: { color: theme.muted, fontSize: 13 },
    mutedCenter: { color: theme.muted, fontSize: 13, textAlign: "center" },
    error: { color: theme.danger, fontSize: 13, fontWeight: "600", textAlign: "center" },
    loader: { marginTop: 32 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 32 },
    title: { color: theme.text, fontSize: 16, fontWeight: "600" },
    retryButton: {
      borderWidth: 1,
      borderColor: theme.brandBorder,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    retryText: { color: theme.brand, fontSize: 14, fontWeight: "600" },
    list: { gap: 4, paddingHorizontal: 16, paddingBottom: 100 },
    card: {
      gap: 6,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 14,
      marginTop: 10,
    },
    cardActionNeeded: {
      borderLeftWidth: 4,
      borderLeftColor: theme.brand,
    },
    cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    idRow: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1, minWidth: 0 },
    caseId: { color: theme.text, fontSize: 13.5, fontWeight: "700" },
    bookingCode: { color: theme.muted, fontSize: 12.5, fontWeight: "600", flexShrink: 1 },
    bookingLinkPill: { backgroundColor: theme.brandSoft, borderWidth: 1, borderColor: theme.brandBorder, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, flexShrink: 1 },
    bookingLinkText: { color: theme.brand, fontSize: 11.5, fontWeight: "700" },
    vehicleLine: { color: theme.text, fontSize: 12.5, fontWeight: "600" },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderWidth: 1,
      borderRadius: 999,
      paddingHorizontal: 9,
      paddingVertical: 3,
      flexShrink: 0,
    },
    dot: { width: 6, height: 6, borderRadius: 3 },
    badgeText: { fontSize: 11, fontWeight: "700" },
    tagRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
    typeChip: { backgroundColor: theme.surfaceAlt, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
    typeChipText: { color: theme.text, fontSize: 11.5, fontWeight: "700" },
    actionChip: { backgroundColor: theme.brandSoft, borderWidth: 1, borderColor: theme.brandBorder, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
    actionChipText: { color: theme.brand, fontSize: 11, fontWeight: "700" },
    adminChip: { backgroundColor: theme.brandSoft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
    adminChipText: { color: theme.brand, fontSize: 11.5, fontWeight: "600" },
    body: { color: theme.muted, fontSize: 13.5, lineHeight: 20 },
    fineRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
    fineMoney: { color: theme.text, fontSize: 13, fontWeight: "700" },
    pager: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, paddingVertical: 12 },
    pageButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    pageText: { color: theme.text, fontSize: 18, fontWeight: "600" },
    createButton: {
      position: "absolute",
      left: 16,
      right: 16,
      bottom: 16,
      borderRadius: 14,
      backgroundColor: theme.brand,
      paddingVertical: 14,
      alignItems: "center",
    },
    createText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  });
