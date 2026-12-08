import { apiGet } from "./http";
import { companyPath } from "./paths";
import type { PrintDocument, PrintVoucher } from "./types";

export function getSalePrint(companyId: string, id: string) {
  return apiGet<PrintDocument>(companyPath(companyId, `/sale-invoices/${id}/print`));
}

export function getCreditNotePrint(companyId: string, id: string) {
  return apiGet<PrintDocument>(companyPath(companyId, `/credit-notes/${id}/print`));
}

export function getPurchasePrint(companyId: string, id: string) {
  return apiGet<PrintDocument>(companyPath(companyId, `/purchase-bills/${id}/print`));
}

export function getDebitNotePrint(companyId: string, id: string) {
  return apiGet<PrintDocument>(companyPath(companyId, `/debit-notes/${id}/print`));
}

export function getReceiptPrint(companyId: string, id: string) {
  return apiGet<PrintVoucher>(companyPath(companyId, `/receipts/${id}/print`));
}

export function getPaymentPrint(companyId: string, id: string) {
  return apiGet<PrintVoucher>(companyPath(companyId, `/payments/${id}/print`));
}
