import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, TextInput, View } from "react-native";
import { Text, Pressable, useAssistantLocale } from "../assistantLocale";
import { useAssistantTheme } from "../assistantTheme";
import { assistantFailure, patchDraft } from "../assistantService";
import { autocompleteGoongPlaces, getGoongPlaceDetail } from "@/features/locations/services/locationService";
import type { GoongPlaceDetailResponse, GoongPlacePrediction } from "@/features/locations/types";

export function AssistantAddressCard({ data, conversationId, disabled, onChanged, onContinue }: {
  data: Record<string, unknown>; conversationId: string; disabled?: boolean;
  onChanged: () => void; onContinue?: (content: string) => Promise<void>;
}) {
  const { theme } = useAssistantTheme();
  const locale = useAssistantLocale();
  const [query, setQuery] = useState(String(data.query ?? ""));
  const [suggestions, setSuggestions] = useState<GoongPlacePrediction[]>([]);
  const [selected, setSelected] = useState<GoongPlaceDetailResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const saved = useRef(false);
  useEffect(() => {
    if (disabled || selected || saved.current || query.trim().length < 3) { setSuggestions([]); setSearching(false); return; }
    let active = true;
    const timer = setTimeout(() => {
      setSearching(true); setError("");
      autocompleteGoongPlaces(query.trim(), 5).then(items => { if (active) { setSuggestions(items); if (!items.length) setError("Chưa tìm được địa chỉ. Bạn kiểm tra lại số nhà, đường và khu vực nhé."); } })
        .catch(() => { if (active) setError("Chưa tìm được địa chỉ. Bạn kiểm tra lại số nhà, đường và khu vực nhé."); })
        .finally(() => { if (active) setSearching(false); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [query, selected, disabled]);
  async function choose(placeId: string) {
    if (lock.current || disabled) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const place = await getGoongPlaceDetail(placeId);
      if (!place || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) throw new Error("invalid location");
      setSelected(place); setSuggestions([]);
    } catch { setError("Chưa xác định được vị trí. Bạn chọn lại địa chỉ giúp mình nhé."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function confirm() {
    if (lock.current || disabled || !selected) return;
    lock.current = true; setBusy(true); setError("");
    try {
      if (!saved.current) {
        const prefix = data.field === "return" ? "return" : "pickup";
        await patchDraft(conversationId, Number(data.version), {
          [`${prefix}Address`]: selected.formattedAddress.slice(0, 500),
          [`${prefix}Latitude`]: selected.latitude, [`${prefix}Longitude`]: selected.longitude,
        });
        saved.current = true; onChanged();
      }
      if (onContinue) await onContinue(locale === "en" ? "Continue booking with the confirmed address" : "Tiếp tục đặt xe với địa chỉ vừa xác nhận");
    } catch (failure) { setError(assistantFailure(failure, "Thông tin đã thay đổi. Bạn tiếp tục đặt xe để lấy địa chỉ và báo giá mới nhé.", locale, true)); }
    finally { lock.current = false; setBusy(false); }
  }
  const button = { padding: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 10, opacity: disabled || busy ? 0.5 : 1 };
  return <View style={{ gap: 8, padding: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 14 }}>
    <Text style={{ color: theme.text, fontWeight: "700" }}>{data.field === "return" ? "Vị trí trả xe" : "Vị trí giao xe"}</Text>
    {!saved.current && <TextInput accessibilityLabel={locale === "en" ? "Find address" : "Tìm địa chỉ"} maxLength={500} value={query} editable={!disabled && !busy}
      onChangeText={value => { setQuery(value); setSelected(null); setSuggestions([]); }} style={{ ...button, color: theme.text }} />}
    {searching && <ActivityIndicator />}
    {!selected && suggestions.map(place => <Pressable key={place.placeId} accessibilityRole="button" disabled={disabled || busy} onPress={() => void choose(place.placeId)} style={button}>
      <Text style={{ color: theme.text }}>{place.description}</Text></Pressable>)}
    {selected && <><Text style={{ color: theme.text }}>{selected.formattedAddress}</Text>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${selected.latitude},${selected.longitude}`)} style={button}><Text style={{ color: theme.text }}>Xem vị trí trên bản đồ</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={disabled || busy} onPress={() => void confirm()} style={button}>
        <Text style={{ color: theme.text }}>{busy ? "Đang xử lý..." : saved.current ? "Tiếp tục đặt xe" : "Xác nhận vị trí và tiếp tục"}</Text></Pressable></>}
    {!!error && <Text accessibilityRole="alert" style={{ color: theme.text }}>{error}</Text>}
    {disabled && <Text style={{ color: theme.text }}>Thông tin đã thay đổi. Bạn tiếp tục trong tin nhắn mới nhất nhé.</Text>}
  </View>;
}
