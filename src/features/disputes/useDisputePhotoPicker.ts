import * as ImagePicker from "expo-image-picker";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { MAX_EVIDENCE_IMAGES, isValidDisputeEvidence, toDisputeEvidence, type DisputeEvidence } from "./disputeEvidence";

export function useDisputePhotoPicker(count: number, disabled: boolean, onAdd: (photos: DisputeEvidence[]) => void, onError: (message: string) => void) {
  const { t } = useTranslation();
  const picking = useRef(false);
  const remaining = MAX_EVIDENCE_IMAGES - count;
  const canPick = !disabled && remaining > 0;

  async function pick() {
    if (!canPick || picking.current) return;
    picking.current = true;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: remaining > 1,
        quality: 0.8,
        selectionLimit: remaining,
      });
      if (result.canceled || !result.assets.length) return;
      const photos = result.assets.map(toDisputeEvidence);
      if (photos.length > remaining || !photos.every(isValidDisputeEvidence)) {
        onError(t("disputes:toast.invalidImagesLimitMessage"));
        return;
      }
      onAdd(photos);
      onError("");
    } catch {
      onError(t("mobile:dispute.photoPickerFailed"));
    } finally {
      picking.current = false;
    }
  }

  return { canPick, pick };
}
