import { expect, it } from "vitest";
import { inspectionComparison, INSPECTION_PHOTO_CATEGORIES } from "@/features/booking/inspectionComparison";

import { inspectionComparison as webComparison } from "../../MoveVN-FrontEnd/src/features/booking/inspectionComparison";

it("keeps all twelve angles in the same order on web and mobile with shuffled returns", () => {
  const before = INSPECTION_PHOTO_CATEGORIES.map((photoCategory, id) => ({ id, photoCategory, imageUrl: "before/" + id }));
  const after = before.map(photo => ({ ...photo, id: photo.id + 12, imageUrl: "after/" + photo.id })).reverse();
  const groups = inspectionComparison(before, after);
  expect(groups).toHaveLength(12);
  expect(webComparison(before, after)).toEqual(groups);
  groups.forEach((group, index) => {
    expect(group.category).toBe(INSPECTION_PHOTO_CATEGORIES[index]);
    expect(group.before.map(photo => photo.id)).toEqual([index]);
    expect(group.after.map(photo => photo.id)).toEqual([index + 12]);
  });
});

it("matches recorded camera angles across different upload orders and preserves missing sides", () => {
  const groups = inspectionComparison([{ id: 1, imageUrl: "rear", photoCategory: "Rear" }, { id: 2, imageUrl: "front", photoCategory: "Front" }], [{ id: 3, imageUrl: "front-return", photoCategory: "Front" }]);
  expect(groups[0]).toMatchObject({ category: "Front", before: [{ id: 2 }], after: [{ id: 3 }] });
  expect(groups[1]).toMatchObject({ category: "Rear", before: [{ id: 1 }], after: [] });
});

it("keeps legacy, unknown and repeated damage photos without inventing a match", () => {
  const groups = inspectionComparison([{ id: 1, imageUrl: "legacy" }, { id: 2, imageUrl: "old", photoCategory: "Unknown" }], [{ id: 3, imageUrl: "d1", photoCategory: "Damage" }, { id: 4, imageUrl: "d2", photoCategory: "Damage" }]);
  expect(groups[0]!.category).toBe("Damage"); expect(groups[0]!.after).toHaveLength(2);
  expect(groups[1]!.category).toBe("Unclassified"); expect(groups[1]!.before).toHaveLength(2);
  expect(inspectionComparison([], [])).toEqual([]);
});
