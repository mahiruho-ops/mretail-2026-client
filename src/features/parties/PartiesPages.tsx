import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getCustomerBalance, getSupplierBalance, listCustomerBalances, listSupplierBalances } from "../../api/balances";
import { errorText } from "../../api/http";
import { createCustomer, createSupplier, getCustomer, getSupplier, listCustomers, listSuppliers, updateCustomer, updateSupplier, type PartyInput } from "../../api/parties";
import type { Party } from "../../api/types";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Badge, Button, Card, DataTable, ErrorBanner, Field, Input, Pagination, Select, SlideOverDrawer, Switch, TextArea, type Column } from "../../components/ui/ui";
import { GST_STATES, validateGstin } from "../../lib/gst";
import { formatDateShort, formatINR, todayISO } from "../../lib/format";
import { formatPaymentSummary } from "../../lib/payment-details";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { useDebounced } from "../../lib/use-debounced";
import { useUrlFilters } from "../../lib/use-url-filters";
import { RecordPaymentModal, RecordReceiptModal } from "../settlement";
import { DocNo, Money, SearchBox, StatusBadge } from "../widgets";

export function CustomersPage() {
  return <PartyList kind="customer" />;
}

export function SuppliersPage() {
  return <PartyList kind="supplier" />;
}

async function balancesForIds(kind: "customer" | "supplier", companyId: string, search: string, ids: string[]) {
  const wanted = new Set(ids);
  const found = new Map<string, number>();
  const limit = 100;
  let offset = 0;
  for (let page = 0; page < 30 && found.size < wanted.size; page += 1) {
    const query = { ...(search ? { search } : {}), limit, offset };
    if (kind === "customer") {
      const result = await listCustomerBalances(companyId, query);
      for (const row of result.items) if (wanted.has(row.customerId)) found.set(row.customerId, row.balance);
      offset += result.items.length;
      if (result.items.length < limit || offset >= result.total) break;
    } else {
      const result = await listSupplierBalances(companyId, query);
      for (const row of result.items) if (wanted.has(row.supplierId)) found.set(row.supplierId, row.balance);
      offset += result.items.length;
      if (result.items.length < limit || offset >= result.total) break;
    }
  }
  const missing = ids.filter((id) => !found.has(id));
  await Promise.all(missing.map(async (id) => {
    const detail = kind === "customer" ? await getCustomerBalance(companyId, id, { asOfDate: todayISO() }) : await getSupplierBalance(companyId, id);
    found.set(id, detail.balance);
  }));
  return Object.fromEntries(found);
}

const PARTY_DEFAULTS = { active: "true", limit: 25, offset: 0 };

function PartyList({ kind }: { kind: "customer" | "supplier" }) {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const queryClient = useQueryClient();
  const filters = useUrlFilters();
  const search = filters.get("search");
  const debounced = useDebounced(search);
  const active = filters.get("active", "true");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const [drawer, setDrawer] = useState<"create" | Party | null>(null);
  const list = kind === "customer" ? listCustomers : listSuppliers;
  const query = useQuery({
    queryKey: [kind, companyId, debounced, active, limit, offset],
    queryFn: () => list(companyId, { search: debounced, isActive: active === "all" ? undefined : active, limit, offset }),
  });
  const visibleIds = (query.data?.items ?? []).map((row) => row.id);
  const balances = useQuery({
    queryKey: [kind, "balances", companyId, debounced, visibleIds],
    queryFn: () => balancesForIds(kind, companyId, debounced, visibleIds),
    enabled: visibleIds.length > 0,
  });
  const balanceOf = balances.data ?? {};

  const columns: Column<Party>[] = [
    {
      key: "name",
      header: "Name",
      render: (row) => (
        <div>
          <Link to={`/${kind === "customer" ? "customers" : "suppliers"}/${row.id}`} className="font-medium hover:underline">{row.name}</Link>
          {row.isCash ? <div className="mt-0.5"><Badge tone="neutral">Built-in Walk-in</Badge></div> : null}
          <div className="font-mono-code text-[11.5px] text-ink-muted">{row.phone || row.gstin || "—"}</div>
        </div>
      ),
    },
    { key: "state", header: "State", render: (row) => row.stateName || "—" },
    { key: "balance", header: "Balance", align: "right", render: (row) => (row.id in balanceOf ? <Money value={balanceOf[row.id] ?? 0} /> : "—") },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.isActive ? "active" : "inactive"} /> },
    { key: "actions", header: "", align: "right", render: (row) => <Button size="sm" disabled={billingReadOnly} onClick={() => setDrawer(row)}>Edit</Button> },
  ];

  return (
    <>
      <PageHeader title={kind === "customer" ? "Customers & Balances" : "Suppliers & Balances"} actions={<Button variant="primary" disabled={billingReadOnly} onClick={() => setDrawer("create")}>Add {kind}</Button>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="flex flex-wrap gap-2.5 border-b border-[#ECEBE5] bg-[#FAF9F6]/70 p-3.5">
            <SearchBox value={search} onChange={(value) => filters.patch({ search: value, offset: 0 }, PARTY_DEFAULTS)} placeholder="Search name, phone, or GSTIN" />
            <Select className="w-auto" value={active} onChange={(event) => filters.patch({ active: event.target.value, offset: 0 }, PARTY_DEFAULTS)}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
              <option value="all">All</option>
            </Select>
          </div>
          {balances.isError ? <ErrorBanner message={errorText(balances.error)} /> : null}
          <DataTable columns={columns} rows={query.data?.items ?? []} rowKey={(row) => row.id} loading={query.isLoading} empty={<div>No {kind}s yet</div>} />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PARTY_DEFAULTS)} />
        </Card>
      </PageBody>
      <PartyDrawer
        key={drawer === null ? "closed" : drawer === "create" ? "create" : drawer.id}
        kind={kind}
        open={drawer !== null}
        party={drawer && drawer !== "create" ? drawer : null}
        onClose={() => setDrawer(null)}
        onSaved={async () => {
          await queryClient.invalidateQueries({ queryKey: [kind, companyId] });
          setDrawer(null);
        }}
      />
    </>
  );
}

function PartyDrawer({ kind, open, party, onClose, onSaved }: { kind: "customer" | "supplier"; open: boolean; party: Party | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const cash = party?.isCash === true;
  const [name, setName] = useState(party?.name ?? "");
  const [phone, setPhone] = useState(party?.phone ?? "");
  const [address, setAddress] = useState(party?.address ?? "");
  const [stateCode, setStateCode] = useState(party?.stateCode ?? "");
  const [gstin, setGstin] = useState(party?.gstin ?? "");
  const [active, setActive] = useState(party?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const gstinCheck = !cash && gstin.trim() ? validateGstin(gstin, stateCode || null) : null;
  const save = useMutation({
    mutationFn: () => {
      if (!name.trim()) throw new Error("Name is required");
      if (cash && party) {
        const body: Partial<PartyInput> = {};
        if (name.trim() !== party.name) body.name = name.trim();
        if (phone.trim() !== party.phone) body.phone = phone.trim();
        if (address.trim() !== party.address) body.address = address.trim();
        if (Object.keys(body).length === 0) throw new Error("No fields to update");
        return updateCustomer(companyId, party.id, body);
      }
      if (gstin.trim()) {
        const checked = validateGstin(gstin, stateCode);
        if (!checked.ok) throw new Error(checked.message);
      }
      const body: PartyInput = { name: name.trim() };
      if (phone.trim()) body.phone = phone.trim();
      if (address.trim()) body.address = address.trim();
      if (stateCode) {
        body.stateCode = stateCode;
        body.stateName = GST_STATES.find((state) => state.code === stateCode)?.name ?? "";
      }
      if (gstin.trim()) body.gstin = gstin.trim().toUpperCase();
      if (!party) return (kind === "customer" ? createCustomer : createSupplier)(companyId, body);
      const patch: Partial<PartyInput> & { isActive?: boolean } = {};
      if (name.trim() !== party.name) patch.name = name.trim();
      if (phone.trim() !== party.phone) patch.phone = phone.trim();
      if (address.trim() !== party.address) patch.address = address.trim();
      if ((stateCode || null) !== party.stateCode) {
        patch.stateCode = stateCode || null;
        patch.stateName = stateCode ? GST_STATES.find((state) => state.code === stateCode)?.name ?? "" : null;
      }
      if ((gstin.trim().toUpperCase() || null) !== (party.gstin || null)) patch.gstin = gstin.trim() ? gstin.trim().toUpperCase() : null;
      if (active !== party.isActive) patch.isActive = active;
      if (Object.keys(patch).length === 0) throw new Error("No fields to update");
      return (kind === "customer" ? updateCustomer : updateSupplier)(companyId, party.id, patch);
    },
    onSuccess: async () => {
      pushToast("success", "Saved");
      await onSaved();
    },
    onError: (err) => setError(errorText(err)),
  });

  return (
    <SlideOverDrawer open={open} title={party ? `Edit ${kind}` : `New ${kind}`} onClose={onClose}>
      <div className="space-y-3">
        <ErrorBanner message={error} />
        {cash ? <p className="text-[12.5px] text-ink-secondary">The cash customer stays active and intra-state. GSTIN and state stay blank.</p> : null}
        <Field label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <Field label="Phone"><Input value={phone} onChange={(event) => setPhone(event.target.value)} /></Field>
        <Field label="Address"><TextArea value={address} onChange={(event) => setAddress(event.target.value)} /></Field>
        {!cash ? (
          <>
            <Field label="State">
              <Select value={stateCode} onChange={(event) => setStateCode(event.target.value)}>
                <option value="">No state</option>
                {GST_STATES.map((state) => <option key={state.code} value={state.code}>{state.code} — {state.name}</option>)}
              </Select>
            </Field>
            <Field label="GSTIN" error={gstinCheck && !gstinCheck.ok ? gstinCheck.message : null}>
              <Input className="font-mono-code uppercase" maxLength={15} value={gstin} onChange={(event) => setGstin(event.target.value.toUpperCase())} />
            </Field>
            {party ? <Switch checked={active} onChange={setActive} label="Active" /> : null}
          </>
        ) : null}
        <Button variant="primary" disabled={billingReadOnly || save.isPending} onClick={() => save.mutate()}>Save</Button>
      </div>
    </SlideOverDrawer>
  );
}

export function CustomerDetailPage() {
  const { id = "" } = useParams();
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const [receiptFor, setReceiptFor] = useState<{ id: string; due: number; label: string } | null>(null);
  const party = useQuery({ queryKey: ["customer", companyId, id], queryFn: () => getCustomer(companyId, id) });
  const ledger = useQuery({ queryKey: ["customer-ledger", companyId, id], queryFn: () => getCustomerBalance(companyId, id, { asOfDate: todayISO() }) });
  return (
    <>
      <PageHeader title={party.data?.name ?? "Customer"} backTo="/customers" actions={<Button variant="primary" onClick={() => { const sale = ledger.data?.sales.find((row) => row.due > 0); if (sale) setReceiptFor({ id: sale.id, due: sale.due, label: sale.docNo }); }} disabled={billingReadOnly || !ledger.data?.sales.some((sale) => sale.due > 0)}>Record receipt</Button>} />
      <PageBody>
        <LedgerSummary balance={ledger.data?.balance} credit={ledger.data?.unappliedCredit} extra={party.data?.isCash ? "Walk-in cash customer" : party.data?.gstin} />
        <Card className="overflow-hidden">
          <div className="border-b border-border px-5 py-3 text-[13px] font-medium">Sale invoices</div>
          <DataTable
            columns={[
              { key: "doc", header: "Invoice", render: (row) => <DocNo docNo={row.docNo} href={`/sales/${row.id}`} /> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "total", header: "Total", align: "right" as const, render: (row) => <Money value={row.grandTotal} /> },
              { key: "receipts", header: "Receipts", align: "right" as const, render: (row) => <Money value={row.receiptTotal} /> },
              { key: "credits", header: "Credit notes", align: "right" as const, render: (row) => <Money value={row.creditNoteTotal} /> },
              { key: "applied", header: "Applied", align: "right" as const, render: (row) => <Money value={row.creditApplied} /> },
              { key: "due", header: "Due", align: "right" as const, render: (row) => <Money value={row.due} /> },
              { key: "act", header: "", align: "right" as const, render: (row) => row.due > 0 ? <Button size="sm" disabled={billingReadOnly} onClick={() => setReceiptFor({ id: row.id, due: row.due, label: row.docNo })}>Receive</Button> : null },
            ]}
            rows={ledger.data?.sales ?? []}
            rowKey={(row) => row.id}
            loading={ledger.isLoading}
            empty={<div>No posted invoices</div>}
          />
        </Card>
        <SimpleDocs title="Receipts" rows={(ledger.data?.receipts ?? []).map((row) => ({ id: row.id, docNo: row.docNo, date: row.docDate, amount: row.amount, extra: formatPaymentSummary(row) }))} />
        <SimpleDocs title="Credit notes" rows={(ledger.data?.creditNotes ?? []).map((row) => ({ id: row.id, docNo: row.docNo, date: row.docDate, amount: row.grandTotal, href: `/credit-notes/${row.id}` }))} />
        {ledger.isError ? <ErrorBanner message={errorText(ledger.error)} /> : null}
      </PageBody>
      <RecordReceiptModal open={Boolean(receiptFor?.id)} invoiceId={receiptFor?.id ?? ""} due={receiptFor?.due ?? 0} label={receiptFor?.label ?? ""} onClose={() => setReceiptFor(null)} />
    </>
  );
}

export function SupplierDetailPage() {
  const { id = "" } = useParams();
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const [payFor, setPayFor] = useState<{ id: string; due: number; label: string } | null>(null);
  const ledger = useQuery({ queryKey: ["supplier-ledger", companyId, id], queryFn: () => getSupplierBalance(companyId, id) });
  const party = useQuery({ queryKey: ["supplier", companyId, id], queryFn: () => getSupplier(companyId, id) });
  return (
    <>
      <PageHeader title={party.data?.name ?? "Supplier"} backTo="/suppliers" actions={<Button variant="primary" disabled={billingReadOnly || !ledger.data?.bills.some((bill) => bill.due > 0)} onClick={() => { const bill = ledger.data?.bills.find((row) => row.due > 0); if (bill) setPayFor({ id: bill.id, due: bill.due, label: bill.docNo }); }}>Record payment</Button>} />
      <PageBody>
        {ledger.isError ? <ErrorBanner message={errorText(ledger.error)} /> : null}
        <LedgerSummary balance={ledger.data?.balance} credit={ledger.data?.unappliedCredit} extra={party.data?.gstin} />
        <Card className="overflow-hidden">
          <div className="border-b border-border px-5 py-3 text-[13px] font-medium">Purchase bills</div>
          <DataTable
            columns={[
              { key: "doc", header: "Bill", render: (row) => <DocNo docNo={row.docNo} href={`/purchases/${row.id}`} /> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "total", header: "Total", align: "right" as const, render: (row) => <Money value={row.grandTotal} /> },
              { key: "payments", header: "Payments", align: "right" as const, render: (row) => <Money value={row.paymentTotal} /> },
              { key: "debits", header: "Debit notes", align: "right" as const, render: (row) => <Money value={row.debitNoteTotal} /> },
              { key: "applied", header: "Applied", align: "right" as const, render: (row) => <Money value={row.creditApplied} /> },
              { key: "due", header: "Due", align: "right" as const, render: (row) => <Money value={row.due} /> },
              { key: "act", header: "", align: "right" as const, render: (row) => row.due > 0 ? <Button size="sm" disabled={billingReadOnly} onClick={() => setPayFor({ id: row.id, due: row.due, label: row.docNo })}>Pay</Button> : null },
            ]}
            rows={ledger.data?.bills ?? []}
            rowKey={(row) => row.id}
            loading={ledger.isLoading}
            empty={<div>No posted bills</div>}
          />
        </Card>
        <SimpleDocs title="Payments" rows={(ledger.data?.payments ?? []).map((row) => ({ id: row.id, docNo: row.docNo, date: row.docDate, amount: row.amount, extra: formatPaymentSummary(row) }))} />
        <SimpleDocs title="Debit notes" rows={(ledger.data?.debitNotes ?? []).map((row) => ({ id: row.id, docNo: row.docNo, date: row.docDate, amount: row.grandTotal, href: `/debit-notes/${row.id}` }))} />
      </PageBody>
      <RecordPaymentModal open={Boolean(payFor)} billId={payFor?.id ?? ""} due={payFor?.due ?? 0} label={payFor?.label ?? ""} onClose={() => setPayFor(null)} />
    </>
  );
}

function LedgerSummary({ balance, credit, extra }: { balance?: number; credit?: number; extra?: string | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Card className="p-4"><div className="text-[11.5px] text-ink-muted">Net balance</div><div className="mt-1 text-[23px] font-semibold tracking-[-0.025em] tabular-nums">{formatINR(balance ?? 0)}</div></Card>
      <Card className="p-4"><div className="text-[11.5px] text-ink-muted">Unapplied credit</div><div className="mt-1 text-[23px] font-semibold tracking-[-0.025em] tabular-nums">{formatINR(credit ?? 0)}</div></Card>
      <Card className="p-4"><div className="text-[11.5px] text-ink-muted">GSTIN</div><div className="mt-1 font-mono-code text-[14px]">{extra || "—"}</div></Card>
    </div>
  );
}

function SimpleDocs({ title, rows }: { title: string; rows: Array<{ id: string; docNo: string; date: string; amount: number; extra?: string; href?: string }> }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-5 py-3 text-[13px] font-medium">{title}</div>
      <DataTable
        columns={[
          { key: "doc", header: "Document", render: (row) => row.href ? <Link to={row.href} className="font-mono-code text-[12px] hover:underline">{row.docNo}</Link> : <span className="font-mono-code text-[12px]">{row.docNo}</span> },
          { key: "date", header: "Date", render: (row) => formatDateShort(row.date) },
          { key: "extra", header: "Mode", render: (row) => row.extra ?? "—" },
          { key: "amount", header: "Amount", align: "right" as const, render: (row) => <Money value={row.amount} /> },
        ]}
        rows={rows}
        rowKey={(row) => row.id}
        empty={<div>None posted</div>}
      />
    </Card>
  );
}
