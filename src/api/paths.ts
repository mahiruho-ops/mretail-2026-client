import type { QueryParams } from "./http";

export function qs(params: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function companyPath(companyId: string, path: string): string {
  return `/companies/${companyId}${path}`;
}
