import { expect, it } from "vitest";
import { inspectionComparison } from "@/features/booking/inspectionComparison";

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
