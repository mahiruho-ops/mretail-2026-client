import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { errorText, type QueryParams } from "../../api/http";
import { downloadReport, getExpiryReport, getPurchaseReport, getSalesReport, getStockReport } from "../../api/reports";
import { listStaff } from "../../api/staff";
import type { ExpiryReportRow, ReportName, SalesPaymentBreakdown, SupplyType } from "../../api/types";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Badge, Button, Card, DataTable, ErrorBanner, Input, Pagination, Select } from "../../components/ui/ui";
import { GST_SLABS } from "../../lib/gst";
import { formatDateShort, formatINR, formatQty, formatRate, todayISO } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { useDebounced } from "../../lib/use-debounced";
import { PartySelect } from "../pickers";
import { DocNo, Money } from "../widgets";

const TABS = [
  { id: "sales", label: "Sales" },
  { id: "purchases", label: "Purchases" },
  { id: "stock", label: "Stock valuation" },
  { id: "expiry", label: "Expiry" },
] as const;

type TabId = (typeof TABS)[number]["id"];

type ExportState = {
  busy: "xlsx" | "pdf" | null;
  warning: string | null;
  download: (format: "xlsx" | "pdf") => void;
};

const PAGE_SIZES = [25, 50, 100];
const EXPORT_CAP = 10000;

export function ReportsPage() {
  const { companyId } = useShop();
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab: TabId = TABS.some((item) => item.id === requested) ? (requested as TabId) : "sales";
  const [exp, setExp] = useState<ExportState | null>(null);
  const [visited, setVisited] = useState<TabId[]>(() => [tab]);
  const onExport = useCallback((state: ExportState | null) => setExp(state), []);
  useEffect(() => {
    setVisited((current) => (current.includes(tab) ? current : [...current, tab]));
  }, [tab]);

  function selectTab(next: TabId) {
    const search = new URLSearchParams(params);
    search.set("tab", next);
    setParams(search);
  }

  return (
    <>
      <PageHeader
        title="Reports"
        actions={
          <>
            <Button disabled={!exp || Boolean(exp.warning) || Boolean(exp.busy)} onClick={() => exp?.download("xlsx")}>{exp?.busy === "xlsx" ? "Exporting…" : "Export Excel"}</Button>
            <Button disabled={!exp || Boolean(exp.warning) || Boolean(exp.busy)} onClick={() => exp?.download("pdf")}>{exp?.busy === "pdf" ? "Exporting…" : "Export PDF"}</Button>
          </>
        }
      />
      <PageBody>
        <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-white p-1">
          {TABS.map((item) => (
            <button key={item.id} type="button" className={`rounded-md px-3 py-1.5 text-[13px] font-medium ${tab === item.id ? "bg-white text-ink shadow-[inset_0_-2px_0_var(--brand)]" : "text-ink-secondary hover:bg-surface-subtle"}`} onClick={() => selectTab(item.id)}>{item.label}</button>
          ))}
        </div>
        {exp?.warning ? <p className="text-[12.5px] text-draft">{exp.warning}</p> : null}
        <div key={companyId}>
          {visited.includes("sales") ? <div hidden={tab !== "sales"} className="space-y-4"><SalesReport active={tab === "sales"} onExport={onExport} /></div> : null}
          {visited.includes("purchases") ? <div hidden={tab !== "purchases"} className="space-y-4"><PurchasesReport active={tab === "purchases"} onExport={onExport} /></div> : null}
          {visited.includes("stock") ? <div hidden={tab !== "stock"} className="space-y-4"><StockReport active={tab === "stock"} onExport={onExport} /></div> : null}
          {visited.includes("expiry") ? <div hidden={tab !== "expiry"} className="space-y-4"><ExpiryReport active={tab === "expiry"} onExport={onExport} /></div> : null}
        </div>
      </PageBody>
    </>
  );
}

function useReportExport(report: ReportName, params: QueryParams, total: number | undefined, active: boolean, onExport: (state: ExportState | null) => void) {
  const { companyId } = useShop();
  const [busy, setBusy] = useState<"xlsx" | "pdf" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const paramsKey = JSON.stringify(params);
  useEffect(() => {
    setExportError(null);
  }, [paramsKey]);
  const download = useCallback(async (format: "xlsx" | "pdf") => {
    setBusy(format);
    setExportError(null);
    try {
      await downloadReport(companyId, report, format, JSON.parse(paramsKey) as QueryParams);
    } catch (error) {
      setExportError(errorText(error));
    } finally {
      setBusy(null);
    }
  }, [companyId, paramsKey, report]);
  const warning = (total ?? 0) > EXPORT_CAP ? "Export is limited to 10,000 rows. Narrow the filters and try again." : null;
  useEffect(() => {
    if (!active) return;
    onExport({ busy, warning, download });
    return () => onExport(null);
  }, [active, busy, download, onExport, warning]);
  return exportError;
}

function SalesReport({ active, onExport }: { active: boolean; onExport: (state: ExportState | null) => void }) {
  const { companyId } = useShop();
  const initial = monthToToday();
  const [fromDate, setFromDate] = useState(initial.fromDate);
  const [toDate, setToDate] = useState(initial.toDate);
  const [saleType, setSaleType] = useState("");
  const [supplyType, setSupplyType] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const staff = useQuery({ queryKey: ["staff", companyId, "report"], queryFn: () => listStaff(companyId, { limit: 100, offset: 0 }) });
  const filters = { fromDate, toDate, saleType: saleType || undefined, supplyType: supplyType || undefined, paymentStatus: paymentStatus || undefined, customerId: customerId || undefined, staffId: staffId || undefined, limit, offset };
  const query = useQuery({
    queryKey: ["report", "sales", companyId, filters],
    queryFn: () => getSalesReport(companyId, filters),
  });
  const exportError = useReportExport("sales", filters, query.data?.total, active, onExport);
  const summary = query.data?.summary;
  function change(apply: () => void) {
    apply();
    setOffset(0);
  }

  return (
    <>
      <ErrorBanner message={exportError ?? (query.isError ? errorText(query.error) : null)} />
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <Preset label="This month" onClick={() => change(() => { const range = monthToToday(); setFromDate(range.fromDate); setToDate(range.toDate); })} />
          <Preset label="Last 30 days" onClick={() => change(() => { setFromDate(addIsoDays(todayISO(), -29)); setToDate(todayISO()); })} />
          <Preset label="This FY" onClick={() => change(() => { setFromDate(fyStart(todayISO())); setToDate(todayISO()); })} />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <DateField label="From date" value={fromDate} onChange={(value) => change(() => setFromDate(value))} />
          <DateField label="To date" value={toDate} onChange={(value) => change(() => setToDate(value))} />
          <FilterSelect label="Sale type" value={saleType} onChange={(value) => change(() => setSaleType(value))}>
            <option value="">All</option>
            <option value="retail">Retail</option>
            <option value="wholesale">Wholesale</option>
          </FilterSelect>
          <FilterSelect label="Supply" value={supplyType} onChange={(value) => change(() => setSupplyType(value))}>
            <option value="">All</option>
            <option value="intra">Intra-state</option>
            <option value="inter">Inter-state</option>
          </FilterSelect>
          <FilterSelect label="Payment status" value={paymentStatus} onChange={(value) => change(() => setPaymentStatus(value))}>
            <option value="">All</option>
            <option value="paid">Paid</option>
            <option value="due">Due</option>
          </FilterSelect>
          <label className="block min-w-52 text-[12px] text-ink-secondary">
            Customer
            <div className="mt-1 flex items-center gap-1">
              <div className="min-w-0 flex-1"><PartySelect kind="customer" value={customerId} onChange={(party) => change(() => setCustomerId(party.id))} /></div>
              {customerId ? <Button size="sm" onClick={() => change(() => setCustomerId(""))}>Clear</Button> : null}
            </div>
          </label>
          <FilterSelect label="Staff" value={staffId} onChange={(value) => change(() => setStaffId(value))}>
            <option value="">All</option>
            {(staff.data?.items ?? []).map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
          </FilterSelect>
        </div>
      </Card>
      {summary ? (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Invoices" value={String(summary.invoiceCount)} hint={`${summary.retailCount} retail · ${summary.wholesaleCount} wholesale`} />
          <Kpi label="Taxable" value={formatINR(summary.taxableTotal)} />
          <Kpi label="Total GST" value={formatINR(summary.totalTax)} hint={`CGST ${formatINR(summary.cgstTotal)} · SGST ${formatINR(summary.sgstTotal)} · IGST ${formatINR(summary.igstTotal)}`} />
          <Kpi label="Grand total" value={formatINR(summary.grandTotal)} />
          <Kpi label="Paid + credit notes" value={formatINR(summary.paidTotal + summary.creditNoteTotal)} hint={`Paid ${formatINR(summary.paidTotal)} · Notes ${formatINR(summary.creditNoteTotal)}`} />
          <Kpi label="Document due" value={formatINR(summary.dueTotal)} />
          {summary.unappliedCreditTotal !== null ? <Kpi label="Unapplied credit (all dates)" value={formatINR(summary.unappliedCreditTotal)} /> : null}
        </div>
      ) : null}
      <Card className="overflow-hidden">
        <DataTable
          columns={[
            { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
            { key: "doc", header: "Invoice", render: (row) => <DocNo docNo={row.docNo} href={`/sales/${row.id}`} /> },
            { key: "customer", header: "Customer", render: (row) => <PartyCell name={row.customerName} gstin={row.customerGstin} /> },
            { key: "staff", header: "Staff", render: (row) => row.staffName || "—" },
            { key: "type", header: "Type", render: (row) => <span className="capitalize">{row.saleType} · {supplyLabel(row.supplyType)}</span> },
            { key: "disc", header: "Bill disc.", align: "right", render: (row) => <Money value={row.discountAmount} /> },
            { key: "taxable", header: "Taxable", align: "right", render: (row) => <Money value={row.taxableTotal} /> },
            { key: "gst", header: "GST", align: "right", render: (row) => <GstCell supply={row.supplyType} cgst={row.cgstTotal} sgst={row.sgstTotal} igst={row.igstTotal} /> },
            { key: "grand", header: "Grand total", align: "right", render: (row) => <Money value={row.grandTotal} /> },
            { key: "paid", header: "Paid", align: "right", render: (row) => <Money value={row.paidAmount} /> },
            { key: "notes", header: "Cr. notes", align: "right", render: (row) => <Money value={row.creditNoteAmount} /> },
            { key: "due", header: "Due", align: "right", render: (row) => <Money value={row.dueAmount} /> },
          ]}
          rows={query.data?.items ?? []}
          rowKey={(row) => row.id}
          loading={query.isLoading}
          empty={<div>No invoices match these filters</div>}
        />
        <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} sizes={PAGE_SIZES} onChange={({ limit: nextLimit, offset: nextOffset }) => { setLimit(nextLimit); setOffset(nextOffset); }} />
      </Card>
      {query.data?.paymentBreakdown ? <PaymentBreakdown breakdown={query.data.paymentBreakdown} /> : null}
    </>
  );
}

const PAYMENT_MODE_LABELS = { cash: "Cash", upi: "UPI", card: "Card", bank: "Bank" } as const;

function PaymentBreakdown({ breakdown }: { breakdown: SalesPaymentBreakdown }) {
  const creditMuted = breakdown.creditAppliedAmount <= 0;
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-5 py-3">
        <h2 className="text-[14px] font-semibold tracking-[-0.01em]">Payments against these invoices</h2>
        <p className="mt-0.5 text-[12px] text-ink-muted">Posted receipts on the matching invoices above (regardless of receipt date) plus applied credit.</p>
      </div>
      <table className="w-full text-[13px]">
        <tbody>
          {breakdown.byMode.map((row) => (
            <tr key={row.mode} className="border-b border-border">
              <td className="px-5 py-2">{PAYMENT_MODE_LABELS[row.mode]}</td>
              <td className="px-3 py-2 text-right tabular-nums text-ink-secondary">{row.receiptCount}</td>
              <td className="px-5 py-2 text-right tabular-nums">{formatINR(row.amount)}</td>
            </tr>
          ))}
          <tr className={`border-b border-border ${creditMuted ? "text-ink-muted" : ""}`}>
            <td className="px-5 py-2">Credit applied</td>
            <td className="px-3 py-2 text-right tabular-nums">{breakdown.creditAppliedCount}</td>
            <td className="px-5 py-2 text-right tabular-nums">{formatINR(breakdown.creditAppliedAmount)}</td>
          </tr>
          <tr className="font-semibold">
            <td className="px-5 py-2.5">Total paid</td>
            <td />
            <td className="px-5 py-2.5 text-right tabular-nums">{formatINR(breakdown.totalSettled)}</td>
          </tr>
        </tbody>
      </table>
    </Card>
  );
}

function PurchasesReport({ active, onExport }: { active: boolean; onExport: (state: ExportState | null) => void }) {
  const { companyId } = useShop();
  const initial = monthToToday();
  const [fromDate, setFromDate] = useState(initial.fromDate);
  const [toDate, setToDate] = useState(initial.toDate);
  const [supplyType, setSupplyType] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const filters = { fromDate, toDate, supplyType: supplyType || undefined, paymentStatus: paymentStatus || undefined, supplierId: supplierId || undefined, limit, offset };
  const query = useQuery({
    queryKey: ["report", "purchases", companyId, filters],
    queryFn: () => getPurchaseReport(companyId, filters),
  });
  const exportError = useReportExport("purchases", filters, query.data?.total, active, onExport);
  const summary = query.data?.summary;
  function change(apply: () => void) {
    apply();
    setOffset(0);
  }

  return (
    <>
      <ErrorBanner message={exportError ?? (query.isError ? errorText(query.error) : null)} />
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <Preset label="This month" onClick={() => change(() => { const range = monthToToday(); setFromDate(range.fromDate); setToDate(range.toDate); })} />
          <Preset label="Last 30 days" onClick={() => change(() => { setFromDate(addIsoDays(todayISO(), -29)); setToDate(todayISO()); })} />
          <Preset label="This FY" onClick={() => change(() => { setFromDate(fyStart(todayISO())); setToDate(todayISO()); })} />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <DateField label="From date" value={fromDate} onChange={(value) => change(() => setFromDate(value))} />
          <DateField label="To date" value={toDate} onChange={(value) => change(() => setToDate(value))} />
          <FilterSelect label="Supply" value={supplyType} onChange={(value) => change(() => setSupplyType(value))}>
            <option value="">All</option>
            <option value="intra">Intra-state</option>
            <option value="inter">Inter-state</option>
          </FilterSelect>
          <FilterSelect label="Payment status" value={paymentStatus} onChange={(value) => change(() => setPaymentStatus(value))}>
            <option value="">All</option>
            <option value="paid">Paid</option>
            <option value="due">Due</option>
          </FilterSelect>
          <label className="block min-w-52 text-[12px] text-ink-secondary">
            Supplier
            <div className="mt-1 flex items-center gap-1">
              <div className="min-w-0 flex-1"><PartySelect kind="supplier" value={supplierId} onChange={(party) => change(() => setSupplierId(party.id))} /></div>
              {supplierId ? <Button size="sm" onClick={() => change(() => setSupplierId(""))}>Clear</Button> : null}
            </div>
          </label>
        </div>
      </Card>
      {summary ? (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Bills" value={String(summary.billCount)} />
          <Kpi label="Taxable" value={formatINR(summary.taxableTotal)} />
          <Kpi label="Total ITC (GST)" value={formatINR(summary.totalTax)} hint={`CGST ${formatINR(summary.cgstTotal)} · SGST ${formatINR(summary.sgstTotal)} · IGST ${formatINR(summary.igstTotal)}`} />
          <Kpi label="Grand total" value={formatINR(summary.grandTotal)} />
          <Kpi label="Paid + debit notes" value={formatINR(summary.paidTotal + summary.debitNoteTotal)} hint={`Paid ${formatINR(summary.paidTotal)} · Notes ${formatINR(summary.debitNoteTotal)}`} />
          <Kpi label="Document due" value={formatINR(summary.dueTotal)} />
          {summary.unappliedCreditTotal !== null ? <Kpi label="Unapplied credit (all dates)" value={formatINR(summary.unappliedCreditTotal)} /> : null}
        </div>
      ) : null}
      <Card className="overflow-hidden">
        <DataTable
          columns={[
            { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
            { key: "doc", header: "Bill", render: (row) => <DocNo docNo={row.docNo} href={`/purchases/${row.id}`} /> },
            { key: "supplier", header: "Supplier", render: (row) => <PartyCell name={row.supplierName} gstin={row.supplierGstin} /> },
            { key: "supply", header: "Supply", render: (row) => <span className="capitalize">{supplyLabel(row.supplyType)}</span> },
            { key: "disc", header: "Bill disc.", align: "right", render: (row) => <Money value={row.discountAmount} /> },
            { key: "taxable", header: "Taxable", align: "right", render: (row) => <Money value={row.taxableTotal} /> },
            { key: "gst", header: "GST", align: "right", render: (row) => <GstCell supply={row.supplyType} cgst={row.cgstTotal} sgst={row.sgstTotal} igst={row.igstTotal} /> },
            { key: "grand", header: "Grand total", align: "right", render: (row) => <Money value={row.grandTotal} /> },
            { key: "paid", header: "Paid", align: "right", render: (row) => <Money value={row.paidAmount} /> },
            { key: "notes", header: "Dr. notes", align: "right", render: (row) => <Money value={row.debitNoteAmount} /> },
            { key: "due", header: "Due", align: "right", render: (row) => <Money value={row.dueAmount} /> },
          ]}
          rows={query.data?.items ?? []}
          rowKey={(row) => row.id}
          loading={query.isLoading}
          empty={<div>No bills match these filters</div>}
        />
        <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} sizes={PAGE_SIZES} onChange={({ limit: nextLimit, offset: nextOffset }) => { setLimit(nextLimit); setOffset(nextOffset); }} />
      </Card>
    </>
  );
}

function StockReport({ active, onExport }: { active: boolean; onExport: (state: ExportState | null) => void }) {
  const { companyId } = useShop();
  const [asOfDate, setAsOfDate] = useState(todayISO());
  const [stockStatus, setStockStatus] = useState("in_stock");
  const [gstPercent, setGstPercent] = useState("");
  const [isActive, setIsActive] = useState("true");
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const filters = { asOfDate, search: debounced || undefined, stockStatus, gstPercent: gstPercent || undefined, isActive, limit, offset };
  const query = useQuery({
    queryKey: ["report", "stock", companyId, filters],
    queryFn: () => getStockReport(companyId, filters),
  });
  const exportError = useReportExport("stock", filters, query.data?.total, active, onExport);
  const summary = query.data?.summary;
  function change(apply: () => void) {
    apply();
    setOffset(0);
  }

  return (
    <>
      <ErrorBanner message={exportError ?? (query.isError ? errorText(query.error) : null)} />
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-2">
          <DateField label="Expired as of" value={asOfDate} onChange={(value) => change(() => setAsOfDate(value))} />
          <FilterSelect label="Stock status" value={stockStatus} onChange={(value) => change(() => setStockStatus(value))}>
            <option value="in_stock">In stock</option>
            <option value="zero_stock">Zero stock</option>
            <option value="all">All</option>
          </FilterSelect>
          <FilterSelect label="GST %" value={gstPercent} onChange={(value) => change(() => setGstPercent(value))}>
            <option value="">All</option>
            {GST_SLABS.map((slab) => <option key={slab} value={slab}>{slab}%</option>)}
          </FilterSelect>
          <FilterSelect label="Status" value={isActive} onChange={(value) => change(() => setIsActive(value))}>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
            <option value="all">All</option>
          </FilterSelect>
          <label className="block min-w-52 text-[12px] text-ink-secondary">
            Search
            <Input className="mt-1" value={search} placeholder="Name, SKU, or HSN" onChange={(event) => change(() => setSearch(event.target.value))} />
          </label>
        </div>
      </Card>
      {summary ? (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          <Kpi label="Products" value={String(summary.productCount)} hint={`${summary.inStockProductCount} in stock · ${summary.zeroStockProductCount} zero stock`} />
          <Kpi label="Total qty" value={formatQty(summary.totalQtyOnHand)} />
          <Kpi label="Stock value (cost)" value={formatINR(summary.totalStockValueAtCost)} />
          <Kpi label="Sellable value (cost)" value={formatINR(summary.totalSellableValueAtCost)} />
          <Kpi label="Expired value (cost)" value={formatINR(summary.totalExpiredValueAtCost)} tone={summary.totalExpiredValueAtCost > 0 ? "danger" : undefined} />
        </div>
      ) : null}
      <Card className="overflow-hidden">
        <DataTable
          columns={[
            { key: "product", header: "Product / SKU", render: (row) => <Link to={`/products/${row.productId}`} className="hover:underline"><div>{row.productName}</div><div className="font-mono-code text-[11px] text-ink-muted">{row.sku}</div></Link> },
            { key: "hsn", header: "HSN", render: (row) => row.hsn },
            { key: "gst", header: "GST %", align: "right", render: (row) => <span className="tabular-nums">{row.gstPercent}</span> },
            { key: "lots", header: "Lots", align: "right", render: (row) => <span className="tabular-nums">{row.activeLotCount}</span> },
            { key: "on", header: "On hand", align: "right", render: (row) => <span className="tabular-nums">{formatQty(row.qtyOnHand)}</span> },
            { key: "sell", header: "Sellable", align: "right", render: (row) => <span className="tabular-nums">{formatQty(row.sellableQty)}</span> },
            { key: "exp", header: "Expired", align: "right", render: (row) => <span className="tabular-nums">{formatQty(row.expiredQty)}</span> },
            { key: "avg", header: "Avg cost", align: "right", render: (row) => <Money value={row.avgUnitCost} /> },
            { key: "value", header: "Value (cost)", align: "right", render: (row) => <Money value={row.stockValueAtCost} /> },
            { key: "mrp", header: "Next MRP", align: "right", render: (row) => <span className="tabular-nums">{formatRate(row.nextLotMrp)}</span> },
          ]}
          rows={query.data?.items ?? []}
          rowKey={(row) => row.productId}
          loading={query.isLoading}
          empty={<div>No products match these filters</div>}
        />
        <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} sizes={PAGE_SIZES} onChange={({ limit: nextLimit, offset: nextOffset }) => { setLimit(nextLimit); setOffset(nextOffset); }} />
      </Card>
    </>
  );
}

function ExpiryReport({ active, onExport }: { active: boolean; onExport: (state: ExportState | null) => void }) {
  const { companyId } = useShop();
  const [asOfDate, setAsOfDate] = useState(todayISO());
  const [status, setStatus] = useState("at_risk");
  const [withinDays, setWithinDays] = useState("30");
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const days = withinDays.trim();
  const filters = { asOfDate, status, withinDays: days === "" ? undefined : Number.isFinite(Number(days)) ? Number(days) : days, search: debounced || undefined, limit, offset };
  const query = useQuery({
    queryKey: ["report", "expiry", companyId, filters],
    queryFn: () => getExpiryReport(companyId, filters),
  });
  const exportError = useReportExport("expiry", filters, query.data?.total, active, onExport);
  const summary = query.data?.summary;
  function change(apply: () => void) {
    apply();
    setOffset(0);
  }

  return (
    <>
      <ErrorBanner message={exportError ?? (query.isError ? errorText(query.error) : null)} />
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          {[7, 30, 60, 90].map((daysOption) => (
            <Preset key={daysOption} label={`${daysOption} days`} onClick={() => change(() => setWithinDays(String(daysOption)))} />
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <DateField label="As of date" value={asOfDate} onChange={(value) => change(() => setAsOfDate(value))} />
          <FilterSelect label="Status" value={status} onChange={(value) => change(() => setStatus(value))}>
            <option value="at_risk">At risk</option>
            <option value="expired">Expired</option>
            <option value="expiring_soon">Expiring soon</option>
            <option value="valid">Valid</option>
            <option value="all">All</option>
          </FilterSelect>
          <label className="block text-[12px] text-ink-secondary">
            Within days
            <Input className="mt-1 w-24" inputMode="numeric" value={withinDays} onChange={(event) => change(() => setWithinDays(event.target.value))} />
          </label>
          <label className="block min-w-52 text-[12px] text-ink-secondary">
            Search
            <Input className="mt-1" value={search} placeholder="Product, SKU, or batch" onChange={(event) => change(() => setSearch(event.target.value))} />
          </label>
        </div>
      </Card>
      {summary ? (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Lots" value={String(summary.lotCount)} />
          <Kpi label="Expired lots" value={String(summary.expiredLotCount)} hint={`Expired value at cost ${formatINR(summary.expiredValueAtCost)}`} tone={summary.expiredValueAtCost > 0 ? "danger" : undefined} />
          <Kpi label="Expiring soon lots" value={String(summary.expiringSoonLotCount)} hint={`Expiring soon value at cost ${formatINR(summary.expiringSoonValueAtCost)}`} tone={summary.expiringSoonValueAtCost > 0 ? "warn" : undefined} />
          <Kpi label="Total value at cost" value={formatINR(summary.totalValueAtCost)} />
        </div>
      ) : null}
      <Card className="overflow-hidden">
        <DataTable
          columns={[
            { key: "product", header: "Product / SKU", render: (row) => <Link to={`/products/${row.productId}`} className="hover:underline"><div>{row.productName}</div><div className="font-mono-code text-[11px] text-ink-muted">{row.sku}</div></Link> },
            { key: "batch", header: "Batch", render: (row) => row.batchNo || "—" },
            { key: "expiry", header: "Expiry date", render: (row) => formatDateShort(row.expiryDate) },
            { key: "days", header: "Days", render: (row) => <DaysBadge row={row} /> },
            { key: "qty", header: "Qty", align: "right", render: (row) => <span className="tabular-nums">{formatQty(row.qtyOnHand)} {row.unitName}</span> },
            { key: "cost", header: "Unit cost", align: "right", render: (row) => <Money value={row.unitCost} /> },
            { key: "mrp", header: "MRP", align: "right", render: (row) => <span className="tabular-nums">{formatRate(row.mrp)}</span> },
            { key: "value", header: "Value (cost)", align: "right", render: (row) => <Money value={row.valueAtCost} /> },
            { key: "source", header: "Source", render: (row) => <Link to={row.sourceType === "purchase_bill" ? `/purchases/${row.sourceId}` : `/opening-stocks/${row.sourceId}`} className="font-mono-code text-[12px] hover:underline">{row.sourceDocNo || "Source"}</Link> },
          ]}
          rows={query.data?.items ?? []}
          rowKey={(row) => row.lotId}
          loading={query.isLoading}
          empty={<div>No lots match these filters</div>}
        />
        <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} sizes={PAGE_SIZES} onChange={({ limit: nextLimit, offset: nextOffset }) => { setLimit(nextLimit); setOffset(nextOffset); }} />
      </Card>
    </>
  );
}

function DaysBadge({ row }: { row: ExpiryReportRow }) {
  if (row.daysToExpiry < 0) return <Badge tone="danger" chip>Expired {Math.abs(row.daysToExpiry)}d ago</Badge>;
  if (row.daysToExpiry === 0) return <Badge tone="draft" chip>Today</Badge>;
  if (row.expiryStatus === "expiring_soon") return <Badge tone="draft" chip>{row.daysToExpiry}d</Badge>;
  return <Badge tone="posted" chip>{row.daysToExpiry}d</Badge>;
}

function GstCell({ supply, cgst, sgst, igst }: { supply: SupplyType; cgst: number; sgst: number; igst: number }) {
  if (supply === "inter") return <span className="tabular-nums">IGST {formatINR(igst)}</span>;
  return <span className="tabular-nums">CGST {formatINR(cgst)} · SGST {formatINR(sgst)}</span>;
}

function PartyCell({ name, gstin }: { name: string; gstin: string | null }) {
  return (
    <div>
      <div>{name}</div>
      {gstin ? <div className="font-mono-code text-[11px] text-ink-muted">{gstin}</div> : null}
    </div>
  );
}

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "danger" | "warn" }) {
  const color = tone === "danger" ? "text-danger" : tone === "warn" ? "text-draft" : "text-ink";
  return (
    <div className="rounded-xl border border-border bg-white px-3 py-2.5">
      <div className="text-[11.5px] text-ink-muted">{label}</div>
      <div className={`mt-1 text-[16px] font-semibold tabular-nums ${color}`}>{value}</div>
      {hint ? <div className="mt-0.5 text-[11.5px] text-ink-secondary">{hint}</div> : null}
    </div>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-[12px] text-ink-secondary">
      {label}
      <Input type="date" className="mt-1 w-auto" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function FilterSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <label className="block text-[12px] text-ink-secondary">
      {label}
      <Select className="mt-1 w-auto" value={value} onChange={(event) => onChange(event.target.value)}>{children}</Select>
    </label>
  );
}

function Preset({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="rounded-md border border-control-border bg-white px-2.5 py-1 text-[12px] font-medium text-ink-secondary hover:bg-surface-subtle" onClick={onClick}>{label}</button>;
}

function supplyLabel(supply: SupplyType) {
  return supply === "inter" ? "inter" : "intra";
}

function monthToToday() {
  const toDate = todayISO();
  return { fromDate: `${toDate.slice(0, 8)}01`, toDate };
}

function fyStart(iso: string) {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const start = month >= 4 ? year : year - 1;
  return `${start}-04-01`;
}

function addIsoDays(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
