import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { getCustomerBalance, listCustomerBalances } from "../../api/balances";
import { getDashboard } from "../../api/dashboard";
import { errorText } from "../../api/http";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { docHref, DOC_LABEL } from "../../components/layout/nav";
import { Button, Card, ErrorBanner, Modal, SegmentedControl } from "../../components/ui/ui";
import { formatDateShort, formatINR, formatQty, todayISO } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { RecordReceiptModal } from "../settlement";

type Period = "today" | "7d" | "month";

export function DashboardPage() {
  const { company, companyId } = useShop();
  const [period, setPeriod] = useState<Period>("today");
  const [receive, setReceive] = useState<{ customerId: string; name: string } | null>(null);
  const dash = useQuery({
    queryKey: ["dashboard", companyId, period],
    queryFn: () => getDashboard(companyId, { period, chartDays: 14, asOfDate: todayISO() }),
  });
  const balances = useQuery({
    queryKey: ["customer", "balances", companyId, "top"],
    queryFn: () => listCustomerBalances(companyId, { nonZero: "true", limit: 5, offset: 0 }),
  });
  const data = dash.data;
  const gst = data?.gstSummary;
  const net = gst?.netLiability ?? 0;
  const carry = net < 0;
  return (
    <>
      <PageHeader
        title="Overview"
        meta={<span className="hidden text-[12.5px] text-ink-secondary xl:inline">{formatDateShort(todayISO())} · {company.stateName} ({company.stateCode})</span>}
        actions={
          <>
            <SegmentedControl value={period} onChange={setPeriod} options={[{ value: "today", label: "Today" }, { value: "7d", label: "7 Days" }, { value: "month", label: "This month" }]} />
            {company.billing.readOnly ? <span className="rounded-lg border border-border bg-surface-subtle px-3.5 py-1.5 text-[12.5px] font-medium text-ink-secondary">New sale</span> : <Link to="/pos" className="rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-white">New sale</Link>}
          </>
        }
      />
      <PageBody>
        {dash.isError ? <ErrorBanner message={errorText(dash.error)} /> : null}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi label="Sales posted" value={formatINR(data?.kpis.salesPostedTotal ?? 0)} hint={`Retail ${formatINR(data?.kpis.salesRetailTotal ?? 0)} · Wholesale ${formatINR(data?.kpis.salesWholesaleTotal ?? 0)} · ${data?.kpis.salesInvoiceCount ?? 0} invoices`} />
          <Kpi label="Customer receivables" value={formatINR(data?.kpis.customerReceivablesTotal ?? 0)} hint={`As of now · ${data?.kpis.customersWithDueCount ?? 0} customers · credit ${formatINR(data?.kpis.unappliedCustomerCreditTotal ?? 0)}`} />
          <Kpi label="Supplier payables" value={formatINR(data?.kpis.supplierPayablesTotal ?? 0)} hint={`As of now · ${data?.kpis.openPurchaseBillsCount ?? 0} open bills`} />
          <Kpi label="Net GST position" value={carry ? `ITC carry-forward ${formatINR(Math.abs(net))}` : formatINR(net)} valueClassName={carry ? "text-posted" : ""} hint={gst ? `CGST ${formatINR(gst.outputCgst - gst.inputCgst)} · SGST ${formatINR(gst.outputSgst - gst.inputSgst)} · IGST ${formatINR(gst.outputIgst - gst.inputIgst)}` : "CGST · SGST · IGST"} />
        </section>
        <div className="grid items-start gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <Card className="p-5">
              <h2 className="text-[14px] font-semibold">Sales and collections</h2>
              <p className="mt-0.5 text-[12px] text-ink-muted">Posted invoices against receipts, {data?.series.length ?? 14} days ending {formatDateShort(data?.toDate)}</p>
              <SalesChart series={data?.series ?? []} />
            </Card>
            <Card className="overflow-hidden">
              <div className="border-b border-border px-5 py-3 text-[14px] font-semibold">Recent documents</div>
              <div className="divide-y divide-border">
                {(data?.recentDocuments ?? []).map((doc) => (
                  <Link key={doc.id} to={docHref(doc.docType, doc.id)} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px] hover:bg-surface-subtle">
                    <span><span className="text-ink-muted">{DOC_LABEL[doc.docType] ?? doc.docType}</span> <span className="font-mono-code text-[12px]">{doc.docNo}</span><div className="text-[11.5px] text-ink-muted">{doc.partyName} · {formatDateShort(doc.docDate)}</div></span>
                    <span className="tabular-nums">{formatINR(doc.amount)}</span>
                  </Link>
                ))}
                {data && data.recentDocuments.length === 0 ? <div className="px-5 py-8 text-[13px] text-ink-muted">No posted documents yet</div> : null}
              </div>
              <div className="flex flex-wrap gap-3 border-t border-border bg-surface-subtle px-5 py-3 text-[12px] text-ink-secondary">
                <Link to="/sales?status=draft">Sale drafts {data?.draftCounts.saleInvoices ?? 0}</Link>
                <Link to="/purchases">Purchase drafts {data?.draftCounts.purchaseBills ?? 0}</Link>
                <Link to="/opening-stocks">Opening drafts {data?.draftCounts.openingStocks ?? 0}</Link>
                <span>Credit notes {data?.draftCounts.creditNotes ?? 0}</span>
                <span>Debit notes {data?.draftCounts.debitNotes ?? 0}</span>
                <span>Receipts {data?.draftCounts.receipts ?? 0}</span>
                <span>Payments {data?.draftCounts.payments ?? 0}</span>
              </div>
            </Card>
          </div>
          <div className="space-y-5 lg:col-span-4">
            <Card className="p-4">
              <h2 className="text-[14px] font-semibold">Stock and lot attention</h2>
              <p className="mt-1 text-[12px] text-ink-secondary">{data?.lotAlerts.expiredCount ?? 0} expired · {data?.lotAlerts.expiringSoonCount ?? 0} expiring soon</p>
              <div className="mt-3 space-y-2">
                {(data?.lotAlerts.items ?? []).map((lot) => (
                  <Link key={lot.lotId} to={`/stock?tab=lots&expiryStatus=${lot.status}`} className="block rounded-lg border border-border px-3 py-2 text-[12.5px] hover:bg-surface-subtle">
                    <div className="font-medium">{lot.productName}</div>
                    <div className="text-[11.5px] text-ink-muted">{lot.batchNo || "No batch"} · {formatDateShort(lot.expiryDate)} · {formatQty(lot.qtyOnHand)} {lot.unitName}</div>
                    <div className={lot.status === "expired" ? "text-danger" : "text-draft"}>{lot.status === "expired" ? "Expired" : "Expiring soon"}</div>
                  </Link>
                ))}
              </div>
            </Card>
            <Card className="p-4">
              <h2 className="text-[14px] font-semibold">Top receivables</h2>
              <div className="mt-3 space-y-2">
                {(balances.data?.items ?? []).map((row) => (
                  <div key={row.customerId} className="flex items-center justify-between gap-2 text-[13px]">
                    <Link to={`/customers/${row.customerId}`} className="min-w-0 truncate hover:underline">{row.name}</Link>
                    <span className="tabular-nums">{formatINR(row.balance)}</span>
                    {row.balance > 0 ? <Button size="sm" disabled={company.billing.readOnly} onClick={() => setReceive({ customerId: row.customerId, name: row.name })}>Receive</Button> : null}
                  </div>
                ))}
                {(balances.data?.items.length ?? 0) === 0 ? <div className="text-[12.5px] text-ink-muted">No open balances</div> : null}
              </div>
            </Card>
          </div>
        </div>
      </PageBody>
      <CustomerReceipt receive={receive} onClose={() => setReceive(null)} />
    </>
  );
}

function CustomerReceipt({ receive, onClose }: { receive: { customerId: string; name: string } | null; onClose: () => void }) {
  const { companyId } = useShop();
  const ledger = useQuery({
    queryKey: ["customer-ledger", companyId, receive?.customerId],
    queryFn: () => getCustomerBalance(companyId, receive!.customerId, { asOfDate: todayISO() }),
    enabled: Boolean(receive),
  });
  const sale = ledger.data?.sales.find((row) => row.due > 0);
  if (receive && !sale) {
    return (
      <Modal open title={`Receive · ${receive.name}`} onClose={onClose} footer={<Button onClick={onClose}>Close</Button>}>
        {ledger.isLoading ? <p className="text-[13px] text-ink-secondary">Loading open invoices.</p> : null}
        {ledger.isError ? <ErrorBanner message={errorText(ledger.error)} /> : null}
        {ledger.isSuccess ? <p className="text-[13px] text-ink-secondary">No posted invoice still has a balance.</p> : null}
      </Modal>
    );
  }
  return (
    <RecordReceiptModal
      open={Boolean(receive && sale)}
      invoiceId={sale?.id ?? ""}
      due={sale?.due ?? 0}
      label={sale ? `${receive?.name ?? ""} · ${sale.docNo}` : ""}
      onClose={onClose}
    />
  );
}

function Kpi({ label, value, hint, valueClassName = "" }: { label: string; value: string; hint: string; valueClassName?: string }) {
  return (
    <Card className="p-4">
      <div className="text-[12px] text-ink-secondary">{label}</div>
      <div className={`mt-1 text-[23px] font-semibold leading-tight tracking-[-0.025em] tabular-nums ${valueClassName}`}>{value}</div>
      <div className="mt-1 text-[11.5px] text-ink-muted">{hint}</div>
    </Card>
  );
}

function SalesChart({ series }: { series: Array<{ date: string; salesTotal: number; receiptsTotal: number }> }) {
  const [hover, setHover] = useState<number | null>(null);
  const peak = Math.max(0, ...series.map((point) => Math.max(point.salesTotal, point.receiptsTotal)));
  const max = axisMax(peak);
  const width = 760;
  const height = 210;
  const padL = 52;
  const padR = 12;
  const padT = 12;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const steps = [0, max / 3, (max * 2) / 3, max];
  const slot = series.length ? plotW / series.length : plotW;
  const barW = Math.min(14, slot * 0.3);
  return (
    <div className="relative mt-4">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-52 w-full">
        {steps.map((step) => {
          const y = padT + plotH - (step / max) * plotH;
          return (
            <g key={step}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="var(--border)" strokeWidth="1" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" fill="var(--ink-muted)" fontSize="10.5">{axisLabel(step)}</text>
            </g>
          );
        })}
        {series.map((point, index) => {
          const salesH = (point.salesTotal / max) * plotH;
          const receiptH = (point.receiptsTotal / max) * plotH;
          const cx = padL + index * slot + slot / 2;
          return (
            <g key={point.date} onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)}>
              <rect x={cx - barW - 1.5} y={padT + plotH - salesH} width={barW} height={salesH} fill="var(--chart-sales)" rx="2.5" />
              <rect x={cx + 1.5} y={padT + plotH - receiptH} width={barW} height={receiptH} fill="var(--chart-receipts)" rx="2.5" />
              {index % 2 === 0 ? <text x={cx} y={height - 6} textAnchor="middle" fill="var(--ink-muted)" fontSize="10.5">{axisDay(point.date)}</text> : null}
            </g>
          );
        })}
      </svg>
      {hover !== null && series[hover] ? (
        <div className="absolute top-2 left-16 rounded-lg bg-ink px-3 py-2 text-[11.5px] text-white">
          <div>{formatDateShort(series[hover].date)}</div>
          <div className="tabular-nums">Sales {formatINR(series[hover].salesTotal)}</div>
          <div className="tabular-nums">Receipts {formatINR(series[hover].receiptsTotal)}</div>
        </div>
      ) : null}
      <div className="mt-2 flex gap-4 text-[12px] text-ink-secondary">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-chart-sales" /> Sales</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-chart-receipts" /> Receipts</span>
      </div>
    </div>
  );
}

function axisMax(peak: number) {
  if (peak <= 0) return 3;
  const rough = (peak * 1.08) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const unit = rough / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power * 3;
}

function axisLabel(value: number) {
  if (value <= 0) return "₹0";
  if (value >= 1000) {
    const thousands = value / 1000;
    return `₹${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
  }
  return `₹${Number.isInteger(value) ? value : Math.round(value)}`;
}

function axisDay(iso: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }).format(date);
}
