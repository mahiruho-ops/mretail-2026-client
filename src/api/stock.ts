import { apiGet, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { LotStock, Page, ProductStock } from "./types";

export function listStock(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<ProductStock>>(companyPath(companyId, `/stock${qs(query)}`));
}

export function listLots(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<LotStock>>(companyPath(companyId, `/stock/lots${qs(query)}`));
}
