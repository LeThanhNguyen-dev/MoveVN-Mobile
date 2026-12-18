import type { ComponentRef } from "react";
import { AlertCircle, Globe } from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import AppText from "@/components/AppText";
import { translateVehicleDescription } from "@/features/vehicles/services/vehicleService";
import { getApiErrorMessage } from "@/services/apiClient";
import type { Theme } from "@/theme/tokens";
import { useTheme } from "@/theme/useTheme";

type Props = {
  value: string;
  onChange: (value: string) => void;
  viText: string;
  onFocus?: (input: ComponentRef<typeof TextInput>) => void;
  onBlur?: (input: ComponentRef<typeof TextInput>) => void;
};

export default function VehicleDescriptionEnField({ value, onChange, viText, onFocus, onBlur }: Props) {
  const { t } = useTranslation("owner");
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState("");

  const canTranslate = viText.trim().length > 0 && !translating;

  async function handleTranslate() {
    const source = viText.trim();
    if (!source || translating) return;

    setTranslating(true);
    setError("");
    try {
      const result = await translateVehicleDescription(source);
      const translated = result?.text?.trim();
      if (!translated) {
        setError(t("vehicles.form.descriptionEn.emptyResult"));
        return;
      }
      onChange(translated);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, t("vehicles.form.descriptionEn.translateFailed")));
    } finally {
      setTranslating(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.labelRow}>
          <AppText style={styles.label}>{t("vehicles.form.descriptionEn.label")}</AppText>
          <AppText style={styles.optional}>{t("vehicles.form.descriptionEn.optional")}</AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("vehicles.form.descriptionEn.translateFromVi")}
          accessibilityHint={!viText.trim() ? t("vehicles.form.descriptionEn.translateDisabledTitle") : undefined}
          disabled={!canTranslate}
          onPress={() => void handleTranslate()}
          style={({ pressed }) => [
            styles.translateButton,
            !canTranslate && styles.translateButtonDisabled,
            pressed && canTranslate && styles.translateButtonPressed,
          ]}
        >
          {translating ? (
            <ActivityIndicator color={theme.brand} size="small" />
          ) : (
            <Globe color={canTranslate ? theme.brand : theme.faint} size={15} />
          )}
          <AppText style={[styles.translateText, !canTranslate && styles.translateTextDisabled]}>
            {translating ? t("vehicles.form.descriptionEn.translating") : t("vehicles.form.descriptionEn.translateFromVi")}
          </AppText>
        </Pressable>
      </View>

      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(text) => {
          onChange(text);
          if (error) setError("");
        }}
        onFocus={() => {
          if (inputRef.current) onFocus?.(inputRef.current);
        }}
        onBlur={() => {
          if (inputRef.current) onBlur?.(inputRef.current);
        }}
        multiline
        maxLength={1500}
        numberOfLines={4}
        scrollEnabled
        placeholder={t("vehicles.form.descriptionEn.placeholder")}
        placeholderTextColor={theme.placeholder}
        style={styles.input}
        textAlignVertical="top"
      />

      <AppText style={styles.hint}>{t("vehicles.form.descriptionEn.fallbackHint")}</AppText>

      {error ? (
        <View accessibilityLiveRegion="polite" style={styles.errorRow}>
          <AlertCircle color={theme.danger} size={15} />
          <AppText style={styles.errorText}>{error}</AppText>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: { gap: 8, marginTop: 10 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
    labelRow: { flex: 1, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 4 },
    label: { color: theme.muted, fontSize: 12, fontWeight: "700" },
    optional: { color: theme.faint, fontSize: 11, fontWeight: "500" },
    translateButton: {
      minHeight: 34,
      maxWidth: 170,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.brandBorder,
      backgroundColor: theme.brandSoft,
      paddingHorizontal: 11,
    },
    translateButtonDisabled: { borderColor: theme.border, backgroundColor: theme.surfaceAlt, opacity: 0.72 },
    translateButtonPressed: { opacity: 0.72 },
    translateText: { color: theme.brand, fontSize: 12, fontWeight: "800", flexShrink: 1 },
    translateTextDisabled: { color: theme.faint },
    input: {
      height: 112,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.border,
      borderRadius: 12,
      backgroundColor: theme.surface,
      paddingHorizontal: 12,
      paddingVertical: 11,
      color: theme.text,
      fontSize: 14,
      lineHeight: 21,
    },
    hint: { color: theme.muted, fontSize: 12, lineHeight: 17 },
    errorRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
    errorText: { flex: 1, color: theme.danger, fontSize: 12, lineHeight: 17, fontWeight: "600" },
  });
