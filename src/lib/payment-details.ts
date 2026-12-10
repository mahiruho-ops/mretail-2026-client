import type { CardNetwork, PayMode } from "../api/types";

export const CARD_NETWORKS: Array<{ value: CardNetwork; label: string }> = [
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" },
  { value: "rupay", label: "RuPay" },
  { value: "amex", label: "Amex" },
  { value: "other", label: "Other" },
];

export type PaymentDetailFields = {
  referenceNo: string;
  upiId: string;
  cardLast4: string;
  cardNetwork: string;
};

const UPI_ID = /^[^\s@]+@[^\s@]+$/;

export function emptyPaymentDetails(): PaymentDetailFields {
  return { referenceNo: "", upiId: "", cardLast4: "", cardNetwork: "" };
}

export function paymentDetailFieldsFrom(row: {
  referenceNo?: string | null;
  upiId?: string | null;
  cardLast4?: string | null;
  cardNetwork?: string | null;
}): PaymentDetailFields {
  return {
    referenceNo: row.referenceNo ?? "",
    upiId: row.upiId ?? "",
    cardLast4: row.cardLast4 ?? "",
    cardNetwork: row.cardNetwork ?? "",
  };
}

export function hasPaymentDetail(fields: PaymentDetailFields): boolean {
  return Boolean(fields.referenceNo.trim() || fields.upiId.trim() || fields.cardLast4.trim() || fields.cardNetwork.trim());
}

export function validatePaymentDetails(mode: PayMode, fields: PaymentDetailFields): string | null {
  if (mode === "cash") return null;
  const referenceNo = fields.referenceNo.trim();
  if (referenceNo.length > 100) return "Reference cannot be longer than 100 characters";
  if (mode === "upi") {
    const upiId = fields.upiId.trim();
    if (upiId !== "" && (upiId.length > 100 || !UPI_ID.test(upiId))) return "UPI ID must look like name@bank";
  }
  if (mode === "card") {
    const cardLast4 = fields.cardLast4.trim();
    if (cardLast4 !== "" && !/^[0-9]{4}$/.test(cardLast4)) return "Card last 4 digits must be exactly 4 digits";
    const network = fields.cardNetwork.trim();
    if (network !== "" && !CARD_NETWORKS.some((item) => item.value === network)) return "Card network must be Visa, Mastercard, RuPay, Amex, or Other";
  }
  return null;
}

export function rowPaymentError(mode: PayMode, fields: PaymentDetailFields, amount: string): string | null {
  if (!(Number(amount) > 0) && !hasPaymentDetail(fields)) return null;
  return validatePaymentDetails(mode, fields);
}

export function paymentDetailsPayload(mode: PayMode, fields: PaymentDetailFields, clearBlanks = false): {
  referenceNo?: string | null;
  upiId?: string | null;
  cardLast4?: string | null;
  cardNetwork?: CardNetwork | null;
} {
  if (mode === "cash") {
    return clearBlanks ? { referenceNo: null, upiId: null, cardLast4: null, cardNetwork: null } : {};
  }
  const payload: {
    referenceNo?: string | null;
    upiId?: string | null;
    cardLast4?: string | null;
    cardNetwork?: CardNetwork | null;
  } = {};
  const put = (key: "referenceNo" | "upiId" | "cardLast4", raw: string) => {
    const trimmed = raw.trim();
    if (trimmed) payload[key] = trimmed;
    else if (clearBlanks) payload[key] = null;
  };
  if (mode === "upi" || mode === "card" || mode === "bank") put("referenceNo", fields.referenceNo);
  if (mode === "upi") put("upiId", fields.upiId);
  if (mode === "card") {
    put("cardLast4", fields.cardLast4);
    const network = fields.cardNetwork.trim();
    const known = CARD_NETWORKS.find((item) => item.value === network);
    if (known) payload.cardNetwork = known.value;
    else if (clearBlanks) payload.cardNetwork = null;
  }
  return payload;
}

export function formatPaymentSummary(row: {
  mode: string;
  referenceNo?: string | null;
  upiId?: string | null;
  cardLast4?: string | null;
  cardNetwork?: string | null;
}): string {
  if (row.mode === "card") {
    const parts = ["Card"];
    const network = CARD_NETWORKS.find((item) => item.value === row.cardNetwork)?.label ?? null;
    if (row.cardLast4 && network) parts.push(`•••• ${row.cardLast4} (${network})`);
    else if (row.cardLast4) parts.push(`•••• ${row.cardLast4}`);
    else if (network) parts.push(network);
    if (row.referenceNo) parts.push(`Ref ${row.referenceNo}`);
    return parts.join(" · ");
  }
  if (row.mode === "upi") {
    const parts = ["UPI"];
    if (row.upiId) parts.push(row.upiId);
    if (row.referenceNo) parts.push(`UTR ${row.referenceNo}`);
    return parts.join(" · ");
  }
  if (row.mode === "bank") return row.referenceNo ? `Bank · Ref ${row.referenceNo}` : "Bank";
  return "Cash";
}
