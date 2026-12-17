import type { ImagePickerAsset } from "expo-image-picker";
import type { UploadFileInput } from "@/types/upload";

export type DisputeEvidence = { uri: string; name: string; mime: string; size?: number | null; file?: File };
export const MAX_EVIDENCE_IMAGES = 6;

export function toDisputeEvidence(asset: ImagePickerAsset): DisputeEvidence {
  return {
    uri: asset.uri,
    name: asset.fileName ?? asset.file?.name ?? "evidence.jpg",
    mime: asset.mimeType ?? (asset.file?.type || "image/jpeg"),
    size: asset.fileSize ?? asset.file?.size,
    file: asset.file,
  };
}

export function isValidDisputeEvidence(file: DisputeEvidence) {
  return ["image/jpeg", "image/png", "image/webp"].includes(file.mime)
    && (file.size == null || (file.size > 0 && file.size <= 5 * 1024 * 1024));
}

export function toDisputeUpload({ uri, name, mime, file }: DisputeEvidence): UploadFileInput {
  return file ?? { uri, name, type: mime };
}
