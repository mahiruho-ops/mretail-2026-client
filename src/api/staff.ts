import { apiGet, apiSend, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { Page, Staff } from "./types";

export function listStaff(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<Staff>>(companyPath(companyId, `/staff${qs(query)}`));
}

export function getStaff(companyId: string, id: string) {
  return apiGet<Staff>(companyPath(companyId, `/staff/${id}`));
}

export function createStaff(companyId: string, body: { name: string; phone?: string; isActive?: boolean }) {
  return apiSend<Staff>("POST", companyPath(companyId, "/staff"), body);
}

export function updateStaff(companyId: string, id: string, body: { name?: string; phone?: string; isActive?: boolean }) {
  return apiSend<Staff>("PATCH", companyPath(companyId, `/staff/${id}`), body);
}
