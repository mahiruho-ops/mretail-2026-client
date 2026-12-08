import { apiGet, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { Dashboard } from "./types";

export function getDashboard(companyId: string, query: QueryParams = {}) {
  return apiGet<Dashboard>(companyPath(companyId, `/dashboard${qs(query)}`));
}
