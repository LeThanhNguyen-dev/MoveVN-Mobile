import { Platform } from "react-native";
import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";

export async function downloadDisputePdf(id: number) {
  const response = await apiClient.get<ArrayBuffer>(`${endpoints.disputes.byId(id)}/pdf`, { responseType: "arraybuffer" });
  const filename = `MoveVN-tranh-chap-${id}.pdf`;
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const [{ File, Paths }, sharing] = await Promise.all([import("expo-file-system"), import("expo-sharing")]);
  if (!await sharing.isAvailableAsync()) throw new Error(i18n.t("disputes:pdf.unavailable"));
  const file = new File(Paths.cache, `${Date.now()}-${filename}`);
  try {
    file.write(new Uint8Array(response.data));
    await sharing.shareAsync(file.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: i18n.t("disputes:pdf.download") });
  } finally {
    if (file.exists) file.delete();
  }
}

export async function downloadDisputePackage(id: number) {
  const response = await apiClient.get<ArrayBuffer>(`${endpoints.disputes.byId(id)}/package`, { responseType: "arraybuffer" });
  const filename = `MoveVN-HoSoTranhChap-TC${id}.zip`;
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([response.data], { type: "application/zip" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const [{ File, Paths }, sharing] = await Promise.all([import("expo-file-system"), import("expo-sharing")]);
  if (!await sharing.isAvailableAsync()) throw new Error(i18n.t("disputes:pdf.unavailable"));
  const file = new File(Paths.cache, `${Date.now()}-${filename}`);
  try {
    file.write(new Uint8Array(response.data));
    await sharing.shareAsync(file.uri, { mimeType: "application/zip", UTI: "public.zip-archive", dialogTitle: i18n.t("disputes:pdf.downloadPackage") });
  } finally {
    if (file.exists) file.delete();
  }
}
