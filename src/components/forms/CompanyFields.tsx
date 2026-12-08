import { useState } from "react";
import type { CompanyInput } from "../../api/companies";
import { GST_STATES, validateGstin, type TaxMode } from "../../lib/gst";
import { ErrorBanner, Field, Input, SegmentedControl, Select, TextArea } from "../ui/ui";

export type CompanyFormState = {
  legalName: string;
  address: string;
  stateCode: string;
  gstin: string;
  phone: string;
  retailTaxMode: TaxMode;
  wholesaleTaxMode: TaxMode;
};

export const emptyCompanyForm = (): CompanyFormState => ({
  legalName: "",
  address: "",
  stateCode: "27",
  gstin: "",
  phone: "",
  retailTaxMode: "inclusive",
  wholesaleTaxMode: "exclusive",
});

export function companyFromRecord(company: {
  legalName: string;
  address: string;
  stateCode: string;
  gstin: string;
  phone: string;
  retailTaxMode: TaxMode;
  wholesaleTaxMode: TaxMode;
}): CompanyFormState {
  return {
    legalName: company.legalName,
    address: company.address,
    stateCode: company.stateCode,
    gstin: company.gstin,
    phone: company.phone,
    retailTaxMode: company.retailTaxMode,
    wholesaleTaxMode: company.wholesaleTaxMode,
  };
}

export function companyPayload(form: CompanyFormState): { ok: true; body: CompanyInput } | { ok: false; message: string } {
  const legalName = form.legalName.trim();
  if (!legalName) return { ok: false, message: "Legal name is required" };
  const state = GST_STATES.find((item) => item.code === form.stateCode);
  if (!state) return { ok: false, message: "Select a GST state" };
  const gstin = validateGstin(form.gstin, state.code);
  if (!gstin.ok) return { ok: false, message: gstin.message };
  const body: CompanyInput = {
    legalName,
    stateCode: state.code,
    stateName: state.name,
    gstin: gstin.gstin,
    retailTaxMode: form.retailTaxMode,
    wholesaleTaxMode: form.wholesaleTaxMode,
  };
  if (form.address.trim()) body.address = form.address.trim();
  if (form.phone.trim()) body.phone = form.phone.trim();
  return { ok: true, body };
}

export function CompanyFields({ form, onChange }: { form: CompanyFormState; onChange: (next: CompanyFormState) => void }) {
  const gstin = form.gstin.trim() ? validateGstin(form.gstin, form.stateCode) : null;
  return (
    <div className="space-y-3">
      <Field label="Legal name">
        <Input value={form.legalName} onChange={(event) => onChange({ ...form, legalName: event.target.value })} />
      </Field>
      <Field label="GSTIN" error={gstin && !gstin.ok ? gstin.message : null} hint="15 characters. The first two digits must match the state.">
        <Input className="font-mono-code uppercase" value={form.gstin} maxLength={15} onChange={(event) => onChange({ ...form, gstin: event.target.value.toUpperCase() })} />
      </Field>
      <Field label="State">
        <Select value={form.stateCode} onChange={(event) => onChange({ ...form, stateCode: event.target.value })}>
          {GST_STATES.map((state) => (
            <option key={state.code} value={state.code}>
              {state.code} — {state.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Address">
        <TextArea value={form.address} onChange={(event) => onChange({ ...form, address: event.target.value })} />
      </Field>
      <Field label="Phone">
        <Input value={form.phone} onChange={(event) => onChange({ ...form, phone: event.target.value })} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Retail tax mode">
          <SegmentedControl
            value={form.retailTaxMode}
            onChange={(retailTaxMode) => onChange({ ...form, retailTaxMode })}
            options={[
              { value: "inclusive", label: "Inclusive" },
              { value: "exclusive", label: "Exclusive" },
            ]}
          />
        </Field>
        <Field label="Wholesale tax mode">
          <SegmentedControl
            value={form.wholesaleTaxMode}
            onChange={(wholesaleTaxMode) => onChange({ ...form, wholesaleTaxMode })}
            options={[
              { value: "inclusive", label: "Inclusive" },
              { value: "exclusive", label: "Exclusive" },
            ]}
          />
        </Field>
      </div>
    </div>
  );
}

export function useCompanyForm(initial: CompanyFormState) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  return { form, setForm, error, setError, banner: <ErrorBanner message={error} /> };
}
