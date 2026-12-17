import type { ContractSurchargeTerm } from "@/features/contracts/types";

export const isLateReturnTerm = (term: ContractSurchargeTerm) =>
  ["latereturn", "overtime"].includes((term.feeType ?? "").toLowerCase());

const money = (value: number) => `${new Intl.NumberFormat("vi-VN").format(value)} VNĐ`;
const number = (value: number) => new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(value);

export const missingLateReturnPolicy = "Hợp đồng chưa ghi nhận chính sách phí trả xe trễ; chưa có căn cứ tính tự động khoản phí này từ hợp đồng.";

export function describeContractSurcharge(term: ContractSurchargeTerm): string {
  if (!isLateReturnTerm(term)) {
    return term.description || `${money(term.unitPrice ?? 0)}${term.calculationMethod === "PerHour" ? "/giờ" : term.calculationMethod === "PerKm" ? "/km" : ""}`;
  }

  const grace = term.lateGraceHours ?? 0;
  const parts = [
    "Thời gian trễ tính từ giờ trả xe đến thời điểm trả xe thực tế được ghi nhận trên hệ thống.",
    `Miễn phí trong ${number(grace)} giờ đầu; chỉ tính phí khi thời gian trễ vượt thời gian miễn phí.`,
  ];

  if (term.calculationMethod?.toLowerCase() === "perhour" && (term.unitPrice ?? 0) > 0) {
    parts.push(`Phí theo giờ: ${money(term.unitPrice!)}/giờ × số giờ trễ sau khi trừ ${number(grace)} giờ miễn phí (số giờ làm tròn đến 2 chữ số thập phân).`);
  } else {
    parts.push(`Phí theo ngày: ${money(term.unitPrice ?? 0)}/ngày × số ngày của phần thời gian trễ sau khi trừ giờ miễn phí; mỗi 24 giờ tính 01 ngày, phần lẻ làm tròn lên 01 ngày.`);
  }

  if ((term.lateDailyRate ?? 0) > 0 && (term.lateDayThresholdHours ?? 0) > 0) {
    parts.push(`Khi tổng thời gian trễ vượt ${number(term.lateDayThresholdHours!)} giờ và đã hết thời gian miễn phí: chuyển sang ${money(term.lateDailyRate!)}/ngày × số ngày trễ (tổng số giờ trễ / 24, làm tròn lên); không cộng thêm phí theo giờ.`);
  }

  parts.push(term.maxAmount != null ? `Tổng phí trả trễ tối đa: ${money(term.maxAmount)}.` : "Không quy định mức trần phí trả trễ.");
  if (term.description?.trim()) parts.push(`Ghi chú: ${term.description}`);
  return parts.join(" ");
}
