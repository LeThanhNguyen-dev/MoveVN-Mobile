import type { ApiResponse } from "@/features/auth/types";
import i18n from "@/i18n";
import { apiClient } from "@/services/apiClient";
import { appendUploadFile, type UploadFileInput } from "@/types/upload";
import type { CreateViolation, VehicleRestriction, ViolationDetail, ViolationPage, ViolationQuery, ViolationReason } from "./types";
import { safeEvidence } from "./violationModel";

const base = "/api/violation-reports";
function required<T>(value: ApiResponse<T>): T { if (!value.status || value.data == null) throw new Error(value.message || i18n.t("mobile:violation.errors.invalidResponse")); return value.data; }
export async function getViolationReasons(signal?: AbortSignal) { return required((await apiClient.get<ApiResponse<ViolationReason[]>>(`${base}/reasons`, { signal })).data); }
export async function getMyViolations(params: ViolationQuery, signal?: AbortSignal) { return required((await apiClient.get<ApiResponse<ViolationPage>>(`${base}/my`, { params, signal })).data); }
export async function getViolation(id: string, signal?: AbortSignal) { return required((await apiClient.get<ApiResponse<ViolationDetail>>(`${base}/${id}`, { signal })).data); }
export async function createViolation(request: CreateViolation) { return required((await apiClient.post<ApiResponse<ViolationDetail>>(base, request)).data); }
export async function reportChatMessage(request: { roomId: string; messageId: string; reason: string; description: string }) {
  return required((await apiClient.post<ApiResponse<ViolationDetail>>(`${base}/chat-message`, request)).data);
}
export async function getVehicleRestriction(vehicleId: number, signal?: AbortSignal) {
  const { data } = await apiClient.get<ApiResponse<VehicleRestriction | null>>(`${base}/vehicles/${vehicleId}/restriction`, { signal });
  if (!data.status) throw new Error(data.message);
  return data.data ?? null;
}
export async function submitVehicleAppeal(vehicleId: number, data: { version: string; reason: string; evidenceUrls: string[] }) {
  return required((await apiClient.post<ApiResponse<VehicleRestriction>>(`${base}/vehicles/${vehicleId}/appeal`, data)).data);
}
export async function uploadViolationEvidence(file: UploadFileInput) {
  const body = new FormData(); appendUploadFile(body, "file", file);
  const url = required((await apiClient.post<ApiResponse<{ url: string }>>(`${base}/evidence`, body, { headers: { "Content-Type": "multipart/form-data" } })).data).url;
  if (typeof url !== "string" || !safeEvidence(url)) throw new Error(i18n.t("mobile:violation.errors.invalidEvidenceResponse"));
  return url;
}
