export const INSPECTION_PHOTO_CATEGORIES = ["Front", "Rear", "Left", "Right", "FrontLeft", "FrontRight", "RearLeft", "RearRight", "Dashboard", "Interior", "Damage", "Other"] as const;
export type PhotoCategory = typeof INSPECTION_PHOTO_CATEGORIES[number];
export type ComparisonPhoto = { id: string | number; imageUrl: string; photoCategory?: string | null; createdAt?: string };

// Group by recorded angle, never infer matching angles from upload order.
// Keep every photo, including legacy images and repeated damage/detail views.
export function inspectionComparison(before: ComparisonPhoto[], after: ComparisonPhoto[]) {
  const category = (photo: ComparisonPhoto) => INSPECTION_PHOTO_CATEGORIES.some(key => key === photo.photoCategory) ? photo.photoCategory! : "Unclassified";
  return [...INSPECTION_PHOTO_CATEGORIES, "Unclassified"].map(key => ({
    category: key, before: before.filter(photo => category(photo) === key), after: after.filter(photo => category(photo) === key),
  })).filter(group => group.before.length || group.after.length);
}
