import { apiGet, apiSend, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { Unit } from "./types";

export function listUnits(companyId: string, query: QueryParams = {}) {
  return apiGet<Unit[]>(companyPath(companyId, `/units${qs(query)}`));
}

export function createUnit(companyId: string, body: { name: string; code: string; baseUnitId: string; factor: number }) {
  return apiSend<Unit>("POST", companyPath(companyId, "/units"), body);
}

export function updateUnit(companyId: string, id: string, body: { name?: string; code?: string; isActive?: boolean }) {
  return apiSend<Unit>("PATCH", companyPath(companyId, `/units/${id}`), body);
}
