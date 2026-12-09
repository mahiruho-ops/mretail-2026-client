import { apiGet, apiSend, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { OpeningStock, OpeningStockRow, Page } from "./types";

export type OpeningLineInput = {
  productId: string;
  unitId: string;
  qty: number;
  unitCost: number;
  mrp?: number | null;
  hsn?: string;
  gstPercent?: number;
  batchNo?: string;
  expiryDate?: string;
};

export type OpeningInput = {
  docDate: string;
  note?: string;
  lines?: OpeningLineInput[];
};

export function listOpeningStocks(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<OpeningStockRow>>(companyPath(companyId, `/opening-stocks${qs(query)}`));
}

export function getOpeningStock(companyId: string, id: string) {
  return apiGet<OpeningStock>(companyPath(companyId, `/opening-stocks/${id}`));
}

export function createOpeningStock(companyId: string, body: OpeningInput) {
  return apiSend<OpeningStock>("POST", companyPath(companyId, "/opening-stocks"), body);
}

export function updateOpeningStock(companyId: string, id: string, body: Partial<OpeningInput>) {
  return apiSend<OpeningStock>("PATCH", companyPath(companyId, `/opening-stocks/${id}`), body);
}

export function deleteOpeningStock(companyId: string, id: string) {
  return apiSend<void>("DELETE", companyPath(companyId, `/opening-stocks/${id}`));
}

export function postOpeningStock(companyId: string, id: string) {
  return apiSend<OpeningStock>("POST", companyPath(companyId, `/opening-stocks/${id}/post`));
}
