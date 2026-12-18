import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, TextInput, View } from "react-native";
import { showAppAlert } from "@/components/appDialog/dialogStore";
import { ChevronLeft, ChevronRight, Headphones, MessageCircle, Plus, Send } from "lucide-react-native";
import AppText from "@/components/AppText";
import { getSessionGeneration } from "@/features/auth/hooks/useAuth";
import { useTheme } from "@/theme/useTheme";
import { createSupportTicket, getMySupportTickets, getSupportTicketById, addSupportTicketMessage, requestTicketReopen } from "./supportTicketService";
import type { SupportTicketDetailResponse, SupportTicketListRequest, TicketEntry } from "./types";
import { supportTicketCategoryOptions, supportTicketPriorityOptions, supportTicketPriorityLabels, supportTicketStatusOptions } from "./supportTicketConstants";
import { isTicketClosed, ticketDate, ticketError, validateReply, validateTicket } from "./ticketModel";
import { TicketButton, TicketChoice, TicketHeader, TicketSearchField, TicketNotice, TicketStatus, ticketStyles } from "./TicketUi";
import { TicketGallery, TicketImageInput, useTicketImages } from "./TicketAttachments";
import { useTicketData } from "./useTicketData";
import TicketQualityPanel from "./TicketQualityPanel";

type Route = { kind: "list" } | { kind: "create" } | { kind: "detail"; id: number };
export default function SupportTicketsScreen({ entry, onClose, registerBack }: { entry: TicketEntry; onClose: () => void; registerBack?: (action: () => void) => void }) {
  const { t } = useTranslation();
  const [route, setRoute] = useState<Route>(entry.ticketId ? { kind: "detail", id: entry.ticketId } : entry.create ? { kind: "create" } : { kind: "list" });
  const [filters, setFilters] = useState<SupportTicketListRequest>({ page: 1, pageSize: 10, bookingId: entry.bookingId });
  const back = () => route.kind === "list" || (entry.ticketId && route.kind === "detail") ? onClose() : setRoute({ kind: "list" });
  const context = entry.bookingId
    ? t("mobile:supportTicket.list.subtitleBooking", { code: entry.bookingCode || `Booking #${entry.bookingId}` })
    : t("mobile:supportTicket.list.subtitleOwn");
  useEffect(() => { if (route.kind === "list") registerBack?.(onClose); }, [route.kind, registerBack, onClose]);
  return route.kind === "create" ? <TicketCreate entry={entry} onBack={back} registerBack={registerBack} onCreated={ticket => setRoute({ kind: "detail", id: ticket.id })} />
    : route.kind === "detail" ? <TicketDetail key={route.id} id={route.id} onBack={back} registerBack={registerBack} />
      : <TicketList filters={filters} onFilters={setFilters} subtitle={context} onBack={onClose} onCreate={() => setRoute({ kind: "create" })} onOpen={id => setRoute({ kind: "detail", id })} />;
}

function TicketList({ filters, onFilters, subtitle, onBack, onCreate, onOpen }: { filters: SupportTicketListRequest; onFilters: (q: SupportTicketListRequest) => void; subtitle: string; onBack: () => void; onCreate: () => void; onOpen: (id: number) => void }) {
  const { t } = useTranslation();
  const { theme } = useTheme(); const styles = ticketStyles(theme); const [keyword, setKeyword] = useState(filters.keyword ?? "");
  const loader = useCallback((signal: AbortSignal) => getMySupportTickets(filters, signal), [filters]);
  const query = useTicketData(loader); const totalPages = query.data ? Math.ceil(query.data.totalCount / query.data.pageSize) : 0;
  const page = filters.page ?? 1;
  useEffect(() => { if (query.data && totalPages > 0 && page > totalPages) onFilters({ ...filters, page: totalPages }); }, [query.data, totalPages, page, filters, onFilters]);
  useEffect(() => { const back = BackHandler.addEventListener("hardwareBackPress", () => { onBack(); return true; }); return () => back.remove(); }, [onBack]);
  return <View style={styles.screen}>
    <TicketHeader compact title={t("mobile:supportTicket.list.title")} subtitle={filters.bookingId ? subtitle : undefined}
      onBack={onBack} onRefresh={query.refresh} busy={query.refreshing} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.listContent}
      refreshControl={<RefreshControl refreshing={query.refreshing && !query.loading} onRefresh={query.refresh} tintColor={theme.brand} />}>
      <View style={styles.intro}>
        <View style={styles.introIcon}><Headphones size={19} color={theme.brand} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText style={styles.introTitle}>{t("mobile:supportTicket.list.introTitle")}</AppText>
          <AppText style={styles.introText}>{t("mobile:supportTicket.list.introText")}</AppText>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:supportTicket.list.createAria")}
          onPress={onCreate} style={styles.createButton}>
          <Plus size={16} color={theme.onBrand} />
          <AppText style={styles.createText}>{t("mobile:supportTicket.list.create")}</AppText>
        </Pressable>
      </View>
      <View style={styles.filterCard}>
        <TicketSearchField value={keyword} onChangeText={setKeyword}
          placeholder={t("mobile:supportTicket.list.searchPlaceholder")} label={t("mobile:supportTicket.list.searchLabel")}
          onSearch={() => onFilters({ ...filters, keyword: keyword.trim() || undefined, page: 1 })} />
        <View>
          <AppText style={styles.filterLabel}>{t("mobile:supportTicket.list.filterStatus")}</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChips}>
            {supportTicketStatusOptions.map(option => <TicketChoice compact key={option.value}
              title={option.label ?? option.value} selected={(filters.status ?? "") === option.value}
              onPress={() => onFilters({ ...filters, status: option.value || undefined, page: 1 })} />)}
          </ScrollView>
        </View>
        <View>
          <AppText style={styles.filterLabel}>{t("mobile:supportTicket.list.filterCategory")}</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChips}>
            {[{ value: "", label: t("support:status.all") }, ...supportTicketCategoryOptions].map(option => <TicketChoice compact
              key={option.value} title={option.label} selected={(filters.category ?? "") === option.value}
              onPress={() => onFilters({ ...filters, category: option.value || undefined, page: 1 })} />)}
          </ScrollView>
        </View>
        {Boolean(filters.status || filters.category || filters.keyword) && (
          <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:supportTicket.list.resetAria")} style={styles.resetLink}
            onPress={() => { setKeyword(""); onFilters({ bookingId: filters.bookingId, page: 1, pageSize: 10 }); }}>
            <AppText style={styles.resetText}>{t("mobile:supportTicket.list.reset")}</AppText>
          </Pressable>
        )}
      </View>
      {query.loading && <View style={styles.empty}><ActivityIndicator size="large" color={theme.brand} /><AppText style={styles.muted}>{t("mobile:supportTicket.list.loading")}</AppText></View>}
      {query.error && <TicketNotice message={query.error} onRetry={query.refresh} />}
      {!query.loading && query.data && <><AppText style={styles.muted}>{t("mobile:supportTicket.list.summary", { count: query.data.totalCount })}</AppText>
        {query.data.items.length === 0 && !query.error && <View style={styles.empty}><MessageCircle color={theme.faint} size={42} /><AppText style={styles.title}>{t("mobile:supportTicket.list.emptyTitle")}</AppText><AppText style={styles.muted}>{t("mobile:supportTicket.list.emptyText")}</AppText><TicketButton title={t("mobile:supportTicket.list.emptyAction")} onPress={onCreate} /></View>}
        {query.data.items.map(ticket => <Pressable accessibilityRole="button" accessibilityLabel={t("mobile:supportTicket.list.openAria", { number: ticket.ticketNumber })} onPress={() => onOpen(ticket.id)} key={ticket.id} style={styles.card}><View style={[styles.row, { justifyContent: "space-between" }]}><AppText style={{ color: theme.brand, fontWeight: "700", fontSize: 12 }}>{ticket.ticketNumber}</AppText><TicketStatus status={ticket.status} /></View><AppText style={styles.title}>{ticket.subject}</AppText><AppText style={styles.muted}>{t("mobile:supportTicket.list.meta", { category: supportTicketCategoryOptions.find(c => c.value === ticket.category)?.label ?? ticket.category, priority: supportTicketPriorityLabels[ticket.priority] ?? ticket.priority })}</AppText><AppText style={styles.muted}>{ticket.assignedStaffName ? t("mobile:supportTicket.list.assignee", { name: ticket.assignedStaffName }) : t("mobile:supportTicket.list.awaitingAssignee")}</AppText><View style={[styles.row, { justifyContent: "space-between" }]}><AppText style={styles.muted}>{t("mobile:supportTicket.list.messages", { count: ticket.messageCount, date: ticketDate(ticket.lastMessageAt ?? ticket.createdAt) })}</AppText><ChevronRight color={theme.brand} size={18} /></View></Pressable>)}
        {totalPages > 1 && <View style={[styles.card, styles.row, { justifyContent: "space-between" }]}><AppText style={styles.muted}>{t("mobile:supportTicket.list.page", { page, total: totalPages })}</AppText><View style={styles.row}><Pressable accessibilityRole="button" accessibilityLabel={t("mobile:supportTicket.list.prevPage")} disabled={page <= 1 || query.refreshing} onPress={() => onFilters({ ...filters, page: page - 1 })} style={[styles.iconButton, { backgroundColor: theme.brandSoft, opacity: page <= 1 ? 0.4 : 1 }]}><ChevronLeft size={20} color={theme.brand} /></Pressable>{[...new Set([1, page, totalPages])].map(p => <TicketChoice key={p} title={`${p}`} selected={page === p} disabled={query.refreshing} onPress={() => onFilters({ ...filters, page: p })} />)}<Pressable accessibilityRole="button" accessibilityLabel={t("mobile:supportTicket.list.nextPage")} disabled={page >= totalPages || query.refreshing} onPress={() => onFilters({ ...filters, page: page + 1 })} style={[styles.iconButton, { backgroundColor: theme.brandSoft, opacity: page >= totalPages ? 0.4 : 1 }]}><ChevronRight size={20} color={theme.brand} /></Pressable></View></View>}
      </>}
    </ScrollView>
  </View>;
}

function TicketCreate({ entry, onBack, onCreated, registerBack }: { entry: TicketEntry; onBack: () => void; onCreated: (ticket: SupportTicketDetailResponse) => void; registerBack?: (action: () => void) => void }) {
  const { t } = useTranslation();
  const { theme } = useTheme(); const styles = ticketStyles(theme);
  const [subject, setSubject] = useState(""); const [message, setMessage] = useState(""); const [category, setCategory] = useState(entry.bookingId ? "Booking" : "Other"); const [priority, setPriority] = useState("Normal"); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const images = useTicketImages(); const lock = useRef(false); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  function back() {
    if (lock.current || images.picking) return;
    if (!subject.trim() && !message.trim() && !images.photos.length) return onBack();
    showAppAlert(t("mobile:supportTicket.create.discardTitle"), t("mobile:supportTicket.create.discardMessage"), [{ text: t("mobile:supportTicket.create.keepDraft"), style: "cancel" }, { text: t("mobile:supportTicket.create.discardDraft"), style: "destructive", onPress: onBack }]);
  }
  useEffect(() => { const sub = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; }); return () => sub.remove(); });
  useEffect(() => { registerBack?.(back); });
  async function send() {
    if (lock.current || images.picking) return;
    const request = { bookingId: entry.bookingId, category, priority, subject: subject.trim(), message: message.trim() };
    const validation = validateTicket(request); if (validation) { setError(validation); return; }
    lock.current = true; setBusy(true); setError(""); const generation = getSessionGeneration();
    try {
      const attachmentUrls = await images.upload();
      if (!alive.current || generation !== getSessionGeneration()) return;
      const result = await createSupportTicket({ ...request, attachmentUrls });
      if (alive.current && generation === getSessionGeneration()) onCreated(result);
    } catch (e) { if (alive.current && generation === getSessionGeneration()) setError(ticketError(e, t("mobile:supportTicket.create.sendError"))); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}><TicketHeader title={t("support:form.formAria")} onBack={back} /><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
    {entry.bookingId && <View style={[styles.card, { backgroundColor: theme.brandSoft }]}><AppText style={styles.label}>{t("mobile:supportTicket.create.bookingRelated", { code: entry.bookingCode || `Booking #${entry.bookingId}` })}</AppText><AppText style={styles.muted}>{t("mobile:supportTicket.create.bookingHint")}</AppText></View>}
    <View style={styles.card}><AppText style={styles.label}>{t("mobile:supportTicket.create.categoryLabel")}</AppText><View style={styles.row}>{(entry.bookingId ? supportTicketCategoryOptions.filter(c => c.value === "Booking") : supportTicketCategoryOptions).map(c => <TicketChoice key={c.value} title={c.label} selected={category === c.value} disabled={busy} onPress={() => setCategory(c.value)} />)}</View>
      <AppText style={styles.label}>{t("mobile:supportTicket.create.subjectLabel")}</AppText><TextInput accessibilityLabel={t("mobile:supportTicket.create.subjectAria")} editable={!busy} value={subject} onChangeText={setSubject} maxLength={entry.bookingId ? 160 : 200} placeholder={t("mobile:supportTicket.create.subjectPlaceholder")} placeholderTextColor={theme.placeholder} style={styles.input} /><AppText style={styles.count}>{subject.length}/{entry.bookingId ? 160 : 200}</AppText>
      <AppText style={styles.label}>{t("support:form.priority")}</AppText><View style={styles.row}>{supportTicketPriorityOptions.map(p => <TicketChoice key={p.value} title={p.label ?? p.value} selected={priority === p.value} disabled={busy} onPress={() => setPriority(p.value)} />)}</View><AppText style={styles.muted}>{t("mobile:supportTicket.create.priorityHint")}</AppText>
      <AppText style={styles.label}>{t("mobile:supportTicket.create.messageLabel")}</AppText><TextInput accessibilityLabel={t("mobile:supportTicket.create.messageAria")} editable={!busy} multiline value={message} onChangeText={setMessage} maxLength={4000} placeholder={t("mobile:supportTicket.create.messagePlaceholder")} placeholderTextColor={theme.placeholder} style={[styles.input, styles.textarea]} /><AppText style={styles.count}>{message.length}/4.000</AppText>
      <TicketImageInput images={images} disabled={busy} />
    </View>
    {error && <TicketNotice message={error} />}
    <TicketButton title={t("support:form.submit")} busy={busy} disabled={images.picking} icon={<Send size={18} color={theme.onBrand} />} onPress={() => { void send(); }} />
    <AppText style={styles.muted}>{t("mobile:supportTicket.create.afterSubmit")}</AppText>
  </ScrollView></KeyboardAvoidingView>;
}

function TicketDetail({ id, onBack, registerBack }: { id: number; onBack: () => void; registerBack?: (action: () => void) => void }) {
  const { t } = useTranslation();
  const { theme } = useTheme(); const styles = ticketStyles(theme);
  const loader = useCallback((signal: AbortSignal) => getSupportTicketById(id, signal), [id]); const query = useTicketData(loader, true);
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const images = useTicketImages(); const lock = useRef(false); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const ticket = query.data; const closed = ticket ? isTicketClosed(ticket.status) : true;
  const [reopenReason, setReopenReason] = useState("");
  async function reopen() {
    if (lock.current || !ticket || !closed || ticket.reopenRequestedAt || reopenReason.trim().length < 10) return;
    lock.current = true; setBusy(true); setError("");
    const generation = getSessionGeneration();
    try {
      const updated = await requestTicketReopen(id, reopenReason.trim());
      if (alive.current && generation === getSessionGeneration()) { query.accept(updated); setReopenReason(""); }
    } catch (err) {
      if (alive.current && generation === getSessionGeneration()) setError(ticketError(err, t("support:reopen.failed")));
    } finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  function back() { if (lock.current || images.picking) return; if (!message.trim() && !images.photos.length) return onBack(); showAppAlert(t("mobile:supportTicket.detail.discardReplyTitle"), t("mobile:supportTicket.detail.discardReplyMessage"), [{ text: t("mobile:supportTicket.create.keepDraft"), style: "cancel" }, { text: t("mobile:supportTicket.create.discardDraft"), style: "destructive", onPress: onBack }]); }
  useEffect(() => { const sub = BackHandler.addEventListener("hardwareBackPress", () => { back(); return true; }); return () => sub.remove(); });
  useEffect(() => { registerBack?.(back); });
  async function reply() {
    if (lock.current || images.picking || !ticket || closed) return;
    const validation = validateReply(message); if (validation) { setError(validation); return; }
    lock.current = true; setBusy(true); setError(""); const generation = getSessionGeneration();
    try {
      const attachmentUrls = await images.upload();
      if (!alive.current || generation !== getSessionGeneration()) return;
      const updated = await addSupportTicketMessage(id, { message: message.trim(), attachmentUrls });
      if (alive.current && generation === getSessionGeneration()) { query.accept(updated); setMessage(""); images.clear(); }
    } catch (e) { if (alive.current && generation === getSessionGeneration()) { setError(ticketError(e, t("mobile:supportTicket.detail.replyError"))); query.refresh(); } }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}><TicketHeader title={t("mobile:supportTicket.detail.title")} subtitle={ticket?.ticketNumber} onBack={back} onRefresh={query.refresh} busy={query.refreshing || busy} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={query.refreshing && !query.loading} onRefresh={query.refresh} tintColor={theme.brand} />}>
      {query.loading && <View style={styles.empty}><ActivityIndicator size="large" color={theme.brand} /><AppText style={styles.muted}>{t("mobile:supportTicket.detail.loading")}</AppText></View>}
      {query.error && <TicketNotice message={query.error} onRetry={query.refresh} />}
      {ticket && <><View style={styles.card}><View style={[styles.row, { justifyContent: "space-between" }]}><AppText style={{ color: theme.brand, fontWeight: "700" }}>{ticket.ticketNumber}</AppText><TicketStatus status={ticket.status} /></View><AppText display style={styles.title}>{ticket.subject}</AppText><AppText style={styles.muted}>{t("mobile:supportTicket.detail.meta", { category: supportTicketCategoryOptions.find(c => c.value === ticket.category)?.label ?? ticket.category, priority: supportTicketPriorityLabels[ticket.priority] ?? ticket.priority })}</AppText><AppText style={styles.body}>{t("mobile:supportTicket.list.assignee", { name: ticket.assignedStaffName || t("support:detail.unassigned") })}</AppText><AppText style={styles.muted}>{t("mobile:supportTicket.detail.createdAt", { date: ticketDate(ticket.createdAt) })}{ticket.resolvedAt ? t("mobile:supportTicket.detail.resolvedAt", { date: ticketDate(ticket.resolvedAt) }) : ""}{ticket.bookingId ? t("mobile:supportTicket.detail.bookingLink", { id: ticket.bookingId }) : ""}</AppText></View>
        <View style={styles.row}><MessageCircle color={theme.brand} size={20} /><AppText style={styles.title}>{t("mobile:supportTicket.detail.threadTitle", { count: ticket.messages.length })}</AppText></View>
        <AppText style={styles.muted}>{t("mobile:supportTicket.detail.threadHint")}</AppText>
        {[...ticket.messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id).map(item => {
          const own = item.senderId === ticket.userId; const staff = !own && item.senderRoles.some(r => r === "Staff" || r === "Admin");
          return <View key={item.id} style={[styles.card, { alignSelf: own ? "flex-end" : "flex-start", maxWidth: "94%", minWidth: "55%", backgroundColor: own ? theme.brandSoft : theme.surface, borderColor: own ? theme.brandBorder : theme.border }]}><AppText style={{ color: own ? theme.brand : theme.text, fontSize: 12, fontWeight: "700" }}>{own ? t("support:you") : `${item.senderName}${staff ? t("mobile:supportTicket.detail.staffSuffix") : ""}`}</AppText><AppText selectable style={styles.body}>{item.message}</AppText><TicketGallery value={item.attachmentUrls} /><AppText style={styles.muted}>{ticketDate(item.createdAt)}</AppText></View>;
        })}
        <View style={styles.card}>{closed ? <><AppText style={styles.label}>{t("mobile:supportTicket.detail.closedTitle")}</AppText><AppText style={styles.muted}>{t("mobile:supportTicket.detail.closedText")}</AppText></> : <><AppText style={styles.label}>{t("mobile:supportTicket.detail.replyTitle")}</AppText><TextInput accessibilityLabel={t("support:detail.replyLabel")} editable={!busy} multiline value={message} onChangeText={setMessage} maxLength={4000} placeholder={t("mobile:supportTicket.detail.replyPlaceholder")} placeholderTextColor={theme.placeholder} style={[styles.input, styles.textarea]} /><AppText style={styles.count}>{message.length}/4.000</AppText><TicketImageInput images={images} disabled={busy} />{error && <TicketNotice message={error} />}<TicketButton title={t("support:detail.replySubmit")} busy={busy} disabled={images.picking || Boolean(query.error)} icon={<Send size={18} color={theme.onBrand} />} onPress={() => { void reply(); }} /></>}</View>
        {closed && <View style={styles.card}>
          <AppText style={styles.label}>{t("support:reopen.title")}</AppText>
          {ticket.closedAt && <AppText style={styles.muted}>{t("support:reopen.closedAt")}: {ticketDate(ticket.closedAt)}</AppText>}
          {ticket.reopenRequestedAt ? <AppText style={styles.muted}>{t("support:reopen.pending")}</AppText> : <>
            <TextInput accessibilityLabel={t("support:reopen.requestReason")} placeholder={t("support:reopen.requestReason")}
              placeholderTextColor={theme.placeholder} value={reopenReason} onChangeText={setReopenReason}
              multiline maxLength={2000} editable={!busy} style={[styles.input, styles.textarea]} />
            {error ? <TicketNotice message={error} /> : null}
            <TicketButton title={t("support:reopen.request")} busy={busy} disabled={reopenReason.trim().length < 10} onPress={() => void reopen()} />
          </>}
        </View>}
        <TicketQualityPanel id={id} closed={closed} revision={`${ticket.status}:${ticket.messages.length}:${Math.floor(Date.now() / 30000)}`} />
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}
