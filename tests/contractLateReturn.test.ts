import React from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { expect, it, vi } from "vitest";
import type { ContractContent, ContractSurchargeTerm } from "@/features/contracts/types";

vi.stubGlobal("React", React);
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
vi.mock("react-native", () => ({ View: "View", StyleSheet: { create: (value: unknown) => value } }));
vi.mock("@/components/AppText", () => ({ default: "Text" }));
vi.mock("@/features/vehicles/components/detail/detailTheme", () => ({
  detailFont: {}, useDetailTheme: () => ({ p: {} })
}));
vi.mock("@/features/booking/utils/format", () => ({
  formatDate: () => "06/12/2026", formatDateTime: () => "06/12/2026", formatMoney: () => "0đ"
}));
import ContractDocument from "@/features/contracts/components/ContractDocument";

async function renderTerm(term?: ContractSurchargeTerm) {
  const content = { id: 1, contractNumber: "HD-1", version: "1.0", createdAt: "2026-12-06",
    data: { surchargeTerms: term ? [term] : [] } } as ContractContent;
  let tree!: ReactTestRenderer;
  await act(async () => { tree = create(React.createElement(ContractDocument, { content })); });
  const text = JSON.stringify(tree.toJSON());
  await act(async () => { tree.unmount(); });
  return text;
}

it("shows the complete saved contract terms instead of replacing them with a short owner note", async () => {
  const complete = "Miễn 1 giờ; 100.000 VNĐ/giờ; quá 6 giờ: 1.000.000 VNĐ/ngày; tối đa 2.000.000 VNĐ.";
  const text = await renderTerm({ feeType: "LateReturn", name: "Phí trả trễ", description: "Mô tả ngắn",
    displayDescription: complete, unitPrice: 100000, calculationMethod: "PerHour" });
  expect(text).toContain(complete);
  expect(text).not.toContain("Mô tả ngắn");
});

it("can still show a legacy response without the new display field", async () => {
  expect(await renderTerm({ feeType: "LateReturn", description: "Điều khoản đã lưu trước đây." }))
    .toContain("Điều khoản đã lưu trước đây.");
});

it("does not invent a system fee when the saved contract has no term", async () => {
  const text = await renderTerm();
  expect(text).toContain("Không có khoản phí phát sinh được chốt trước.");
  expect(text).not.toContain("100.000");
});
