import { apiGet, apiSend } from "./http";
import { companyPath, qs } from "./paths";
import type { DocType, DocumentSeries } from "./types";

export function listDocumentSeries(companyId: string, fy?: string) {
  return apiGet<{ fy: string; items: DocumentSeries[] }>(companyPath(companyId, `/document-series${qs({ fy })}`));
}

export function updateDocumentSeries(companyId: string, docType: DocType, body: { prefix: string; fy?: string }) {
  return apiSend<DocumentSeries>("PATCH", companyPath(companyId, `/document-series/${docType}`), body);
}
