import PhotoPreview from "@/components/PhotoPreview";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";
import { MAX_EVIDENCE_IMAGES, isValidDisputeEvidence, toDisputeEvidence, type DisputeEvidence } from "../disputeEvidence";

export type TrafficFineForm = {
  noticeNumber: string;
  issuingAuthority: string;
  licensePlate: string;
  violationAt: string;
  dueAt: string;
  amount: string;
  paymentMode: "CustomerPaysAuthority" | "ReimburseOwner";
  ownerPaidAt: string;
};

export const emptyTrafficFineForm: TrafficFineForm = {
  noticeNumber: "",
  issuingAuthority: "",
  licensePlate: "",
  violationAt: "",
  dueAt: "",
  amount: "",
  paymentMode: "CustomerPaysAuthority",
  ownerPaidAt: "",
};

/** Ngày giờ Việt Nam "YYYY-MM-DD HH:mm" → ISO. Null khi sai định dạng. */
export function parseVietnamDateTime(value: string): string | null {
  const normalized = value.trim().replace(" ", "T");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(normalized)) return null;
  const date = new Date(`${normalized}:00+07:00`);
  if (Number.isNaN(date.getTime())) return null;
  const local = new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString();
  return local.slice(0, 16) === normalized ? date.toISOString() : null;
}

export function validProofAssets(files: DisputeEvidence[]): boolean {
  return files.length >= 1 && files.length <= MAX_EVIDENCE_IMAGES && files.every(isValidDisputeEvidence);
}

export default function TrafficFineCreateFields({
  value,
  onChange,
  owner,
  receipts,
  onReceipts,
  disabled = false,
}: {
  value: TrafficFineForm;
  onChange: (v: TrafficFineForm) => void;
  owner: boolean;
  receipts: DisputeEvidence[];
  onReceipts: (files: DisputeEvidence[]) => void;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [error, setError] = useState("");

  function set<K extends keyof TrafficFineForm>(key: K, text: string) {
    onChange({ ...value, [key]: text });
  }

  async function pickReceipts() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: MAX_EVIDENCE_IMAGES,
    });
    if (result.canceled) return;
    const picked = result.assets.map(toDisputeEvidence);
    if (!validProofAssets(picked)) {
      setError(t("disputes:toast.invalidImagesLimitMessage"));
      return;
    }
    setError("");
    onReceipts(picked);
  }

  return (
    <View style={styles.box}>
      <Text style={styles.boxTitle}>{t("disputes:createTrafficFine.legend")}</Text>
      <Text style={styles.label}>{t("disputes:trafficFine.noticeNumber")}</Text>
      <TextInput editable={!disabled} value={value.noticeNumber} onChangeText={(t) => set("noticeNumber", t)} maxLength={100} style={styles.input} />
      <Text style={styles.label}>{t("disputes:trafficFine.issuingAuthority")}</Text>
      <TextInput editable={!disabled} value={value.issuingAuthority} onChangeText={(t) => set("issuingAuthority", t)} maxLength={200} style={styles.input} />
      <Text style={styles.label}>{t("disputes:trafficFine.licensePlate")}</Text>
      <TextInput editable={!disabled} value={value.licensePlate} onChangeText={(t) => set("licensePlate", t.toUpperCase())} maxLength={32} autoCapitalize="characters" style={styles.input} />
      <Text style={styles.label}>{t("disputes:createTrafficFine.amountLabel")}</Text>
      <TextInput editable={!disabled} value={value.amount} onChangeText={(t) => set("amount", t.replace(/[^0-9]/g, ""))} keyboardType="number-pad" style={styles.input} />
      <Text style={styles.label}>{t("mobile:dispute.fineForm.violationAtLabel")}</Text>
      <TextInput editable={!disabled} value={value.violationAt} onChangeText={(t) => set("violationAt", t)} placeholder="YYYY-MM-DD HH:mm" placeholderTextColor={theme.placeholder} style={styles.input} />
      <Text style={styles.label}>{t("mobile:dispute.fineForm.dueAtLabel")}</Text>
      <TextInput
        editable={!disabled}
        value={value.dueAt}
        onChangeText={(t) => set("dueAt", t)}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={theme.placeholder}
        style={styles.input}
      />
      <Text style={styles.label}>{t("disputes:createTrafficFine.paymentModeLabel")}</Text>
      <View style={styles.modeRow}>
        {(["CustomerPaysAuthority", "ReimburseOwner"] as const).map((mode) => (
          <Pressable
            key={mode}
            disabled={disabled || (mode === "ReimburseOwner" && !owner)}
            onPress={() => (mode === "ReimburseOwner" && !owner ? undefined : onChange({ ...value, paymentMode: mode }))}
            style={[styles.modeChip, value.paymentMode === mode && styles.modeChipActive]}
          >
            <Text style={[styles.modeText, value.paymentMode === mode && styles.modeTextActive]}>
              {mode === "CustomerPaysAuthority"
                ? t("mobile:dispute.fineForm.customerPays")
                : t("mobile:dispute.fineForm.reimburseOwner")}
            </Text>
          </Pressable>
        ))}
      </View>
      {value.paymentMode === "ReimburseOwner" && (
        <>
          <Text style={styles.label}>{t("mobile:dispute.fineForm.ownerPaidAtLabel")}</Text>
          <TextInput editable={!disabled} value={value.ownerPaidAt} onChangeText={(t) => set("ownerPaidAt", t)} placeholder="YYYY-MM-DD HH:mm" placeholderTextColor={theme.placeholder} style={styles.input} />
          <Pressable disabled={disabled} onPress={() => void pickReceipts()} style={styles.pickButton}>
            <Text style={styles.pickText}>{t("mobile:dispute.fineForm.pickReceipts", { count: receipts.length })}</Text>
          </Pressable>
          <PhotoPreview photos={receipts} disabled={disabled} onRemove={index => onReceipts(receipts.filter((_, i) => i !== index))} />
        </>
      )}
      {error ? <Text accessibilityRole="alert" style={{ color: theme.danger }}>{error}</Text> : null}
      <Text style={styles.muted}>{t("mobile:dispute.fineForm.noticeHint")}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    box: { gap: 8, borderWidth: 1, borderColor: theme.brandBorder, backgroundColor: theme.brandSoft, borderRadius: 12, padding: 12 },
    boxTitle: { color: theme.text, fontSize: 14, fontWeight: "800" },
    label: { color: theme.text, fontSize: 13, fontWeight: "700", marginTop: 4 },
    input: {
      backgroundColor: theme.input,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: theme.text,
      fontSize: 14,
    },
    muted: { color: theme.muted, fontSize: 12 },
    modeRow: { flexDirection: "row", gap: 8 },
    modeChip: { flex: 1, borderWidth: 1, borderColor: theme.border, borderRadius: 10, paddingVertical: 10, alignItems: "center" },
    modeChipActive: { borderColor: theme.brand, backgroundColor: theme.brandSoft },
    modeText: { color: theme.muted, fontSize: 13, fontWeight: "700" },
    modeTextActive: { color: theme.brand },
    pickButton: { borderRadius: 10, backgroundColor: theme.surfaceAlt, paddingVertical: 11, alignItems: "center" },
    pickText: { color: theme.brand, fontSize: 13, fontWeight: "800" },
  });

export function validateTrafficFineForm(value: TrafficFineForm, receiptCount: number): string | null {
  if (!value.noticeNumber.trim() || !value.issuingAuthority.trim() || !value.licensePlate.trim()) {
    return i18n.t("mobile:dispute.fineForm.errors.required");
  }
  if (!parseVietnamDateTime(value.violationAt)) return i18n.t("mobile:dispute.fineForm.errors.violationAt");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.dueAt.trim()) || !parseVietnamDateTime(`${value.dueAt.trim()}T00:00`)) {
    return i18n.t("mobile:dispute.fineForm.errors.dueAt");
  }
  const amount = Number(value.amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) return i18n.t("mobile:dispute.fineForm.errors.amount");
  if (value.paymentMode === "ReimburseOwner") {
    if (!parseVietnamDateTime(value.ownerPaidAt)) return i18n.t("mobile:dispute.fineForm.errors.ownerPaidAt");
    if (receiptCount < 1 || receiptCount > 6) return i18n.t("mobile:dispute.fineForm.errors.receipts");
  }
  return null;
}

export function canSubmitDispute(params: {
  submitting: boolean;
  bookingId: string;
  description: string;
  reportType: string;
  evidenceCount: number;
  paymentMode?: TrafficFineForm["paymentMode"];
  ownerReceiptCount: number;
}): boolean {
  const { submitting, bookingId, description, reportType, evidenceCount, paymentMode, ownerReceiptCount } = params;
  if (submitting || !bookingId || !description.trim()) return false;
  if (reportType !== "TrafficFine") return true;
  // Backend bắt buộc 1..6 ảnh chứng từ cho phạt nguội (TrafficFineService.RequireEvidence).
  if (evidenceCount < 1 || evidenceCount > 6) return false;
  if (paymentMode === "ReimburseOwner" && (ownerReceiptCount < 1 || ownerReceiptCount > 6)) return false;
  return true;
}

export function toCreateTrafficFineRequest(
  value: TrafficFineForm,
  ownerReceipt?: { urls: string[]; tokens: string[] },
) {
  const violationAt = parseVietnamDateTime(value.violationAt) as string;
  const dueAt = new Date(`${value.dueAt.trim()}T23:59:59+07:00`).toISOString();
  const ownerPaidAt = value.paymentMode === "ReimburseOwner" ? (parseVietnamDateTime(value.ownerPaidAt) as string) : undefined;
  return {
    noticeNumber: value.noticeNumber.trim(),
    issuingAuthority: value.issuingAuthority.trim(),
    licensePlate: value.licensePlate.trim().toUpperCase(),
    amount: Number(value.amount),
    paymentMode: value.paymentMode,
    violationAt,
    dueAt,
    ...(ownerPaidAt
      ? {
          ownerPaidAt,
          ownerPaymentEvidenceUrls: ownerReceipt?.urls.join("\n"),
          ownerPaymentEvidenceTokens: ownerReceipt?.tokens,
        }
      : {}),
  };
}
