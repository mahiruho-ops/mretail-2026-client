import { apiGet, apiSend } from "./http";
import type { Company, TaxMode } from "./types";

export type CompanyInput = {
  legalName: string;
  address?: string;
  stateCode: string;
  stateName: string;
  gstin: string;
  phone?: string;
  retailTaxMode?: TaxMode;
  wholesaleTaxMode?: TaxMode;
};

export function listCompanies() {
  return apiGet<Company[]>("/companies");
}

export function getCompany(companyId: string) {
  return apiGet<Company>(`/companies/${companyId}`);
}

export function createCompany(body: CompanyInput) {
  return apiSend<Company>("POST", "/companies", body);
}

export function updateCompany(companyId: string, body: Partial<CompanyInput>) {
  return apiSend<Company>("PATCH", `/companies/${companyId}`, body);
}
