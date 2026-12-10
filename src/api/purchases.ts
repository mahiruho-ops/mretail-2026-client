import { apiGet, apiSend, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { DebitNote, DebitNoteRow, Page, PayMode, Payment, PaymentDetailInput, PurchaseBill, PurchaseBillRow, TaxMode } from "./types";

export type PurchaseLineInput = {
  productId: string;
  unitId: string;
  qty: number;
  rate: number;
  discountAmount?: number;
  mrp?: number | null;
  hsn?: string;
  gstPercent?: number;
  batchNo?: string;
  expiryDate?: string;
};

export type SettlementInput = {
  docDate?: string;
  mode: PayMode;
  amount: number;
  note?: string;
} & PaymentDetailInput;

export type PaymentInput = {
  purchaseBillId: string;
  docDate: string;
  mode: PayMode;
  amount: number;
  note?: string;
} & PaymentDetailInput;

export type PurchaseInput = {
  supplierId: string;
  docDate: string;
  taxMode?: TaxMode;
  note?: string;
  discountAmount?: number;
  creditToApply?: number;
  lines?: PurchaseLineInput[];
  payments?: SettlementInput[];
};

export function listPurchaseBills(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<PurchaseBillRow>>(companyPath(companyId, `/purchase-bills${qs(query)}`));
}

export function getPurchaseBill(companyId: string, id: string) {
  return apiGet<PurchaseBill>(companyPath(companyId, `/purchase-bills/${id}`));
}

export function createPurchaseBill(companyId: string, body: PurchaseInput) {
  return apiSend<PurchaseBill>("POST", companyPath(companyId, "/purchase-bills"), body);
}

export function updatePurchaseBill(companyId: string, id: string, body: Partial<PurchaseInput>) {
  return apiSend<PurchaseBill>("PATCH", companyPath(companyId, `/purchase-bills/${id}`), body);
}

export function deletePurchaseBill(companyId: string, id: string) {
  return apiSend<void>("DELETE", companyPath(companyId, `/purchase-bills/${id}`));
}

export function postPurchaseBill(companyId: string, id: string) {
  return apiSend<PurchaseBill>("POST", companyPath(companyId, `/purchase-bills/${id}/post`));
}

export function listPayments(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<Payment>>(companyPath(companyId, `/payments${qs(query)}`));
}

export function createPayment(companyId: string, body: PaymentInput) {
  return apiSend<Payment>("POST", companyPath(companyId, "/payments"), body);
}

export function updatePayment(companyId: string, id: string, body: Partial<Omit<PaymentInput, "purchaseBillId">>) {
  return apiSend<Payment>("PATCH", companyPath(companyId, `/payments/${id}`), body);
}

export function deletePayment(companyId: string, id: string) {
  return apiSend<void>("DELETE", companyPath(companyId, `/payments/${id}`));
}

export function postPayment(companyId: string, id: string) {
  return apiSend<Payment>("POST", companyPath(companyId, `/payments/${id}/post`));
}

export type DebitLineInput = { purchaseLineId: string; qty: number; amount?: number };

export function listDebitNotes(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<DebitNoteRow>>(companyPath(companyId, `/debit-notes${qs(query)}`));
}

export function getDebitNote(companyId: string, id: string) {
  return apiGet<DebitNote>(companyPath(companyId, `/debit-notes/${id}`));
}

export function createDebitNote(companyId: string, body: { purchaseBillId: string; docDate: string; note?: string; lines?: DebitLineInput[] }) {
  return apiSend<DebitNote>("POST", companyPath(companyId, "/debit-notes"), body);
}

export function updateDebitNote(companyId: string, id: string, body: { docDate?: string; note?: string; lines?: DebitLineInput[] }) {
  return apiSend<DebitNote>("PATCH", companyPath(companyId, `/debit-notes/${id}`), body);
}

export function deleteDebitNote(companyId: string, id: string) {
  return apiSend<void>("DELETE", companyPath(companyId, `/debit-notes/${id}`));
}

export function postDebitNote(companyId: string, id: string) {
  return apiSend<DebitNote>("POST", companyPath(companyId, `/debit-notes/${id}/post`));
}
