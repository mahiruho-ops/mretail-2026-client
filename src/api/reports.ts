import { apiDownload, apiGet, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type {
  ExpiryReportRow,
  ExpiryReportSummary,
  PurchaseReportRow,
  PurchaseReportSummary,
  ReportName,
  ReportResponse,
  SalesReportRow,
  SalesReportSummary,
  StockReportRow,
  StockReportSummary,
} from "./types";

export function getSalesReport(companyId: string, query: QueryParams = {}) {
  return apiGet<ReportResponse<SalesReportSummary, SalesReportRow>>(companyPath(companyId, `/reports/sales${qs(query)}`));
}

export function getPurchaseReport(companyId: string, query: QueryParams = {}) {
  return apiGet<ReportResponse<PurchaseReportSummary, PurchaseReportRow>>(companyPath(companyId, `/reports/purchases${qs(query)}`));
}

export function getStockReport(companyId: string, query: QueryParams = {}) {
  return apiGet<ReportResponse<StockReportSummary, StockReportRow>>(companyPath(companyId, `/reports/stock${qs(query)}`));
}

export function getExpiryReport(companyId: string, query: QueryParams = {}) {
  return apiGet<ReportResponse<ExpiryReportSummary, ExpiryReportRow>>(companyPath(companyId, `/reports/expiry${qs(query)}`));
}

export function downloadReport(companyId: string, report: ReportName, format: "xlsx" | "pdf", params: QueryParams) {
  const rest = { ...params };
  delete rest.limit;
  delete rest.offset;
  return apiDownload(companyPath(companyId, `/reports/${report}/export${qs({ ...rest, format })}`), `${report}.${format}`);
}
