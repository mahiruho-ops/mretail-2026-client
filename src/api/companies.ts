import { api, apiBlob, apiGet, apiSend } from "./http";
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
  separateServiceSeries?: boolean;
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

export function uploadCompanyLogo(companyId: string, file: File) {
  return api<Company>(`/companies/${companyId}/logo`, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type },
  });
}

export function deleteCompanyLogo(companyId: string) {
  return apiSend<Company>("DELETE", `/companies/${companyId}/logo`);
}

export function fetchCompanyLogoBlob(companyId: string, logoUpdatedAt: string | null) {
  const version = logoUpdatedAt ? `?v=${encodeURIComponent(logoUpdatedAt)}` : "";
  return apiBlob(`/companies/${companyId}/logo${version}`);
}
