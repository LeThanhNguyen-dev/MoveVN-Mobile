import type { Theme } from "@/theme/tokens";

export type StatusStyle = { bg: string; text: string; border: string; dot: string };

// Bảng màu bám đúng web DisputePage (DisputePage.tsx statusColors):
// Open=blue, Investigating=amber, NeedMoreEvidence=orange,
// DecisionIssued=cyan, AwaitingExternalSettlement=fuchsia,
// Escalated=violet, Resolved=emerald.
const LIGHT_STYLES: Record<string, StatusStyle> = {
  Open: { bg: "#DBEAFE", text: "#1E40AF", border: "#93C5FD", dot: "#2563EB" },
  Investigating: { bg: "#FEF3C7", text: "#92400E", border: "#FCD34D", dot: "#D97706" },
  NeedMoreEvidence: { bg: "#FFEDD5", text: "#9A3412", border: "#FDBA74", dot: "#EA580C" },
  DecisionIssued: { bg: "#E0F2FE", text: "#075985", border: "#7DD3FC", dot: "#0284C7" },
  AwaitingExternalSettlement: { bg: "#FAE8FF", text: "#86198F", border: "#E879F9", dot: "#C026D3" },
  Escalated: { bg: "#EDE9FE", text: "#5B21B6", border: "#C4B5FD", dot: "#7C3AED" },
  Resolved: { bg: "#D1FAE5", text: "#065F46", border: "#6EE7B7", dot: "#059669" },
};

const DARK_STYLES: Record<string, StatusStyle> = {
  Open: { bg: "#1E3A8A55", text: "#BFDBFE", border: "#3B82F688", dot: "#60A5FA" },
  Investigating: { bg: "#78350F55", text: "#FDE68A", border: "#F59E0B88", dot: "#FBBF24" },
  NeedMoreEvidence: { bg: "#7C2D1255", text: "#FED7AA", border: "#EA580C88", dot: "#FB923C" },
  DecisionIssued: { bg: "#0C4A6E55", text: "#BAE6FD", border: "#0284C788", dot: "#38BDF8" },
  AwaitingExternalSettlement: { bg: "#701A7555", text: "#F5D0FE", border: "#C026D388", dot: "#E879F9" },
  Escalated: { bg: "#4C1D9555", text: "#DDD6FE", border: "#7C3AED88", dot: "#A78BFA" },
  Resolved: { bg: "#064E3B55", text: "#A7F3D0", border: "#05966988", dot: "#34D399" },
};

const FALLBACK_LIGHT: StatusStyle = { bg: "#F1F5F9", text: "#475569", border: "#E2E8F0", dot: "#64748B" };
const FALLBACK_DARK: StatusStyle = { bg: "#2A244233", text: "#ABA2C9", border: "#342C52", dot: "#6E6591" };

// Màu cho trạng thái hồ sơ phạt nguội — cùng họ màu để phân biệt nhanh.
const FINE_LIGHT: Record<string, StatusStyle> = {
  Submitted: { bg: "#DBEAFE", text: "#1E40AF", border: "#93C5FD", dot: "#2563EB" },
  AwaitingCustomerResponse: { bg: "#FEF3C7", text: "#92400E", border: "#FCD34D", dot: "#D97706" },
  ResponsibilityDisputed: { bg: "#FFEDD5", text: "#9A3412", border: "#FDBA74", dot: "#EA580C" },
  AwaitingPayment: { bg: "#FAE8FF", text: "#86198F", border: "#E879F9", dot: "#C026D3" },
  PaymentProofSubmitted: { bg: "#E0F2FE", text: "#075985", border: "#7DD3FC", dot: "#0284C7" },
  Resolved: { bg: "#D1FAE5", text: "#065F46", border: "#6EE7B7", dot: "#059669" },
  Rejected: { bg: "#FEE2E2", text: "#991B1B", border: "#FCA5A5", dot: "#DC2626" },
};

const FINE_DARK: Record<string, StatusStyle> = {
  Submitted: { bg: "#1E3A8A55", text: "#BFDBFE", border: "#3B82F688", dot: "#60A5FA" },
  AwaitingCustomerResponse: { bg: "#78350F55", text: "#FDE68A", border: "#F59E0B88", dot: "#FBBF24" },
  ResponsibilityDisputed: { bg: "#7C2D1255", text: "#FED7AA", border: "#EA580C88", dot: "#FB923C" },
  AwaitingPayment: { bg: "#701A7555", text: "#F5D0FE", border: "#C026D388", dot: "#E879F9" },
  PaymentProofSubmitted: { bg: "#0C4A6E55", text: "#BAE6FD", border: "#0284C788", dot: "#38BDF8" },
  Resolved: { bg: "#064E3B55", text: "#A7F3D0", border: "#05966988", dot: "#34D399" },
  Rejected: { bg: "#7F1D1D55", text: "#FECACA", border: "#EF444488", dot: "#F87171" },
};

export function getDisputeStatusStyle(status: string, mode: Theme["mode"]): StatusStyle {
  const table = mode === "dark" ? DARK_STYLES : LIGHT_STYLES;
  return table[status] ?? (mode === "dark" ? FALLBACK_DARK : FALLBACK_LIGHT);
}

export function getFineStatusStyle(status: string, mode: Theme["mode"]): StatusStyle {
  const table = mode === "dark" ? FINE_DARK : FINE_LIGHT;
  return table[status] ?? (mode === "dark" ? FALLBACK_DARK : FALLBACK_LIGHT);
}
