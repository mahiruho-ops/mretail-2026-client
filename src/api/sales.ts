import { apiGet, apiSend, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { CreditNote, CreditNoteRow, Page, PayMode, PaymentDetailInput, Receipt, SaleInvoice, SaleInvoiceRow, TaxMode } from "./types";

export type SaleLineInput = {
  productId: string;
  unitId: string;
  qty: number;
  rate: number;
  discountAmount?: number;
  gstPercent?: number;
  lotId?: string;
};

export type SaleReceiptInput = {
  docDate?: string;
  mode: PayMode;
  amount: number;
  note?: string;
} & PaymentDetailInput;

export type ReceiptInput = {
  saleInvoiceId: string;
  docDate: string;
  mode: PayMode;
  amount: number;
  note?: string;
} & PaymentDetailInput;

export type SaleInput = {
  customerId: string;
  staffId?: string | null;
  docDate: string;
  saleType?: "retail" | "wholesale";
  taxMode?: TaxMode;
  note?: string;
  discountAmount?: number;
  creditToApply?: number;
  lines?: SaleLineInput[];
  receipts?: SaleReceiptInput[];
};

export function listSaleInvoices(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<SaleInvoiceRow>>(companyPath(companyId, `/sale-invoices${qs(query)}`));
}

export function getSaleInvoice(companyId: string, id: string) {
  return apiGet<SaleInvoice>(companyPath(companyId, `/sale-invoices/${id}`));
}

export function createSaleInvoice(companyId: string, body: SaleInput) {
  return apiSend<SaleInvoice>("POST", companyPath(companyId, "/sale-invoices"), body);
}

export function updateSaleInvoice(companyId: string, id: string, body: Partial<SaleInput>) {
  return apiSend<SaleInvoice>("PATCH", companyPath(companyId, `/sale-invoices/${id}`), body);
}

export function deleteSaleInvoice(companyId: string, id: string) {
  return apiSend<void>("DELETE", companyPath(companyId, `/sale-invoices/${id}`));
}

export function postSaleInvoice(companyId: string, id: string) {
  return apiSend<SaleInvoice>("POST", companyPath(companyId, `/sale-invoices/${id}/post`));
}

export function listReceipts(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<Receipt>>(companyPath(companyId, `/receipts${qs(query)}`));
}

export function createReceipt(companyId: string, body: ReceiptInput) {
  return apiSend<Receipt>("POST", companyPath(companyId, "/receipts"), body);
}

export function postReceipt(companyId: string, id: string) {
  return apiSend<Receipt>("POST", companyPath(companyId, `/receipts/${id}/post`));
}

export function deleteReceipt(companyId: string, id: string) {
  return apiSend<void>("DELETE", companyPath(companyId, `/receipts/${id}`));
}

export type CreditLineInput = { saleLineId: string; qty: number; amount?: number };

export function listCreditNotes(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<CreditNoteRow>>(companyPath(companyId, `/credit-notes${qs(query)}`));
}

export function getCreditNote(companyId: string, id: string) {
  return apiGet<CreditNote>(companyPath(companyId, `/credit-notes/${id}`));
}

export function createCreditNote(companyId: string, body: { saleInvoiceId: string; docDate: string; note?: string; lines?: CreditLineInput[] }) {
  return apiSend<CreditNote>("POST", companyPath(companyId, "/credit-notes"), body);
}

export function updateCreditNote(companyId: string, id: string, body: { docDate?: string; note?: string; lines?: CreditLineInput[] }) {
  return apiSend<CreditNote>("PATCH", companyPath(companyId, `/credit-notes/${id}`), body);
}

export function deleteCreditNote(companyId: string, id: string) {
  return apiSend<void>("DELETE", companyPath(companyId, `/credit-notes/${id}`));
}

export function postCreditNote(companyId: string, id: string) {
  return apiSend<CreditNote>("POST", companyPath(companyId, `/credit-notes/${id}/post`));
}
