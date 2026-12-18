import { useEffect, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { useTranslation } from "react-i18next";
import AppText from "@/components/AppText";
import { useTheme } from "@/theme/useTheme";
import { getSessionGeneration } from "@/features/auth/hooks/useAuth";
import { TicketImageInput, useTicketImages } from "@/features/supportTickets/TicketAttachments";
import { TicketButton, TicketNotice } from "@/features/supportTickets/TicketUi";
import type { VehicleRestriction } from "./types";
import { violationError } from "./violationModel";
import { getVehicleRestriction, submitVehicleAppeal, uploadViolationEvidence } from "./violationService";

export default function VehicleAppealPanel({ vehicleId, held }: { vehicleId: number; held: boolean }) {
  const { t } = useTranslation("violations");
  const { theme } = useTheme();
  const [data, setData] = useState<VehicleRestriction | null>(null);
  const [reason, setReason] = useState("");
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const active = useRef(false);
  const images = useTicketImages({ max: 5, uploadFile: uploadViolationEvidence });

  useEffect(() => {
    active.current = true;
    const abort = new AbortController();
    getVehicleRestriction(vehicleId, abort.signal).then(value => {
      if (!abort.signal.aborted) setData(value);
    }).catch(err => {
      if (!abort.signal.aborted) setError(violationError(err));
    });
    return () => { active.current = false; abort.abort(); };
  }, [vehicleId, reload]);

  async function submit() {
    if (busy || images.picking || !data || reason.trim().length < 20) return;
    setBusy(true);
    setError("");
    const generation = getSessionGeneration();
    const stillActive = () => active.current && generation === getSessionGeneration();
    try {
      const evidenceUrls = await images.uploadUrls();
      if (!stillActive()) return;
      const response = await submitVehicleAppeal(vehicleId, { version: data.version, reason: reason.trim(), evidenceUrls });
      if (!stillActive()) return;
      setData(response);
      setOpened(false);
      images.clear();
    } catch (err) {
      if (stillActive()) setError(violationError(err));
    } finally {
      if (stillActive()) setBusy(false);
    }
  }

  if (!data && !held) return null;
  return <View style={{ borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, padding: 16, gap: 10 }}>
    <AppText display style={{ color: theme.text, fontWeight: "700" }}>{t("appeal.title")}</AppText>
    {data?.appeal && <AppText style={{ color: theme.text }}>{t(`appeal.${data.appeal.status}`)}</AppText>}
    {data?.appeal?.resolution && <AppText style={{ color: theme.muted }}>{data.appeal.resolution}</AppText>}
    {data?.isHeld && !data.appeal && !opened && <TicketButton title={t("appeal.open")} onPress={() => setOpened(true)} />}
    {data?.isHeld && !data.appeal && opened && <>
      <TextInput accessibilityLabel={t("appeal.reason")} placeholder={t("appeal.reason")} placeholderTextColor={theme.placeholder}
        value={reason} onChangeText={setReason} multiline maxLength={2000} editable={!busy}
        style={{ minHeight: 92, borderRadius: 12, borderWidth: 1, borderColor: theme.border, padding: 12, color: theme.text, textAlignVertical: "top" }} />
      <TicketImageInput images={images} title={t("appeal.evidence")} disabled={busy} />
      <TicketButton title={t("appeal.submit")} onPress={() => void submit()} busy={busy}
        disabled={reason.trim().length < 20 || images.picking} />
    </>}
    {error ? <><TicketNotice message={error} /><TicketButton title={t("detail.reload")} secondary onPress={() => { setError(""); setReload(n => n + 1); }} /></> : null}
  </View>;
}
