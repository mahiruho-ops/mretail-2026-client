import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ChangeEvent } from "react";
import { deleteCompanyLogo, updateCompany, uploadCompanyLogo, type CompanyInput } from "../../api/companies";
import { listDocumentSeries, updateDocumentSeries } from "../../api/document-series";
import { errorText } from "../../api/http";
import type { DocType, DocumentSeries } from "../../api/types";
import { CompanyFields, companyFromRecord, companyPayload } from "../../components/forms/CompanyFields";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Badge, Button, Card, ErrorBanner, Field, Input, Modal, Switch } from "../../components/ui/ui";
import { useCompanyLogoUrl } from "../../lib/company-logo";
import { financialYear, todayISO } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";

const DOC_NAMES: Record<DocType, string> = {
  sale_invoice: "Sale invoice",
  service_sale_invoice: "Service invoice",
  credit_note: "Credit note",
  receipt: "Receipt",
  purchase_bill: "Purchase bill",
  debit_note: "Debit note",
  payment: "Payment",
  opening_stock: "Opening stock",
};

export function CompanySettingsPage() {
  const { companyId, company } = useShop();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => companyFromRecord(company));
  const [error, setError] = useState<string | null>(null);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [fy, setFy] = useState(financialYear(todayISO()));
  const dirty = JSON.stringify(form) !== JSON.stringify(companyFromRecord(company));

  useEffect(() => {
    setForm(companyFromRecord(company));
  }, [company]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = companyPayload(form);
      if (!payload.ok) throw new Error(payload.message);
      const body: Partial<CompanyInput> = {};
      if (form.legalName.trim() !== company.legalName) body.legalName = form.legalName.trim();
      if (form.address.trim() !== company.address) body.address = form.address.trim();
      if (form.stateCode !== company.stateCode || payload.body.stateName !== company.stateName) {
        body.stateCode = payload.body.stateCode;
        body.stateName = payload.body.stateName;
      }
      if (payload.body.gstin !== company.gstin) body.gstin = payload.body.gstin;
      if (form.phone.trim() !== company.phone) body.phone = form.phone.trim();
      if (form.retailTaxMode !== company.retailTaxMode) body.retailTaxMode = form.retailTaxMode;
      if (form.wholesaleTaxMode !== company.wholesaleTaxMode) body.wholesaleTaxMode = form.wholesaleTaxMode;
      if (Object.keys(body).length === 0) return company;
      return updateCompany(companyId, body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["companies"] });
      pushToast("success", "Shop profile saved");
      setError(null);
    },
    onError: (err) => setError(errorText(err)),
  });

  const seriesToggle = useMutation({
    mutationFn: (separateServiceSeries: boolean) => updateCompany(companyId, { separateServiceSeries }),
    onSuccess: async () => {
      setSeriesError(null);
      await queryClient.invalidateQueries({ queryKey: ["companies"] });
      pushToast("success", "Service series setting saved");
    },
    onError: (err) => setSeriesError(errorText(err)),
  });

  return (
    <>
      <PageHeader title="Company Settings" meta={dirty ? <Badge tone="draft">Unsaved</Badge> : null} actions={<Button variant="primary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>Save shop</Button>} />
      <PageBody>
        <Card className="p-5">
          <h2 className="mb-4 text-[14px] font-semibold tracking-[-0.01em]">Shop profile</h2>
          <div className="max-w-2xl space-y-4">
            <ErrorBanner message={error} />
            <CompanyFields form={form} onChange={setForm} />
            {company.role === "owner" ? (
              <div className="border-t border-border pt-4">
                <Switch checked={company.separateServiceSeries} disabled={company.billing.readOnly || seriesToggle.isPending} label="Use separate invoice series for services" onChange={(value) => seriesToggle.mutate(value)} />
                <p className="mt-1 max-w-xl text-[12px] text-ink-muted">When on, service bills use the Service invoice series and physical goods + services cannot be mixed on the same invoice.</p>
                <div className="mt-2"><ErrorBanner message={seriesError} /></div>
              </div>
            ) : null}
          </div>
        </Card>
        {company.role === "owner" ? <LogoCard companyId={companyId} hasLogo={company.hasLogo} logoUpdatedAt={company.logoUpdatedAt} /> : null}
        <SeriesCard companyId={companyId} fy={fy} setFy={setFy} separateServiceSeries={company.separateServiceSeries} />
      </PageBody>
    </>
  );
}

function LogoCard({ companyId, hasLogo, logoUpdatedAt }: { companyId: string; hasLogo: boolean; logoUpdatedAt: string | null }) {
  const billingReadOnly = useShop().company.billing.readOnly;
  const queryClient = useQueryClient();
  const logoUrl = useCompanyLogoUrl(companyId, hasLogo, logoUpdatedAt);
  const [error, setError] = useState<string | null>(null);
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["companies"] });
    await queryClient.invalidateQueries({ queryKey: ["company-logo", companyId] });
  };
  const upload = useMutation({
    mutationFn: (file: File) => uploadCompanyLogo(companyId, file),
    onSuccess: async () => {
      setError(null);
      await refresh();
      pushToast("success", "Logo saved");
    },
    onError: (err) => setError(errorText(err)),
  });
  const remove = useMutation({
    mutationFn: () => deleteCompanyLogo(companyId),
    onSuccess: async () => {
      setError(null);
      await refresh();
      pushToast("success", "Logo removed");
    },
    onError: (err) => setError(errorText(err)),
  });

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setError("Logo must be a PNG or JPEG image");
      return;
    }
    if (file.size > 512 * 1024) {
      setError("Logo must be 512 KB or smaller");
      return;
    }
    setError(null);
    upload.mutate(file);
  }

  return (
    <Card className="p-5">
      <h2 className="text-[14px] font-semibold tracking-[-0.01em]">Business logo</h2>
      <p className="mt-1 max-w-xl text-[12px] text-ink-muted">PNG or JPEG, up to 512 KB and 2048 × 2048 px. Shown on sale invoices, credit notes, receipts, and PDF reports.</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div className="flex h-16 w-40 items-center justify-center overflow-hidden rounded-lg border border-dashed border-control-border bg-surface-subtle">
          {logoUrl ? <img src={logoUrl} alt="Business logo" className="max-h-14 max-w-[160px] object-contain" /> : <span className="text-[12px] text-ink-muted">No logo</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className={`inline-flex items-center rounded-lg border px-3 py-1.5 text-[13px] font-medium ${billingReadOnly || upload.isPending ? "cursor-not-allowed border-border bg-surface-subtle text-ink-secondary" : "cursor-pointer border-control-border bg-white"}`}>
            {upload.isPending ? "Uploading…" : "Choose logo"}
            <input id="company-logo" className="sr-only" type="file" accept="image/png,image/jpeg" disabled={billingReadOnly || upload.isPending} onChange={onFile} />
          </label>
          {hasLogo ? <Button disabled={billingReadOnly || remove.isPending} onClick={() => remove.mutate()}>{remove.isPending ? "Removing…" : "Remove logo"}</Button> : null}
        </div>
      </div>
      <div className="mt-3"><ErrorBanner message={error} /></div>
    </Card>
  );
}

function SeriesCard({ companyId, fy, setFy, separateServiceSeries }: { companyId: string; fy: string; setFy: (fy: string) => void; separateServiceSeries: boolean }) {
  const query = useQuery({ queryKey: ["series", companyId, fy], queryFn: () => listDocumentSeries(companyId, fy) });
  const years = [fy, shiftFy(fy, -1), shiftFy(fy, 1)];
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <h2 className="text-[14px] font-semibold tracking-[-0.01em]">Document number series</h2>
          <p className="mt-0.5 text-[12px] text-ink-muted">Prefix is 1–3 characters. It locks after the first posted document in the year.</p>
        </div>
        <label className="text-[12px] text-ink-secondary">
          Financial year{" "}
          <select className="field-input ml-1 rounded-lg px-2 py-1 text-[12.5px]" value={fy} onChange={(event) => setFy(event.target.value)}>
            {[...new Set(years)].map((year) => (
              <option key={year}>{year}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="divide-y divide-border">
        {query.isLoading ? <div className="px-5 py-6 text-[13px] text-ink-muted">Loading series</div> : null}
        {query.data?.items.map((item) => <SeriesRow key={item.docType} companyId={companyId} fy={query.data.fy} item={item} separateServiceSeries={separateServiceSeries} />)}
        {query.isError ? <div className="px-5 py-4"><ErrorBanner message={errorText(query.error)} /></div> : null}
      </div>
    </Card>
  );
}

function SeriesRow({ companyId, fy, item, separateServiceSeries }: { companyId: string; fy: string; item: DocumentSeries; separateServiceSeries: boolean }) {
  const billingReadOnly = useShop().company.billing.readOnly;
  const queryClient = useQueryClient();
  const [prefix, setPrefix] = useState(item.prefix);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setPrefix(item.prefix), [item.prefix]);
  const preview = `${prefix.toUpperCase() || "—"}/${fy}/${String(item.nextNumber).padStart(4, "0")}`;
  const save = useMutation({
    mutationFn: () => updateDocumentSeries(companyId, item.docType, { prefix: prefix.trim().toUpperCase(), fy }),
    onSuccess: async () => {
      setConfirm(false);
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ["series", companyId] });
      pushToast("success", `${DOC_NAMES[item.docType]} prefix saved`);
    },
    onError: (err) => setError(errorText(err)),
  });
  return (
    <div className="grid gap-3 px-5 py-3 md:grid-cols-[180px_140px_1fr_auto] md:items-center">
      <div>
        <div className="text-[13px] font-medium">{DOC_NAMES[item.docType]}</div>
        {item.docType === "service_sale_invoice" && !separateServiceSeries ? <div className="text-[11.5px] text-ink-muted">Used only when separate service series is enabled</div> : null}
      </div>
      <Field hint={item.editable ? undefined : `Locked — a document of this type has already posted in FY ${fy}`}>
        <Input
          className="font-mono-code uppercase"
          maxLength={3}
          disabled={billingReadOnly || !item.editable}
          value={prefix}
          onChange={(event) => setPrefix(event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 3))}
        />
      </Field>
      <div className="font-mono-code text-[12.5px] text-ink-secondary">Next {preview}</div>
      <Button size="sm" disabled={billingReadOnly || !item.editable || prefix.trim().toUpperCase() === item.prefix || save.isPending} onClick={() => setConfirm(true)}>
        Save prefix
      </Button>
      {error ? <div className="md:col-span-4"><ErrorBanner message={error} /></div> : null}
      <Modal
        open={confirm}
        title="Change prefix"
        onClose={() => setConfirm(false)}
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="primary" disabled={save.isPending} onClick={() => save.mutate()}>Save prefix</Button>
          </>
        }
      >
        <p className="text-[13px] text-ink-secondary">Once a document posts with this prefix in FY {fy}, the prefix cannot be changed.</p>
      </Modal>
    </div>
  );
}

function shiftFy(fy: string, delta: number) {
  const start = Number(fy.slice(0, 4)) + delta;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
