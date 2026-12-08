import { apiGet, type QueryParams } from "./http";
import { companyPath, qs } from "./paths";
import type { CustomerBalanceRow, CustomerLedger, Page, SupplierBalanceRow, SupplierLedger } from "./types";

export function listCustomerBalances(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<CustomerBalanceRow>>(companyPath(companyId, `/customer-balances${qs(query)}`));
}

export function getCustomerBalance(companyId: string, customerId: string, query: QueryParams = {}) {
  return apiGet<CustomerLedger>(companyPath(companyId, `/customer-balances/${customerId}${qs(query)}`));
}

export function listSupplierBalances(companyId: string, query: QueryParams = {}) {
  return apiGet<Page<SupplierBalanceRow>>(companyPath(companyId, `/supplier-balances${qs(query)}`));
}

export function getSupplierBalance(companyId: string, supplierId: string) {
  return apiGet<SupplierLedger>(companyPath(companyId, `/supplier-balances/${supplierId}`));
}
