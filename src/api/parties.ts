import { apiGet, apiSend, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { Page, Party } from "./types";

export type PartyInput = {
  name: string;
  phone?: string;
  address?: string;
  stateCode?: string | null;
  stateName?: string | null;
  gstin?: string | null;
};

export function listCustomers(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<Party>>(companyPath(companyId, `/customers${qs(query)}`));
}

export function getCustomer(companyId: string, id: string) {
  return apiGet<Party>(companyPath(companyId, `/customers/${id}`));
}

export function createCustomer(companyId: string, body: PartyInput) {
  return apiSend<Party>("POST", companyPath(companyId, "/customers"), body);
}

export function updateCustomer(companyId: string, id: string, body: Partial<PartyInput> & { isActive?: boolean }) {
  return apiSend<Party>("PATCH", companyPath(companyId, `/customers/${id}`), body);
}

export function listSuppliers(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<Party>>(companyPath(companyId, `/suppliers${qs(query)}`));
}

export function getSupplier(companyId: string, id: string) {
  return apiGet<Party>(companyPath(companyId, `/suppliers/${id}`));
}

export function createSupplier(companyId: string, body: PartyInput) {
  return apiSend<Party>("POST", companyPath(companyId, "/suppliers"), body);
}

export function updateSupplier(companyId: string, id: string, body: Partial<PartyInput> & { isActive?: boolean }) {
  return apiSend<Party>("PATCH", companyPath(companyId, `/suppliers/${id}`), body);
}
