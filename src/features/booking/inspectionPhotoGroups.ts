import { INSPECTION_PHOTO_CATEGORIES, type PhotoCategory } from "./inspectionComparison";

export const INSPECTION_PHOTO_GROUPS = ["outside", "inside", "extra", "unclassified"] as const;
export type InspectionPhotoGroup = typeof INSPECTION_PHOTO_GROUPS[number];

export function inspectionPhotoCategory(category?: string | null): PhotoCategory | "Unclassified" {
  return INSPECTION_PHOTO_CATEGORIES.includes(category as PhotoCategory) ? category as PhotoCategory : "Unclassified";
}

export function inspectionPhotoGroup(category?: string | null): InspectionPhotoGroup {
  const recorded = inspectionPhotoCategory(category);
  if (recorded === "Unclassified") return "unclassified";
  if (recorded === "Dashboard" || recorded === "Interior") return "inside";
  if (recorded === "Damage" || recorded === "Other") return "extra";
  return "outside";
}

export function inspectionCaptureCategories(vehicleType: string | null | undefined, group: InspectionPhotoGroup) {
  return INSPECTION_PHOTO_CATEGORIES.filter(category => inspectionPhotoGroup(category) === group
    && (category !== "Interior" || vehicleType === "Car"));
}

export function groupInspectionPhotos<T extends { photoCategory?: string | null }>(photos: T[]) {
  return INSPECTION_PHOTO_GROUPS.map(key => ({ key, photos: photos.filter(photo => inspectionPhotoGroup(photo.photoCategory) === key) }))
    .filter(group => group.photos.length > 0);
}
