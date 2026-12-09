import { apiGet, apiSend, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { Page, Product } from "./types";

export type ProductInput = {
  type: "physical" | "service";
  name: string;
  sku: string;
  unitId: string;
  hsn: string;
  gstPercent: number;
  trackBatch?: boolean;
  trackExpiry?: boolean;
  servicePrice?: number | null;
};

export function listProducts(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<Product>>(companyPath(companyId, `/products${qs(query)}`));
}

export function getProduct(companyId: string, id: string, query: QueryParams = {}) {
  return apiGet<Product>(companyPath(companyId, `/products/${id}${qs(query)}`));
}

export function createProduct(companyId: string, body: ProductInput) {
  return apiSend<Product>("POST", companyPath(companyId, "/products"), body);
}

export function updateProduct(companyId: string, id: string, body: Partial<ProductInput> & { isActive?: boolean }) {
  return apiSend<Product>("PATCH", companyPath(companyId, `/products/${id}`), body);
}
