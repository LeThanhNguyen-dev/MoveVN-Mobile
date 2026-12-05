import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import { getAuthUser, getSessionGeneration, useAuthStore } from "@/features/auth/hooks/useAuth";
import { getApiErrorMessage } from "@/services/apiClient";
import { replyReview, type ReviewReply, type ReviewResponse } from "../reviewService";

type Props = { reviewId: number; revieweeId?: number; reply?: ReviewReply | null; canReply?: boolean;
  onSaved?: (review: ReviewResponse) => void; onReload?: () => void };

export default function ReviewReplyBox({ reviewId, revieweeId, reply, canReply: allowed = false, onSaved, onReload }: Props) {
  const { t, i18n } = useTranslation(); const { theme } = useTheme();
  const user = useAuthStore(state => state.user);
  const canReply = Boolean(user && allowed && user.userId === revieweeId && user.roles.some(role => role === "Customer" || role === "Owner"));
  const [current, setCurrent] = useState(reply); const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(""); const [version, setVersion] = useState<number | undefined>();
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [conflict, setConflict] = useState(false);
  const locked = useRef(false); const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { setCurrent(reply); }, [reviewId, reply]);
  if (!current && !canReply) return null;
  const action = (label: string, handler: () => void, disabled = false) => <Pressable accessibilityRole="button" accessibilityLabel={label}
    disabled={disabled} onPress={handler} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 10, opacity: disabled ? 0.45 : 1 }}>
    <AppText style={{ color: theme.brand, fontWeight: "700", fontSize: 13 }}>{label}</AppText></Pressable>;
  function edit() { setDraft(current?.comment ?? ""); setVersion(current?.version); setError(""); setConflict(false); setEditing(true); }
  async function save() {
    if (locked.current || !canReply || conflict || !draft.trim() || draft.trim().length > 1000) return;
    locked.current = true; setBusy(true); setError("");
    const generation = getSessionGeneration(); const owner = getAuthUser()?.userId;
    try {
      const updated = await replyReview(reviewId, draft, version);
      if (!alive.current || generation !== getSessionGeneration() || getAuthUser()?.userId !== owner) return;
      setCurrent(updated.reply); setEditing(false); onSaved?.(updated);
    } catch (cause) {
      if (!alive.current || generation !== getSessionGeneration()) return;
      const stale = (cause as { response?: { status?: number } }).response?.status === 409;
      setConflict(stale); setError(stale ? t("mobile:memberParity.review.conflict") : getApiErrorMessage(cause, t("common:reviewReply.saveFailed")));
    } finally { locked.current = false; if (alive.current && generation === getSessionGeneration()) setBusy(false); }
  }
  return <View accessibilityLabel={t("common:reviewReply.sectionAria")} style={{ marginTop: 12, padding: 12, borderRadius: 14,
    backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border, gap: 8 }}>
    {current && <><AppText style={{ color: theme.text, fontWeight: "700", fontSize: 12 }}>{t("common:reviewReply.heading")} · {current.replierName}</AppText>
      <AppText selectable style={{ color: theme.text, fontSize: 13, lineHeight: 21 }}>{current.comment}</AppText>
      <AppText style={{ color: theme.muted, fontSize: 11 }}>{new Date(current.updatedAt).toLocaleDateString(i18n.language === "en" ? "en-GB" : "vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}{current.version > 1 ? t("common:reviewReply.edited") : ""}</AppText></>}
    {editing && canReply ? <><AppText style={{ color: theme.muted, fontSize: 12 }}>{t("common:reviewReply.hint")}</AppText>
      <TextInput accessibilityLabel={t("common:reviewReply.contentLabel")} value={draft} onChangeText={setDraft} multiline maxLength={1000}
        editable={!busy} placeholder={t("common:reviewReply.placeholder")} placeholderTextColor={theme.muted}
        style={{ minHeight: 110, textAlignVertical: "top", padding: 12, color: theme.text, borderRadius: 10, borderWidth: 1, borderColor: theme.border }} />
      <AppText style={{ fontSize: 11, color: theme.muted }}>{t("common:reviewReply.charCount", { current: draft.length })}</AppText>
      {error ? <AppText accessibilityRole="alert" style={{ color: theme.danger, fontSize: 12 }}>{error}</AppText> : null}
      {conflict && onReload ? action(t("mobile:memberParity.review.reload"), () => { setEditing(false); setConflict(false); setError(""); onReload(); }) : null}
      <View style={{ flexDirection: "row", justifyContent: "flex-end", flexWrap: "wrap" }}>
        {action(t("common:reviewReply.cancel"), () => { setEditing(false); setError(""); }, busy)}
        {busy ? <ActivityIndicator color={theme.brand} /> : action(t(current ? "common:reviewReply.saveEdit" : "common:reviewReply.send"), () => { void save(); }, !draft.trim() || conflict)}
      </View></> : canReply ? action(t(current ? "common:reviewReply.editReply" : "common:reviewReply.button"), edit) : null}
  </View>;
}
