import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getCustomerBalance } from "../../api/balances";
import { errorText } from "../../api/http";
import { listCustomers } from "../../api/parties";
import { listStaff } from "../../api/staff";
import {
  createCreditNote,
  deleteCreditNote,
  updateCreditNote,
  deleteReceipt,
  getCreditNote,
  getSaleInvoice,
  listCreditNotes,
  listReceipts,
  listSaleInvoices,
  postCreditNote,
  postReceipt,
  type CreditLineInput,
} from "../../api/sales";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { printHref } from "../../components/layout/nav";
import { Button, Card, DataTable, ErrorBanner, Field, Input, Pagination, Select } from "../../components/ui/ui";
import type { AdjustmentLine, CreditNote, SaleInvoice, TaxMode } from "../../api/types";
import { formatDateShort, formatINR, formatQty, moneyNumber, qtyNumber, todayISO } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { useDebounced } from "../../lib/use-debounced";
import { useUrlFilters } from "../../lib/use-url-filters";
import { PaymentSummaryText } from "../payment-fields";
import { RecordReceiptModal } from "../settlement";
import { DocNo, DueText, Money, SearchBox, StatusBadge, SupplyText } from "../widgets";

const PAGE_DEFAULTS = { limit: 25, offset: 0 };

export function SaleInvoicesListPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const filters = useUrlFilters();
  const search = filters.get("search");
  const debounced = useDebounced(search);
  const status = filters.get("status");
  const saleType = filters.get("saleType");
  const customerId = filters.get("customerId");
  const staffId = filters.get("staffId");
  const fromDate = filters.get("fromDate");
  const toDate = filters.get("toDate");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const customers = useQuery({ queryKey: ["customer", companyId, "filter"], queryFn: () => listCustomers(companyId, { limit: 50, offset: 0 }) });
  const staff = useQuery({ queryKey: ["staff", companyId, "filter"], queryFn: () => listStaff(companyId, { limit: 50, offset: 0 }) });
  const query = useQuery({
    queryKey: ["sales", companyId, debounced, status, saleType, customerId, staffId, fromDate, toDate, limit, offset],
    queryFn: () => listSaleInvoices(companyId, { search: debounced, status: status || undefined, saleType: saleType || undefined, customerId: customerId || undefined, staffId: staffId || undefined, fromDate: fromDate || undefined, toDate: toDate || undefined, limit, offset }),
  });
  return (
    <>
      <PageHeader title="Sale Invoices" actions={billingReadOnly ? <span className="rounded-lg border border-border bg-surface-subtle px-3.5 py-1.5 text-[12.5px] font-medium text-ink-secondary">New sale</span> : <Link to="/pos" className="rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-white">New sale</Link>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="flex flex-wrap gap-2 border-b border-border bg-surface-subtle p-3.5">
            <SearchBox value={search} onChange={(value) => filters.patch({ search: value, offset: 0 }, PAGE_DEFAULTS)} placeholder="Search invoice no or customer" />
            <Select className="w-auto" value={status} onChange={(event) => filters.patch({ status: event.target.value, offset: 0 }, PAGE_DEFAULTS)}><option value="">Status</option><option value="draft">Draft</option><option value="posted">Posted</option></Select>
            <Select className="w-auto" value={saleType} onChange={(event) => filters.patch({ saleType: event.target.value, offset: 0 }, PAGE_DEFAULTS)}><option value="">Type</option><option value="retail">Retail</option><option value="wholesale">Wholesale</option></Select>
            <Select className="w-auto" value={customerId} onChange={(event) => filters.patch({ customerId: event.target.value, offset: 0 }, PAGE_DEFAULTS)}><option value="">Customer</option>{(customers.data?.items ?? []).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</Select>
            <Select className="w-auto" value={staffId} onChange={(event) => filters.patch({ staffId: event.target.value, offset: 0 }, PAGE_DEFAULTS)}><option value="">Staff</option>{(staff.data?.items ?? []).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</Select>
            <Input className="w-auto" type="date" value={fromDate} onChange={(event) => filters.patch({ fromDate: event.target.value, offset: 0 }, PAGE_DEFAULTS)} />
            <Input className="w-auto" type="date" value={toDate} onChange={(event) => filters.patch({ toDate: event.target.value, offset: 0 }, PAGE_DEFAULTS)} />
          </div>
          <DataTable
            columns={[
              { key: "doc", header: "Invoice", render: (row) => <DocNo docNo={row.docNo} href={row.status === "draft" ? `/sales/${row.id}/edit` : `/sales/${row.id}`} /> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "customer", header: "Customer", render: (row) => row.customerName },
              { key: "staff", header: "Staff", render: (row) => row.staffName || "—" },
              { key: "type", header: "Type", render: (row) => row.saleType },
              { key: "tax", header: "Tax", render: (row) => <SupplyText supply={row.supplyType} /> },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "total", header: "Total", align: "right" as const, render: (row) => <Money value={row.grandTotal} /> },
              { key: "due", header: "Due", align: "right" as const, render: (row) => <DueText status={row.status} due={row.due} /> },
              { key: "act", header: "", align: "right" as const, render: (row) => row.status === "draft" ? (billingReadOnly ? <span className="text-[12px] text-ink-muted">Resume</span> : <Link to={`/sales/${row.id}/edit`} className="text-[12px] font-medium">Resume</Link>) : <Link to={printHref("sale-invoices", row.id)} className="text-[12px] font-medium text-brand">Print</Link> },
            ]}
            rows={query.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            empty={<div>No sale invoices</div>}
          />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PAGE_DEFAULTS)} />
        </Card>
      </PageBody>
    </>
  );
}

export function SaleInvoiceDetailPage() {
  const { id = "" } = useParams();
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const [open, setOpen] = useState(false);
  const invoice = useQuery({ queryKey: ["sale", companyId, id], queryFn: () => getSaleInvoice(companyId, id) });
  const postedInvoice = invoice.data?.status === "posted";
  const ledger = useQuery({
    queryKey: ["customer-ledger", companyId, invoice.data?.customerId, "due"],
    queryFn: () => getCustomerBalance(companyId, invoice.data!.customerId),
    enabled: Boolean(postedInvoice && invoice.data?.customerId),
  });
  const creditNotes = useQuery({
    queryKey: ["credit-notes", companyId, "invoice", id],
    queryFn: () => listCreditNotes(companyId, { saleInvoiceId: id, status: "posted", limit: 100, offset: 0 }),
    enabled: postedInvoice,
  });
  if (invoice.data?.status === "draft") return <Navigate to={`/sales/${id}/edit`} replace />;
  const creditTotal = (creditNotes.data?.items ?? []).reduce((sum, row) => sum + row.grandTotal, 0);
  const paid = invoice.data?.receipts.filter((row) => row.status === "posted").reduce((sum, row) => sum + row.amount, 0) ?? 0;
  const computedDue = invoice.data ? Math.max(0, moneyNumber(invoice.data.grandTotal - paid - creditTotal - invoice.data.creditToApply)) : 0;
  const due = ledger.data?.sales.find((row) => row.id === id)?.due ?? computedDue;
  const dueLoading = Boolean(postedInvoice) && (ledger.isLoading || creditNotes.isLoading);
  return (
    <>
      <PageHeader
        title={invoice.data?.docNo ?? "Invoice"}
        backTo="/sales"
        meta={invoice.data ? <StatusBadge status={invoice.data.status} /> : null}
        actions={
          <>
            <Link to={printHref("sale-invoices", id)} className="rounded-lg border border-control-border bg-white px-3 py-1.5 text-[12.5px] font-medium">Print</Link>
            <Button onClick={() => setOpen(true)} disabled={billingReadOnly || dueLoading || due <= 0}>Record receipt</Button>
            {billingReadOnly ? <span className="rounded-lg border border-border bg-surface-subtle px-3 py-1.5 text-[12.5px] font-medium text-ink-secondary">Credit note</span> : <Link to={`/credit-notes/new?invoiceId=${id}`} className="rounded-lg border border-control-border bg-white px-3 py-1.5 text-[12.5px] font-medium">Credit note</Link>}
          </>
        }
      />
      <PageBody>
        <Card className="grid gap-2 p-4 text-[13px] sm:grid-cols-3">
          <div>Customer <div className="font-medium">{invoice.data?.customerName}</div></div>
          <div>Staff <div className="font-medium">{invoice.data?.staffName || "—"}</div></div>
          <div>Total <div className="font-medium tabular-nums">{formatINR(invoice.data?.grandTotal ?? 0)}</div></div>
          <div>Due <div className="font-medium tabular-nums">{formatINR(due)}</div></div>
          <div>Date {formatDateShort(invoice.data?.docDate)}</div>
          <div className="capitalize">{invoice.data?.saleType} · {invoice.data?.taxMode}</div>
          {(invoice.data?.discountAmount ?? 0) > 0 ? <div>Bill discount <div className="font-medium tabular-nums">{formatINR(invoice.data?.discountAmount ?? 0)}</div></div> : null}
          <div><SupplyText supply={invoice.data?.supplyType ?? null} /></div>
        </Card>
        <Card className="overflow-hidden">
          <DataTable
            columns={[
              { key: "name", header: "Product", render: (row) => row.productName },
              { key: "hsn", header: "HSN", render: (row) => row.hsn },
              { key: "qty", header: "Qty", align: "right" as const, render: (row) => `${formatQty(row.qty)} ${row.unitName}` },
              { key: "rate", header: "Rate", align: "right" as const, render: (row) => formatINR(row.rate) },
              { key: "mrp", header: "MRP", align: "right" as const, render: (row) => <span className="tabular-nums">{row.mrp == null ? "—" : formatINR(row.mrp)}</span> },
              { key: "share", header: "Bill disc. share", align: "right" as const, render: (row) => formatINR(row.billDiscountShare) },
              { key: "tax", header: "GST", align: "right" as const, render: (row) => `${row.gstPercent}%` },
              { key: "total", header: "Line", align: "right" as const, render: (row) => formatINR(row.lineTotal) },
            ]}
            rows={invoice.data?.lines ?? []}
            rowKey={(row) => row.id}
            loading={invoice.isLoading}
            empty={<div>No lines</div>}
          />
        </Card>
        {invoice.data && invoice.data.receipts.some((row) => row.status === "posted") ? (
          <Card className="overflow-hidden">
            <div className="border-b px-4 py-3 text-[13px] font-medium">Receipts</div>
            <DataTable
              columns={[
                { key: "doc", header: "Receipt", render: (row) => row.docNo || "Draft" },
                { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
                { key: "mode", header: "Mode", render: (row) => <PaymentSummaryText row={row} /> },
                { key: "amount", header: "Amount", align: "right" as const, render: (row) => <Money value={row.amount} /> },
              ]}
              rows={invoice.data.receipts.filter((row) => row.status === "posted")}
              rowKey={(row) => row.id}
              empty={<div>No receipts</div>}
            />
          </Card>
        ) : null}
      </PageBody>
      <RecordReceiptModal open={open} invoiceId={id} due={due} label={invoice.data?.docNo ?? ""} onClose={() => setOpen(false)} />
    </>
  );
}

export function ReceiptsPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const queryClient = useQueryClient();
  const filters = useUrlFilters();
  const status = filters.get("status");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const [open, setOpen] = useState(false);
  const [invoiceId, setInvoiceId] = useState("");
  const query = useQuery({ queryKey: ["receipts", companyId, status, limit, offset], queryFn: () => listReceipts(companyId, { status: status || undefined, limit, offset }) });
  const invoices = useQuery({ queryKey: ["sales", companyId, "posted-due"], queryFn: () => listSaleInvoices(companyId, { status: "posted", limit: 100, offset: 0 }), enabled: open });
  const payable = (invoices.data?.items ?? []).filter((row) => (row.due ?? 0) > 0);
  const chosen = payable.find((row) => row.id === invoiceId);
  return (
    <>
      <PageHeader title="Receipts" actions={<Button variant="primary" disabled={billingReadOnly} onClick={() => setOpen(true)}>Record receipt</Button>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="border-b bg-surface-subtle p-3.5"><Select className="w-auto" value={status} onChange={(event) => filters.patch({ status: event.target.value, offset: 0 }, PAGE_DEFAULTS)}><option value="">All</option><option value="draft">Draft</option><option value="posted">Posted</option></Select></div>
          <DataTable
            columns={[
              { key: "doc", header: "Receipt", render: (row) => <span className="font-mono-code text-[12px]">{row.docNo ?? "Draft"}</span> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "invoice", header: "Invoice", render: (row) => <DocNo docNo={row.saleInvoiceDocNo} href={`/sales/${row.saleInvoiceId}`} /> },
              { key: "customer", header: "Customer", render: (row) => row.customerName },
              { key: "mode", header: "Mode", render: (row) => <PaymentSummaryText row={row} /> },
              { key: "amount", header: "Amount", align: "right" as const, render: (row) => <Money value={row.amount} /> },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "act", header: "", align: "right" as const, render: (row) => row.status === "posted" ? <Link to={printHref("receipts", row.id)} className="text-[12px] text-brand">Print</Link> : <DraftActions id={row.id} kind="receipt" onDone={() => queryClient.invalidateQueries({ queryKey: ["receipts", companyId] })} /> },
            ]}
            rows={query.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            empty={<div>No receipts</div>}
          />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PAGE_DEFAULTS)} />
        </Card>
      </PageBody>
      <RecordReceiptModal
        open={open}
        invoiceId={chosen?.id ?? ""}
        due={chosen?.due ?? 0}
        label={chosen?.docNo ?? ""}
        resetKey={chosen?.id ?? "none"}
        onClose={() => { setOpen(false); setInvoiceId(""); }}
        leading={
          <Field label="Posted invoice with a balance" hint={invoices.data && invoices.data.total > invoices.data.items.length ? "Showing the latest 100 posted invoices" : undefined}>
            <Select value={invoiceId} onChange={(event) => setInvoiceId(event.target.value)}>
              <option value="">Choose invoice</option>
              {payable.map((row) => <option key={row.id} value={row.id}>{row.docNo} · {row.customerName} · {formatINR(row.due ?? 0)}</option>)}
            </Select>
          </Field>
        }
      />
    </>
  );
}

function DraftActions({ id, onDone }: { id: string; kind: "receipt"; onDone: () => void }) {
  const { companyId } = useShop();
  const post = useMutation({ mutationFn: () => postReceipt(companyId, id), onSuccess: onDone, onError: (error) => pushToast("error", errorText(error)) });
  const remove = useMutation({ mutationFn: () => deleteReceipt(companyId, id), onSuccess: onDone, onError: (error) => pushToast("error", errorText(error)) });
  const billingReadOnly = useShop().company.billing.readOnly;
  return <div className="flex justify-end gap-1"><Button size="sm" disabled={billingReadOnly} onClick={() => post.mutate()}>Post</Button><Button size="sm" variant="danger" disabled={billingReadOnly} onClick={() => remove.mutate()}>Delete</Button></div>;
}

type NoteLine = { saleLineId: string; name: string; maxQty: number; lineValue: number; mode: "return" | "cut"; qty: string; amount: string };

export function CreditNotesPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const filters = useUrlFilters();
  const status = filters.get("status");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const query = useQuery({ queryKey: ["credit-notes", companyId, status, limit, offset], queryFn: () => listCreditNotes(companyId, { status: status || undefined, limit, offset }) });
  return (
    <>
      <PageHeader title="Credit Notes" actions={billingReadOnly ? <span className="rounded-lg border border-border bg-surface-subtle px-3.5 py-1.5 text-[12.5px] font-medium text-ink-secondary">New credit note</span> : <Link to="/credit-notes/new" className="rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-white">New credit note</Link>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="border-b bg-surface-subtle p-3.5"><Select className="w-auto" value={status} onChange={(event) => filters.patch({ status: event.target.value, offset: 0 }, PAGE_DEFAULTS)}><option value="">All</option><option value="draft">Draft</option><option value="posted">Posted</option></Select></div>
          <DataTable
            columns={[
              { key: "doc", header: "Note", render: (row) => <DocNo docNo={row.docNo} href={`/credit-notes/${row.id}`} /> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "invoice", header: "Invoice", render: (row) => row.saleInvoiceDocNo ?? "—" },
              { key: "customer", header: "Customer", render: (row) => row.customerName },
              { key: "total", header: "Total", align: "right" as const, render: (row) => <Money value={row.grandTotal} /> },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "act", header: "", align: "right" as const, render: (row) => row.status === "posted" ? <Link to={printHref("credit-notes", row.id)} className="text-[12px] text-brand">Print</Link> : billingReadOnly ? <span className="text-[12px] text-ink-muted">Resume</span> : <Link className="text-[12px] font-medium" to={`/credit-notes/${row.id}`}>Resume</Link> },
            ]}
            rows={query.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            empty={<div>No credit notes</div>}
          />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PAGE_DEFAULTS)} />
        </Card>
      </PageBody>
    </>
  );
}

export function CreditNoteEditPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { companyId } = useShop();
  const note = useQuery({ queryKey: ["credit-note", companyId, id], queryFn: () => getCreditNote(companyId, id!), enabled: Boolean(id) });
  const [pickedInvoiceId, setPickedInvoiceId] = useState(params.get("invoiceId") ?? "");
  const invoiceId = note.data?.saleInvoiceId ?? pickedInvoiceId;
  const invoice = useQuery({ queryKey: ["sale", companyId, invoiceId], queryFn: () => getSaleInvoice(companyId, invoiceId), enabled: Boolean(invoiceId) });
  const invoices = useQuery({ queryKey: ["sales", companyId, "posted-notes"], queryFn: () => listSaleInvoices(companyId, { status: "posted", limit: 100, offset: 0 }), enabled: !id });
  if (id && note.isLoading) return <CreditWait label="Loading the credit note" />;
  if (id && note.isError) return <CreditWait message={errorText(note.error)} />;
  if (note.data?.status === "posted") return <CreditNotePosted note={note.data} />;
  if (invoiceId && invoice.isLoading) return <CreditWait label="Loading the sale invoice" />;
  if (invoiceId && invoice.isError) return <CreditWait message={errorText(invoice.error)} />;
  if (!invoice.data) {
    return (
      <>
        <PageHeader title="New credit note" backTo="/credit-notes" />
        <PageBody>
          <InvoicePicker invoices={invoices.data?.items ?? []} capped={Boolean(invoices.data && invoices.data.total > invoices.data.items.length)} value={pickedInvoiceId} onChange={setPickedInvoiceId} />
        </PageBody>
      </>
    );
  }
  return (
    <CreditNoteForm
      key={`${note.data?.id ?? "new"}:${invoice.data.id}:${note.data?.status ?? "draft"}`}
      note={note.data ?? null}
      invoice={invoice.data}
      invoices={id ? [] : invoices.data?.items ?? []}
      capped={Boolean(invoices.data && invoices.data.total > invoices.data.items.length)}
      invoiceId={invoiceId}
      onInvoiceChange={setPickedInvoiceId}
    />
  );
}

function CreditWait({ label, message }: { label?: string; message?: string }) {
  return (
    <>
      <PageHeader title="Credit note" backTo="/credit-notes" />
      <PageBody>{message ? <ErrorBanner message={message} /> : <p className="text-[13px] text-ink-secondary">{label}</p>}</PageBody>
    </>
  );
}

function InvoicePicker({ invoices, capped, value, onChange }: { invoices: { id: string; docNo: string | null; customerName: string }[]; capped: boolean; value: string; onChange: (id: string) => void }) {
  return (
    <Field label="Posted sale invoice" hint={capped ? "Showing the latest 100 posted invoices" : undefined}>
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose invoice</option>
        {invoices.map((row) => <option key={row.id} value={row.id}>{row.docNo} · {row.customerName}</option>)}
      </Select>
    </Field>
  );
}

function CreditNotePosted({ note }: { note: CreditNote }) {
  return (
    <>
      <PageHeader title={note.docNo || "Credit note"} backTo="/credit-notes" meta={<StatusBadge status={note.status} />} actions={<Link to={printHref("credit-notes", note.id)} className="rounded-lg border border-control-border bg-white px-3 py-1.5 text-[12.5px] font-medium">Print</Link>} />
      <PageBody>
        <p className="text-[13px]">Against {note.saleInvoiceDocNo} · {note.customerName}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><Input type="date" disabled value={note.docDate} /></Field>
          <Field label="Note"><Input disabled value={note.note} /></Field>
        </div>
        <Card className="overflow-hidden">
          <DataTable
            columns={[
              { key: "product", header: "Product", render: (row) => row.productName },
              { key: "kind", header: "Kind", render: (row) => row.qty > 0 ? "Goods return" : "Price / tax cut" },
              { key: "qty", header: "Qty", align: "right" as const, render: (row) => formatQty(row.qty) },
              { key: "taxable", header: "Taxable", align: "right" as const, render: (row) => <Money value={row.taxableValue} /> },
              { key: "gst", header: "GST", align: "right" as const, render: (row) => `${row.gstPercent}%` },
              { key: "total", header: "Line total", align: "right" as const, render: (row) => <Money value={row.lineTotal} /> },
            ]}
            rows={note.lines}
            rowKey={(row) => row.id}
            empty={<div>No lines</div>}
          />
        </Card>
        <div className="text-right text-[16px] font-semibold">Total {formatINR(note.grandTotal)}</div>
      </PageBody>
    </>
  );
}

function CreditNoteForm({
  note,
  invoice,
  invoices,
  capped,
  invoiceId,
  onInvoiceChange,
}: {
  note: CreditNote | null;
  invoice: SaleInvoice;
  invoices: { id: string; docNo: string | null; customerName: string }[];
  capped: boolean;
  invoiceId: string;
  onInvoiceChange: (id: string) => void;
}) {
  const isNew = !note;
  const navigate = useNavigate();
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const queryClient = useQueryClient();
  const [docDate, setDocDate] = useState(note?.docDate ?? todayISO());
  const [text, setText] = useState(note?.note ?? "");
  const [lines, setLines] = useState<NoteLine[]>(() => creditLines(invoice, note));
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const payload = creditPayload(lines);
      if (!payload.length) throw new Error("Add a goods return or a price cut");
      return isNew
        ? createCreditNote(companyId, { saleInvoiceId: invoice.id, docDate, note: text.trim() || undefined, lines: payload })
        : updateCreditNote(companyId, note.id, { docDate, note: text.trim(), lines: payload });
    },
    onSuccess: async (saved) => {
      pushToast("success", "Draft saved");
      await queryClient.invalidateQueries({ queryKey: ["credit-notes", companyId] });
      if (isNew) navigate(`/credit-notes/${saved.id}`, { replace: true });
      else await queryClient.invalidateQueries({ queryKey: ["credit-note", companyId, note.id] });
    },
    onError: (err) => setError(errorText(err)),
  });
  const post = useMutation({
    mutationFn: () => {
      if (!note) throw new Error("Save the draft first");
      return postCreditNote(companyId, note.id);
    },
    onSuccess: async () => {
      pushToast("success", "Credit note posted");
      if (note) await queryClient.invalidateQueries({ queryKey: ["credit-note", companyId, note.id] });
    },
    onError: (err) => setError(errorText(err)),
  });
  const remove = useMutation({
    mutationFn: () => {
      if (!note) throw new Error("Save the draft first");
      return deleteCreditNote(companyId, note.id);
    },
    onSuccess: () => navigate("/credit-notes"),
    onError: (err) => setError(errorText(err)),
  });
  return (
    <>
      <PageHeader
        title={isNew ? "New credit note" : note.docNo || "Credit note"}
        backTo="/credit-notes"
        meta={note ? <StatusBadge status={note.status} /> : null}
        actions={
          <>
            {!isNew ? <Button variant="danger" disabled={billingReadOnly} onClick={() => remove.mutate()}>Delete</Button> : null}
            <Button disabled={billingReadOnly || save.isPending} onClick={() => save.mutate()}>Save draft</Button>
            {!isNew ? <Button variant="primary" disabled={billingReadOnly || post.isPending} onClick={() => post.mutate()}>Post</Button> : null}
          </>
        }
      />
      <PageBody>
        <ErrorBanner message={error} />
        {isNew ? <InvoicePicker invoices={invoices} capped={capped} value={invoiceId} onChange={onInvoiceChange} /> : <p className="text-[13px]">Against {note.saleInvoiceDocNo} · {note.customerName}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><Input type="date" disabled={billingReadOnly} value={docDate} onChange={(event) => setDocDate(event.target.value)} /></Field>
          <Field label="Note"><Input disabled={billingReadOnly} value={text} onChange={(event) => setText(event.target.value)} /></Field>
        </div>
        <Card className="divide-y divide-border">
          {lines.map((line) => (
            <div key={line.saleLineId} className="grid gap-2 p-3 md:grid-cols-[1fr_160px_140px]">
              <div>
                <div className="font-medium">{line.name}</div>
                <div className="text-[12px] text-ink-muted">Sold qty {formatQty(line.maxQty)} · line value {formatINR(line.lineValue)}</div>
              </div>
              <Select disabled={billingReadOnly} value={line.mode} onChange={(event) => setLines((rows) => rows.map((row) => row.saleLineId === line.saleLineId ? { ...row, mode: event.target.value as NoteLine["mode"] } : row))}>
                <option value="return">Goods return</option>
                <option value="cut">Price / tax cut</option>
              </Select>
              {line.mode === "return"
                ? <Input disabled={billingReadOnly} value={line.qty} onChange={(event) => setLines((rows) => rows.map((row) => row.saleLineId === line.saleLineId ? { ...row, qty: event.target.value } : row))} placeholder="Qty" />
                : <Input disabled={billingReadOnly} value={line.amount} onChange={(event) => setLines((rows) => rows.map((row) => row.saleLineId === line.saleLineId ? { ...row, amount: event.target.value } : row))} placeholder="Amount" />}
            </div>
          ))}
        </Card>
        <p className="text-[12px] text-ink-muted">A goods return restores lot stock. A price or tax cut uses quantity 0 and does not move stock. Qty cannot pass the sold quantity, and the cut cannot pass the line value.</p>
      </PageBody>
    </>
  );
}

function creditLines(invoice: SaleInvoice, note: CreditNote | null): NoteLine[] {
  const saved = new Map((note?.lines ?? []).map((line) => [line.saleLineId ?? "", line]));
  return invoice.lines.map((line) => {
    const match = saved.get(line.id);
    const lineValue = invoice.taxMode === "inclusive" ? line.lineTotal : line.taxableValue;
    if (!match) return { saleLineId: line.id, name: line.productName, maxQty: line.qty, lineValue, mode: "return", qty: "0", amount: "" };
    if (match.qty > 0) return { saleLineId: line.id, name: line.productName, maxQty: line.qty, lineValue, mode: "return", qty: String(match.qty), amount: "" };
    return { saleLineId: line.id, name: line.productName, maxQty: line.qty, lineValue, mode: "cut", qty: "0", amount: String(cutAmount(match, invoice.taxMode)) };
  });
}

function cutAmount(line: AdjustmentLine, taxMode: TaxMode) {
  return taxMode === "inclusive" ? line.lineTotal : line.taxableValue;
}

function creditPayload(lines: NoteLine[]): CreditLineInput[] {
  return lines.flatMap((line) => {
    if (line.mode === "return" && Number(line.qty) > 0) {
      const qty = qtyNumber(Number(line.qty));
      if (qty - line.maxQty > 0.0001) throw new Error(`${line.name} return qty cannot exceed ${formatQty(line.maxQty)}`);
      return [{ saleLineId: line.saleLineId, qty }];
    }
    if (line.mode === "cut" && Number(line.amount) > 0) {
      const amount = moneyNumber(Number(line.amount));
      if (amount - line.lineValue > 0.001) throw new Error(`${line.name} price cut cannot exceed ${formatINR(line.lineValue)}`);
      return [{ saleLineId: line.saleLineId, qty: 0, amount }];
    }
    return [];
  });
}
