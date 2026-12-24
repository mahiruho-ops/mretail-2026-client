import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { getSupplierBalance } from "../../api/balances";
import { errorText } from "../../api/http";
import { getSupplier } from "../../api/parties";
import { getProduct } from "../../api/products";
import {
  createDebitNote,
  createPurchaseBill,
  deleteDebitNote,
  deletePurchaseBill,
  getDebitNote,
  getPurchaseBill,
  listDebitNotes,
  listPayments,
  listPurchaseBills,
  postDebitNote,
  postPayment,
  postPurchaseBill,
  updateDebitNote,
  updatePurchaseBill,
  type DebitLineInput,
  type PurchaseLineInput,
  type SettlementInput,
} from "../../api/purchases";
import type { AdjustmentLine, DebitNote, Party, PayMode, Product, PurchaseBill, TaxMode } from "../../api/types";
import { listUnits } from "../../api/units";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Button, Card, DataTable, ErrorBanner, Field, Input, Pagination, Select } from "../../components/ui/ui";
import { printHref } from "../../components/layout/nav";
import { GST_SLABS, previewTax, supplyTypeFor, validateHsn } from "../../lib/gst";
import { formatDateShort, formatINR, formatQty, formatRate, moneyNumber, qtyNumber, roundHalfAway, todayISO } from "../../lib/format";
import { emptyPaymentDetails, paymentDetailsPayload, paymentDetailFieldsFrom, rowPaymentError, type PaymentDetailFields } from "../../lib/payment-details";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { useDebounced } from "../../lib/use-debounced";
import { useUrlFilters } from "../../lib/use-url-filters";
import { PayModeSelect, PaymentDetailInputs, PaymentSummaryText } from "../payment-fields";
import { PartySelect, ProductSearch } from "../pickers";
import { RecordPaymentModal } from "../settlement";
import { DocNo, DueText, Money, SearchBox, StatusBadge, SupplyText } from "../widgets";

const PAGE_DEFAULTS = { limit: 25, offset: 0 };

export function PurchaseBillsListPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const filters = useUrlFilters();
  const search = filters.get("search");
  const debounced = useDebounced(search);
  const status = filters.get("status");
  const supplierId = filters.get("supplierId");
  const fromDate = filters.get("fromDate");
  const toDate = filters.get("toDate");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const query = useQuery({
    queryKey: ["purchases", companyId, debounced, status, supplierId, fromDate, toDate, limit, offset],
    queryFn: () => listPurchaseBills(companyId, { search: debounced, status: status || undefined, supplierId: supplierId || undefined, fromDate: fromDate || undefined, toDate: toDate || undefined, limit, offset }),
  });
  return (
    <>
      <PageHeader title="Purchase Bills" actions={billingReadOnly ? <span className="rounded-lg border border-border bg-surface-subtle px-3.5 py-1.5 text-[12.5px] font-medium text-ink-secondary">New bill</span> : <Link to="/purchases/new" className="rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-white">New bill</Link>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="flex flex-wrap gap-2 border-b border-border bg-surface-subtle p-3.5">
            <SearchBox value={search} onChange={(value) => filters.patch({ search: value, offset: 0 }, PAGE_DEFAULTS)} placeholder="Search bill no or supplier" />
            <Select className="w-auto" value={status} onChange={(event) => filters.patch({ status: event.target.value, offset: 0 }, PAGE_DEFAULTS)}>
              <option value="">Status</option>
              <option value="draft">Draft</option>
              <option value="posted">Posted</option>
            </Select>
            <div className="w-56">
              <PartySelect kind="supplier" value={supplierId} onChange={(party) => filters.patch({ supplierId: party.id, offset: 0 }, PAGE_DEFAULTS)} />
            </div>
            {supplierId ? <Button size="sm" onClick={() => filters.patch({ supplierId: "", offset: 0 }, PAGE_DEFAULTS)}>Clear supplier</Button> : null}
            <Input className="w-auto" type="date" value={fromDate} onChange={(event) => filters.patch({ fromDate: event.target.value, offset: 0 }, PAGE_DEFAULTS)} />
            <Input className="w-auto" type="date" value={toDate} onChange={(event) => filters.patch({ toDate: event.target.value, offset: 0 }, PAGE_DEFAULTS)} />
          </div>
          <DataTable
            columns={[
              { key: "doc", header: "Bill", render: (row) => <DocNo docNo={row.docNo} href={`/purchases/${row.id}`} /> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "supplier", header: "Supplier", render: (row) => row.supplierName },
              { key: "tax", header: "Tax", render: (row) => <SupplyText supply={row.supplyType} /> },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "total", header: "Total", align: "right" as const, render: (row) => <Money value={row.grandTotal} /> },
              { key: "due", header: "Due", align: "right" as const, render: (row) => <DueText status={row.status} due={row.due} /> },
              { key: "act", header: "", align: "right" as const, render: (row) => row.status === "posted" ? <Link className="text-[12px] font-medium text-brand" to={printHref("purchase-bills", row.id)}>Print</Link> : billingReadOnly ? <span className="text-[12px] text-ink-muted">Resume</span> : <Link className="text-[12px] font-medium" to={`/purchases/${row.id}`}>Resume</Link> },
            ]}
            rows={query.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            empty={<div>No purchase bills</div>}
          />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PAGE_DEFAULTS)} />
        </Card>
      </PageBody>
    </>
  );
}

type Line = {
  key: string;
  product: Product;
  unitId: string;
  qty: string;
  rate: string;
  discount: string;
  mrp: string;
  hsn: string;
  gstPercent: number;
  batchNo: string;
  expiryDate: string;
};

type PayRow = { key: string; mode: PayMode; amount: string; note: string } & PaymentDetailFields;

export function PurchaseBillEditPage() {
  const { id } = useParams();
  const { companyId } = useShop();
  const doc = useQuery({ queryKey: ["purchase", companyId, id], queryFn: () => getPurchaseBill(companyId, id!), enabled: Boolean(id) });
  const supplierQuery = useQuery({
    queryKey: ["supplier", companyId, doc.data?.supplierId],
    queryFn: () => getSupplier(companyId, doc.data!.supplierId),
    enabled: Boolean(doc.data?.supplierId),
  });
  const productIds = [...new Set(doc.data?.lines.map((line) => line.productId) ?? [])];
  const productQueries = useQueries({
    queries: productIds.map((productId) => ({
      queryKey: ["product", companyId, productId],
      queryFn: () => getProduct(companyId, productId),
    })),
  });
  if (id && doc.isLoading) return <PurchaseWait title="Purchase bill" label="Loading the bill" />;
  if (id && doc.isError) return <PurchaseWait title="Purchase bill" message={errorText(doc.error)} />;
  if (id && supplierQuery.isLoading) return <PurchaseWait title="Purchase bill" label="Loading the supplier" />;
  if (id && supplierQuery.isError) return <PurchaseWait title="Purchase bill" message={errorText(supplierQuery.error)} />;
  const productError = productQueries.find((query) => query.isError)?.error;
  if (productError) return <PurchaseWait title="Purchase bill" message={errorText(productError)} />;
  if (productQueries.some((query) => query.isPending)) return <PurchaseWait title="Purchase bill" label="Loading products" />;
  const products = new Map(productQueries.flatMap((query) => (query.data ? [[query.data.id, query.data] as const] : [])));
  return (
    <PurchaseBillEditor
      key={`${doc.data?.id ?? "new"}:${doc.data?.status ?? "draft"}`}
      doc={doc.data ?? null}
      supplier={supplierQuery.data ?? null}
      products={products}
    />
  );
}

function PurchaseWait({ title, label, message, backTo = "/purchases" }: { title: string; label?: string; message?: string; backTo?: string }) {
  return (
    <>
      <PageHeader title={title} backTo={backTo} />
      <PageBody>{message ? <ErrorBanner message={message} /> : <p className="text-[13px] text-ink-secondary">{label}</p>}</PageBody>
    </>
  );
}

function PurchaseBillEditor({ doc, supplier: initialSupplier, products }: { doc: PurchaseBill | null; supplier: Party | null; products: Map<string, Product> }) {
  const isNew = !doc;
  const navigate = useNavigate();
  const { company, companyId } = useShop();
  const queryClient = useQueryClient();
  const units = useQuery({ queryKey: ["units", companyId], queryFn: () => listUnits(companyId) });
  const [supplier, setSupplier] = useState<Party | null>(initialSupplier);
  const [docDate, setDocDate] = useState(doc?.docDate ?? todayISO());
  const [taxMode, setTaxMode] = useState<TaxMode>(doc?.taxMode ?? "exclusive");
  const [note, setNote] = useState(doc?.note ?? "");
  const [credit, setCredit] = useState(String(doc?.creditToApply ?? 0));
  const [billDiscount, setBillDiscount] = useState(String(doc?.discountAmount ?? 0));
  const [discountMode, setDiscountMode] = useState<"inr" | "pct">("inr");
  const [discountPct, setDiscountPct] = useState("");
  const [lines, setLines] = useState<Line[]>(() => (doc?.lines ?? []).map((line) => lineFromBill(line, products.get(line.productId)!)));
  const [pays, setPays] = useState<PayRow[]>(() =>
    (doc?.payments ?? []).filter((pay) => pay.status === "draft").map((pay) => ({ key: pay.id, mode: pay.mode, amount: String(pay.amount), note: pay.note, ...paymentDetailFieldsFrom(pay) })),
  );
  const [error, setError] = useState<string | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const posted = doc?.status === "posted";
  const locked = posted || company.billing.readOnly;
  const balance = useQuery({
    queryKey: ["supplier-ledger", companyId, supplier?.id],
    queryFn: () => getSupplierBalance(companyId, supplier!.id),
    enabled: Boolean(supplier),
  });
  const debitNotes = useQuery({
    queryKey: ["debit-notes", companyId, "bill", doc?.id],
    queryFn: () => listDebitNotes(companyId, { purchaseBillId: doc!.id, status: "posted", limit: 100, offset: 0 }),
    enabled: Boolean(doc && posted),
  });

  const supply = supplyTypeFor(company.stateCode, supplier?.stateCode);
  const lineInputs = lines.map((line) => ({ qty: Number(line.qty) || 0, rate: Number(line.rate) || 0, discountAmount: Number(line.discount) || 0, gstPercent: line.gstPercent }));
  const subtotal = previewTax(lineInputs, taxMode, supply, 0).subtotalAfterLineDiscount;
  const discountRaw = discountMode === "pct" ? discountPct : billDiscount;
  const discountParsed = parsedBillDiscount(discountRaw);
  const rupeeDiscount = discountParsed.invalid ? 0 : discountMode === "pct" ? moneyNumber((subtotal * discountParsed.value) / 100) : moneyNumber(discountParsed.value);
  const preview = previewTax(lineInputs, taxMode, supply, rupeeDiscount);
  const expiredRows = lines.filter((line) => line.expiryDate && line.expiryDate < docDate).map((line) => line.key);
  const paymentError = pays.map((pay) => rowPaymentError(pay.mode, pay, pay.amount)).find((message) => message) ?? null;

  function buildLines(): PurchaseLineInput[] {
    if (expiredRows.length) throw new Error("Expiry date must be on or after the bill date");
    return lines.map((line, index) => {
      if (line.product.trackBatch && !line.batchNo.trim()) throw new Error(`Line ${index + 1} needs a batch`);
      if (line.product.trackExpiry && !line.expiryDate) throw new Error(`Line ${index + 1} needs an expiry date`);
      if (validateHsn(line.hsn)) throw new Error(`Line ${index + 1} HSN is invalid`);
      const body: PurchaseLineInput = {
        productId: line.product.id,
        unitId: line.unitId,
        qty: qtyNumber(Number(line.qty)),
        rate: moneyNumber(Number(line.rate)),
        hsn: line.hsn.trim(),
        gstPercent: line.gstPercent,
      };
      const discount = moneyNumber(Number(line.discount) || 0);
      if (discount > 0) body.discountAmount = discount;
      body.mrp = line.mrp.trim() ? moneyNumber(Number(line.mrp)) : null;
      if (line.mrp.trim() && (body.mrp == null || !Number.isFinite(body.mrp) || body.mrp < 0)) throw new Error(`Line ${index + 1} MRP must be a non-negative amount`);
      if (line.batchNo.trim()) body.batchNo = line.batchNo.trim();
      if (line.expiryDate) body.expiryDate = line.expiryDate;
      return body;
    });
  }

  const save = useMutation({
    mutationFn: () => {
      if (paymentError) throw new Error(paymentError);
      const payments: SettlementInput[] = pays.filter((pay) => Number(pay.amount) > 0).map((pay) => ({
        mode: pay.mode,
        amount: moneyNumber(Number(pay.amount)),
        note: pay.note.trim() || undefined,
        ...paymentDetailsPayload(pay.mode, pay),
      }));
      const body = {
        supplierId: supplier?.id ?? "",
        docDate,
        taxMode,
        note: note.trim(),
        discountAmount: rupeeDiscount,
        creditToApply: moneyNumber(Number(credit) || 0),
        lines: buildLines(),
        payments,
      };
      if (!body.supplierId) throw new Error("Choose a supplier");
      const available = balance.data?.unappliedCredit ?? 0;
      if (body.creditToApply > 0 && balance.isLoading) throw new Error("Supplier credit is still loading");
      if (body.creditToApply - available > 0.001) throw new Error(`Supplier credit cannot exceed ${formatINR(available)}`);
      if (discountParsed.invalid) throw new Error("Bill discount cannot be negative");
      if (preview.billDiscountOver) throw new Error(`Bill discount cannot exceed ${formatINR(preview.subtotalAfterLineDiscount)}`);
      return isNew ? createPurchaseBill(companyId, body) : updatePurchaseBill(companyId, doc.id, body);
    },
    onSuccess: async (saved) => {
      pushToast("success", "Draft saved");
      await queryClient.invalidateQueries({ queryKey: ["purchases", companyId] });
      if (isNew) navigate(`/purchases/${saved.id}`, { replace: true });
      else await queryClient.invalidateQueries({ queryKey: ["purchase", companyId, doc.id] });
    },
    onError: (err) => setError(errorText(err)),
  });

  const remove = useMutation({
    mutationFn: () => {
      if (!doc) throw new Error("Save the draft first");
      return deletePurchaseBill(companyId, doc.id);
    },
    onSuccess: () => navigate("/purchases"),
    onError: (err) => setError(errorText(err)),
  });
  const post = useMutation({
    mutationFn: () => {
      if (!doc) throw new Error("Save the draft first");
      return postPurchaseBill(companyId, doc.id);
    },
    onSuccess: async () => {
      pushToast("success", "Bill posted");
      if (doc) await queryClient.invalidateQueries({ queryKey: ["purchase", companyId, doc.id] });
    },
    onError: (err) => setError(errorText(err)),
  });

  const debitTotal = (debitNotes.data?.items ?? []).reduce((sum, row) => sum + row.grandTotal, 0);
  const ledgerDue = doc ? balance.data?.bills.find((row) => row.id === doc.id)?.due : undefined;
  const due = ledgerDue ?? postedDue(doc, debitTotal);
  const dueKnown = !posted || ledgerDue !== undefined || debitNotes.isFetched || balance.isError;

  return (
    <>
      <PageHeader
        title={isNew ? "New purchase bill" : doc.docNo || "Purchase draft"}
        backTo="/purchases"
        meta={doc ? <StatusBadge status={doc.status} /> : null}
        actions={
          posted && doc ? (
            <>
              <Link to={printHref("purchase-bills", doc.id)} className="rounded-lg border border-control-border bg-white px-3 py-1.5 text-[12.5px] font-medium">Print</Link>
              <Button disabled={company.billing.readOnly || !dueKnown || due <= 0} onClick={() => setPayOpen(true)}>Record payment</Button>
              {company.billing.readOnly ? <span className="rounded-lg border border-border bg-surface-subtle px-3 py-1.5 text-[12.5px] font-medium text-ink-secondary">Debit note</span> : <Link to={`/debit-notes/new?billId=${doc.id}`} className="rounded-lg border border-control-border bg-white px-3 py-1.5 text-[12.5px] font-medium">Debit note</Link>}
            </>
          ) : (
            <>
              {!isNew ? <Button variant="danger" disabled={company.billing.readOnly} onClick={() => remove.mutate()}>Delete draft</Button> : null}
              <Button disabled={company.billing.readOnly || save.isPending || discountParsed.invalid || Boolean(paymentError)} onClick={() => save.mutate()}>Save draft</Button>
              {!isNew ? <Button variant="primary" disabled={company.billing.readOnly || discountParsed.invalid || Boolean(paymentError)} onClick={() => post.mutate()}>Post bill</Button> : null}
            </>
          )
        }
      />
      <PageBody>
        <ErrorBanner message={error} />
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Card className="grid gap-3 p-4 sm:grid-cols-2">
              <Field label="Supplier">
                {locked ? <div className="py-1.5 text-[13px]">{doc?.supplierName ?? supplier?.name}</div> : <PartySelect kind="supplier" value={supplier?.id ?? ""} onChange={setSupplier} />}
              </Field>
              <Field label="Date"><Input type="date" disabled={locked} value={docDate} onChange={(event) => setDocDate(event.target.value)} /></Field>
              <Field label="Tax mode">
                <Select disabled={locked} value={taxMode} onChange={(event) => setTaxMode(event.target.value as TaxMode)}>
                  <option value="exclusive">GST exclusive</option>
                  <option value="inclusive">GST inclusive</option>
                </Select>
              </Field>
              <Field label="Note"><Input disabled={locked} value={note} onChange={(event) => setNote(event.target.value)} /></Field>
            </Card>
            {!locked ? (
              <ProductSearch
                physicalOnly
                onPick={(product) =>
                  setLines((current) => [
                    ...current,
                    { key: crypto.randomUUID(), product, unitId: product.unitId, qty: "1", rate: "0", discount: "0", mrp: "", hsn: product.hsn, gstPercent: product.gstPercent, batchNo: "", expiryDate: "" },
                  ])
                }
              />
            ) : null}
            <Card className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead className="bg-surface-subtle text-[11px] tracking-[0.04em] text-ink-secondary uppercase">
                  <tr>{["Product", "Unit", "Qty", "Rate", "MRP", "Disc.", "Bill share", "HSN", "GST", "Batch", "Expiry", ""].map((head) => <th key={head} className="px-2 py-2">{head}</th>)}</tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => {
                    const family = (units.data ?? []).filter((unit) => unit.id === line.product.unitId || unit.baseUnitId === line.product.unitId);
                    const bad = expiredRows.includes(line.key);
                    const mrpValue = Number(line.mrp);
                    const mrpCap = roundHalfAway((Number(line.qty) || 0) * mrpValue, 2);
                    const overMrp = line.mrp.trim() !== "" && Number.isFinite(mrpValue) && (preview.lines[index]?.lineTotal ?? 0) > mrpCap;
                    return (
                      <tr key={line.key} className={`border-t border-border ${bad ? "bg-danger-bg" : ""}`}>
                        <td className="px-2 py-2">{line.product.name}{overMrp ? <div className="text-[11px] text-danger">Line total is above MRP {formatINR(mrpCap)}</div> : null}</td>
                        <td className="px-2 py-2"><Select disabled={locked} value={line.unitId} onChange={(event) => patch(setLines, line.key, { unitId: event.target.value })}>{family.map((unit) => <option key={unit.id} value={unit.id}>{unit.code}</option>)}</Select></td>
                        <td className="px-2 py-2"><Input disabled={locked} className="w-16" value={line.qty} onChange={(event) => patch(setLines, line.key, { qty: event.target.value })} /></td>
                        <td className="px-2 py-2"><Input disabled={locked} className="w-20" value={line.rate} onChange={(event) => patch(setLines, line.key, { rate: event.target.value })} /></td>
                        <td className="px-2 py-2"><Input disabled={locked} className="w-20" placeholder="Optional" value={line.mrp} onChange={(event) => patch(setLines, line.key, { mrp: event.target.value })} /></td>
                        <td className="px-2 py-2"><Input disabled={locked} className="w-16" value={line.discount} onChange={(event) => patch(setLines, line.key, { discount: event.target.value })} /></td>
                        <td className="px-2 py-2 text-right tabular-nums">{formatINR(preview.lines[index]?.billDiscountShare ?? 0)}</td>
                        <td className="px-2 py-2"><Input disabled={locked} className="w-24 font-mono-code" value={line.hsn} onChange={(event) => patch(setLines, line.key, { hsn: event.target.value })} /></td>
                        <td className="px-2 py-2"><Select disabled={locked} value={line.gstPercent} onChange={(event) => patch(setLines, line.key, { gstPercent: Number(event.target.value) })}>{GST_SLABS.map((slab) => <option key={slab} value={slab}>{slab}</option>)}</Select></td>
                        <td className="px-2 py-2">{line.product.trackBatch ? <Input disabled={locked} className="w-20 font-mono-code" value={line.batchNo} onChange={(event) => patch(setLines, line.key, { batchNo: event.target.value })} /> : "—"}</td>
                        <td className="px-2 py-2">{line.product.trackExpiry ? <Input disabled={locked} type="date" value={line.expiryDate} onChange={(event) => patch(setLines, line.key, { expiryDate: event.target.value })} /> : "—"}</td>
                        <td className="px-2 py-2">{locked ? null : <Button size="sm" onClick={() => setLines((rows) => rows.filter((row) => row.key !== line.key))}>Remove</Button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {expiredRows.length ? <p className="px-3 py-2 text-[12px] text-danger">Highlighted rows expire before the bill date. Purchase bills cannot buy expired stock.</p> : null}
            </Card>
          </div>
          <Card className="space-y-2 p-4 text-[13px] lg:col-span-4">
            <div className="flex justify-between"><span>Supply</span><SupplyText supply={posted ? doc?.supplyType ?? supply : supply} /></div>
            <Field label="Bill discount" hint="Rupees, or a percent of the total after line discounts.">
              <div className="flex gap-1">
                <Input disabled={locked} value={discountMode === "pct" ? discountPct : billDiscount} onChange={(event) => (discountMode === "pct" ? setDiscountPct(event.target.value) : setBillDiscount(event.target.value))} />
                <div className="flex rounded-lg border border-control-border p-0.5 text-[12px]">
                  <button type="button" disabled={locked} className={`rounded-md px-2 ${discountMode === "inr" ? "bg-white text-ink shadow-[inset_0_-2px_0_var(--brand)]" : ""}`} onClick={() => { setBillDiscount(rupeeDiscount.toFixed(2)); setDiscountMode("inr"); }}>₹</button>
                  <button type="button" disabled={locked} className={`rounded-md px-2 ${discountMode === "pct" ? "bg-white text-ink shadow-[inset_0_-2px_0_var(--brand)]" : ""}`} onClick={() => { setDiscountPct(subtotal > 0 ? String(moneyNumber((rupeeDiscount / subtotal) * 100)) : "0"); setDiscountMode("pct"); }}>%</button>
                </div>
              </div>
            </Field>
            {discountParsed.invalid ? <p className="text-[12px] text-danger">Bill discount cannot be negative</p> : null}
            {preview.billDiscountOver ? <p className="text-[12px] text-danger">Bill discount cannot exceed {formatINR(preview.subtotalAfterLineDiscount)}.</p> : null}
            {rupeeDiscount > 0 ? <div className="flex justify-between"><span>Bill discount</span><Money value={rupeeDiscount} /></div> : null}
            <div className="flex justify-between"><span>Taxable</span><Money value={posted ? doc?.taxableTotal ?? 0 : preview.taxableTotal} /></div>
            <div className="flex justify-between"><span>{(posted ? doc?.supplyType : supply) === "inter" ? "IGST" : "CGST + SGST"}</span><Money value={posted ? (doc?.cgstTotal ?? 0) + (doc?.sgstTotal ?? 0) + (doc?.igstTotal ?? 0) : preview.cgstTotal + preview.sgstTotal + preview.igstTotal} /></div>
            <div className="flex justify-between"><span>Round-off</span><Money value={posted ? doc?.roundOff ?? 0 : preview.roundOff} /></div>
            <div className="flex justify-between text-[16px] font-semibold"><span>Grand total</span><Money value={posted ? doc?.grandTotal ?? 0 : preview.grandTotal} /></div>
            {posted ? <div className="flex justify-between"><span>Due</span><Money value={due} /></div> : null}
            <Field label="Apply supplier credit" hint={`Available ${formatINR(balance.data?.unappliedCredit ?? 0)}`}>
              <Input disabled={locked} value={credit} onChange={(event) => setCredit(event.target.value)} />
            </Field>
            {!locked ? (
              <div className="space-y-2">
                <div className="text-[12px] font-medium text-ink-secondary">Draft payments</div>
                {pays.map((pay) => {
                  const detailError = rowPaymentError(pay.mode, pay, pay.amount);
                  return (
                    <div key={pay.key} className="space-y-2 rounded-lg border border-border p-2">
                      <div className="flex gap-1">
                        <PayModeSelect className="w-28" value={pay.mode} onChange={(mode) => setPays((rows) => rows.map((row) => row.key === pay.key ? { ...row, mode } : row))} />
                        <Input className="w-24" value={pay.amount} onChange={(event) => setPays((rows) => rows.map((row) => row.key === pay.key ? { ...row, amount: event.target.value } : row))} />
                        <Input value={pay.note} placeholder="Note" onChange={(event) => setPays((rows) => rows.map((row) => row.key === pay.key ? { ...row, note: event.target.value } : row))} />
                        <Button size="sm" onClick={() => setPays((rows) => rows.filter((row) => row.key !== pay.key))}>×</Button>
                      </div>
                      {pay.mode !== "cash" ? <PaymentDetailInputs mode={pay.mode} fields={pay} onChange={(fields) => setPays((rows) => rows.map((row) => row.key === pay.key ? { ...row, ...fields } : row))} /> : null}
                      {detailError ? <p className="text-[12px] text-danger">{detailError}</p> : null}
                    </div>
                  );
                })}
                <Button size="sm" disabled={company.billing.readOnly} onClick={() => setPays((rows) => [...rows, { key: crypto.randomUUID(), mode: "cash", amount: "", note: "", ...emptyPaymentDetails() }])}>Add payment</Button>
              </div>
            ) : null}
          </Card>
        </div>
        {posted && doc ? (
          <Card className="overflow-hidden">
            <div className="border-b px-4 py-3 text-[13px] font-medium">Lots received</div>
            <DataTable columns={[{ key: "batch", header: "Batch", render: (row) => row.batchNo || "—" }, { key: "expiry", header: "Expiry", render: (row) => formatDateShort(row.expiryDate) }, { key: "qty", header: "Qty", align: "right" as const, render: (row) => formatQty(row.qtyOnHand) }, { key: "cost", header: "Cost", align: "right" as const, render: (row) => formatINR(row.unitCost) }, { key: "mrp", header: "MRP", align: "right" as const, render: (row) => <span className="tabular-nums">{formatRate(row.mrp)}</span> }]} rows={doc.lots} rowKey={(row) => row.id} empty={<div>No lots</div>} />
          </Card>
        ) : null}
        {posted && doc ? (
          <Card className="overflow-hidden">
            <div className="border-b px-4 py-3 text-[13px] font-medium">Payments</div>
            <DataTable
              columns={[
                { key: "doc", header: "Payment", render: (row) => row.docNo || "Draft" },
                { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
                { key: "mode", header: "Mode", render: (row) => <PaymentSummaryText row={row} /> },
                { key: "amount", header: "Amount", align: "right" as const, render: (row) => <Money value={row.amount} /> },
                { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              ]}
              rows={doc.payments}
              rowKey={(row) => row.id}
              empty={<div>No payments</div>}
            />
          </Card>
        ) : null}
        {posted && debitNotes.data?.items.length ? (
          <Card className="overflow-hidden">
            <div className="border-b px-4 py-3 text-[13px] font-medium">Debit notes</div>
            <DataTable
              columns={[
                { key: "doc", header: "Note", render: (row) => <DocNo docNo={row.docNo} href={`/debit-notes/${row.id}`} /> },
                { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
                { key: "total", header: "Total", align: "right" as const, render: (row) => <Money value={row.grandTotal} /> },
              ]}
              rows={debitNotes.data.items}
              rowKey={(row) => row.id}
              empty={<div>No debit notes</div>}
            />
          </Card>
        ) : null}
      </PageBody>
      {doc ? <RecordPaymentModal open={payOpen} billId={doc.id} due={due} label={doc.docNo ?? ""} resetKey={`${doc.id}:${due}`} onClose={() => setPayOpen(false)} /> : null}
    </>
  );
}

function parsedBillDiscount(raw: string): { value: number; invalid: boolean } {
  const trimmed = raw.trim();
  if (trimmed === "") return { value: 0, invalid: false };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return { value: 0, invalid: true };
  return { value, invalid: false };
}

function postedDue(bill: PurchaseBill | null, debitTotal: number) {
  if (!bill || bill.status !== "posted") return 0;
  const paid = bill.payments.filter((pay) => pay.status === "posted").reduce((sum, pay) => sum + pay.amount, 0);
  return Math.max(0, moneyNumber(bill.grandTotal - paid - debitTotal - bill.creditToApply));
}

function lineFromBill(line: PurchaseBill["lines"][number], product: Product): Line {
  return {
    key: line.id,
    product,
    unitId: line.unitId || product.unitId,
    qty: String(line.qty),
    rate: String(line.rate),
    discount: String(line.discountAmount),
    mrp: line.mrp == null ? "" : String(line.mrp),
    hsn: line.hsn,
    gstPercent: line.gstPercent,
    batchNo: line.batchNo ?? "",
    expiryDate: line.expiryDate ?? "",
  };
}

function patch<T extends { key: string }>(setRows: (updater: (rows: T[]) => T[]) => void, key: string, partial: Partial<T>) {
  setRows((rows) => rows.map((row) => (row.key === key ? { ...row, ...partial } : row)));
}

export function PaymentsPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const filters = useUrlFilters();
  const status = filters.get("status");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const [open, setOpen] = useState(false);
  const query = useQuery({ queryKey: ["payments", companyId, status, limit, offset], queryFn: () => listPayments(companyId, { status: status || undefined, limit, offset }) });
  const bills = useQuery({ queryKey: ["purchases", companyId, "posted-due"], queryFn: () => listPurchaseBills(companyId, { status: "posted", limit: 100, offset: 0 }), enabled: open });
  const [billId, setBillId] = useState("");
  const payable = (bills.data?.items ?? []).filter((bill) => (bill.due ?? 0) > 0);
  const chosen = payable.find((bill) => bill.id === billId);
  return (
    <>
      <PageHeader title="Payments" actions={<Button variant="primary" disabled={billingReadOnly} onClick={() => setOpen(true)}>Record payment</Button>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="border-b bg-surface-subtle p-3.5">
            <Select className="w-auto" value={status} onChange={(event) => filters.patch({ status: event.target.value, offset: 0 }, PAGE_DEFAULTS)}>
              <option value="">All</option>
              <option value="draft">Draft</option>
              <option value="posted">Posted</option>
            </Select>
          </div>
          <DataTable
            columns={[
              { key: "doc", header: "Payment", render: (row) => <span className="font-mono-code text-[12px]">{row.docNo ?? "Draft"}</span> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "bill", header: "Bill", render: (row) => <DocNo docNo={row.purchaseBillDocNo} href={`/purchases/${row.purchaseBillId}`} /> },
              { key: "supplier", header: "Supplier", render: (row) => row.supplierName },
              { key: "mode", header: "Mode", render: (row) => <PaymentSummaryText row={row} /> },
              { key: "amount", header: "Amount", align: "right" as const, render: (row) => <Money value={row.amount} /> },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "act", header: "", align: "right" as const, render: (row) => row.status === "posted" ? <Link to={printHref("payments", row.id)} className="text-[12px] font-medium text-brand">Print</Link> : <PostDraft id={row.id} kind="payment" /> },
            ]}
            rows={query.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            empty={<div>No payments</div>}
          />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PAGE_DEFAULTS)} />
        </Card>
      </PageBody>
      <RecordPaymentModal
        open={open}
        billId={chosen?.id ?? ""}
        due={chosen?.due ?? 0}
        label={chosen?.docNo ?? ""}
        resetKey={chosen?.id ?? "none"}
        onClose={() => { setOpen(false); setBillId(""); }}
        leading={
          <Field label="Posted bill with a balance" hint={bills.data && bills.data.total > bills.data.items.length ? "Showing the latest 100 posted bills" : undefined}>
            <Select value={billId} onChange={(event) => setBillId(event.target.value)}>
              <option value="">Choose bill</option>
              {payable.map((bill) => (
                <option key={bill.id} value={bill.id}>{bill.docNo} · {bill.supplierName} · {formatINR(bill.due ?? 0)}</option>
              ))}
            </Select>
          </Field>
        }
      />
    </>
  );
}

function PostDraft({ id, kind }: { id: string; kind: "payment" }) {
  const { companyId } = useShop();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => postPayment(companyId, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [kind === "payment" ? "payments" : "receipts", companyId] }),
    onError: (error) => pushToast("error", errorText(error)),
  });
  const billingReadOnly = useShop().company.billing.readOnly;
  return <Button size="sm" disabled={billingReadOnly} onClick={() => mutation.mutate()}>Post</Button>;
}

export function DebitNotesPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const filters = useUrlFilters();
  const status = filters.get("status");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const query = useQuery({ queryKey: ["debit-notes", companyId, status, limit, offset], queryFn: () => listDebitNotes(companyId, { status: status || undefined, limit, offset }) });
  return (
    <>
      <PageHeader title="Debit Notes" actions={billingReadOnly ? <span className="rounded-lg border border-border bg-surface-subtle px-3.5 py-1.5 text-[12.5px] font-medium text-ink-secondary">New debit note</span> : <Link to="/debit-notes/new" className="rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-white">New debit note</Link>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="border-b bg-surface-subtle p-3.5">
            <Select className="w-auto" value={status} onChange={(event) => filters.patch({ status: event.target.value, offset: 0 }, PAGE_DEFAULTS)}><option value="">All</option><option value="draft">Draft</option><option value="posted">Posted</option></Select>
          </div>
          <DataTable
            columns={[
              { key: "doc", header: "Note", render: (row) => <DocNo docNo={row.docNo} href={`/debit-notes/${row.id}`} /> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "bill", header: "Bill", render: (row) => row.purchaseBillDocNo ?? "—" },
              { key: "supplier", header: "Supplier", render: (row) => row.supplierName },
              { key: "total", header: "Total", align: "right" as const, render: (row) => <Money value={row.grandTotal} /> },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
              { key: "act", header: "", align: "right" as const, render: (row) => row.status === "posted" ? <Link to={printHref("debit-notes", row.id)} className="text-[12px] text-brand">Print</Link> : billingReadOnly ? <span className="text-[12px] text-ink-muted">Resume</span> : <Link className="text-[12px] font-medium" to={`/debit-notes/${row.id}`}>Resume</Link> },
            ]}
            rows={query.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            empty={<div>No debit notes</div>}
          />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PAGE_DEFAULTS)} />
        </Card>
      </PageBody>
    </>
  );
}

type NoteLine = { purchaseLineId: string; name: string; maxQty: number; lineValue: number; mode: "return" | "cut"; qty: string; amount: string };

export function DebitNoteEditPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { companyId } = useShop();
  const note = useQuery({ queryKey: ["debit-note", companyId, id], queryFn: () => getDebitNote(companyId, id!), enabled: Boolean(id) });
  const [pickedBillId, setPickedBillId] = useState(params.get("billId") ?? "");
  const billId = note.data?.purchaseBillId ?? pickedBillId;
  const bill = useQuery({ queryKey: ["purchase", companyId, billId], queryFn: () => getPurchaseBill(companyId, billId), enabled: Boolean(billId) });
  const bills = useQuery({ queryKey: ["purchases", companyId, "posted-notes"], queryFn: () => listPurchaseBills(companyId, { status: "posted", limit: 100, offset: 0 }), enabled: !id });
  if (id && note.isLoading) return <PurchaseWait title="Debit note" backTo="/debit-notes" label="Loading the debit note" />;
  if (id && note.isError) return <PurchaseWait title="Debit note" backTo="/debit-notes" message={errorText(note.error)} />;
  if (note.data?.status === "posted") return <DebitNotePosted note={note.data} />;
  if (billId && bill.isLoading) return <PurchaseWait title="Debit note" backTo="/debit-notes" label="Loading the purchase bill" />;
  if (billId && bill.isError) return <PurchaseWait title="Debit note" backTo="/debit-notes" message={errorText(bill.error)} />;
  if (!bill.data) {
    return (
      <>
        <PageHeader title="New debit note" backTo="/debit-notes" />
        <PageBody>
          <BillPicker bills={bills.data?.items ?? []} capped={Boolean(bills.data && bills.data.total > bills.data.items.length)} value={pickedBillId} onChange={setPickedBillId} />
        </PageBody>
      </>
    );
  }
  return (
    <DebitNoteForm
      key={`${note.data?.id ?? "new"}:${bill.data.id}:${note.data?.status ?? "draft"}`}
      note={note.data ?? null}
      bill={bill.data}
      bills={id ? [] : bills.data?.items ?? []}
      capped={Boolean(bills.data && bills.data.total > bills.data.items.length)}
      billId={billId}
      onBillChange={setPickedBillId}
    />
  );
}

function BillPicker({ bills, capped, value, onChange }: { bills: { id: string; docNo: string | null; supplierName: string }[]; capped: boolean; value: string; onChange: (id: string) => void }) {
  return (
    <Field label="Posted purchase bill" hint={capped ? "Showing the latest 100 posted bills" : undefined}>
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose bill</option>
        {bills.map((row) => <option key={row.id} value={row.id}>{row.docNo} · {row.supplierName}</option>)}
      </Select>
    </Field>
  );
}

function DebitNotePosted({ note }: { note: DebitNote }) {
  return (
    <>
      <PageHeader
        title={note.docNo || "Debit note"}
        backTo="/debit-notes"
        meta={<StatusBadge status={note.status} />}
        actions={<Link to={printHref("debit-notes", note.id)} className="rounded-lg border border-control-border bg-white px-3 py-1.5 text-[12.5px] font-medium">Print</Link>}
      />
      <PageBody>
        <p className="text-[13px]">Against {note.purchaseBillDocNo} · {note.supplierName}</p>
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

function DebitNoteForm({
  note,
  bill,
  bills,
  capped,
  billId,
  onBillChange,
}: {
  note: DebitNote | null;
  bill: PurchaseBill;
  bills: { id: string; docNo: string | null; supplierName: string }[];
  capped: boolean;
  billId: string;
  onBillChange: (id: string) => void;
}) {
  const isNew = !note;
  const navigate = useNavigate();
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const queryClient = useQueryClient();
  const [docDate, setDocDate] = useState(note?.docDate ?? todayISO());
  const [text, setText] = useState(note?.note ?? "");
  const [lines, setLines] = useState<NoteLine[]>(() => noteLines(bill, note));
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const payload = debitPayload(lines);
      if (payload.length === 0) throw new Error("Add a goods return or a price cut");
      return isNew
        ? createDebitNote(companyId, { purchaseBillId: bill.id, docDate, note: text.trim() || undefined, lines: payload })
        : updateDebitNote(companyId, note.id, { docDate, note: text.trim(), lines: payload });
    },
    onSuccess: async (saved) => {
      pushToast("success", "Draft saved");
      await queryClient.invalidateQueries({ queryKey: ["debit-notes", companyId] });
      if (isNew) navigate(`/debit-notes/${saved.id}`, { replace: true });
      else await queryClient.invalidateQueries({ queryKey: ["debit-note", companyId, note.id] });
    },
    onError: (err) => setError(errorText(err)),
  });
  const post = useMutation({
    mutationFn: () => {
      if (!note) throw new Error("Save the draft first");
      return postDebitNote(companyId, note.id);
    },
    onSuccess: async () => {
      pushToast("success", "Debit note posted");
      if (note) await queryClient.invalidateQueries({ queryKey: ["debit-note", companyId, note.id] });
    },
    onError: (err) => setError(errorText(err)),
  });
  const remove = useMutation({
    mutationFn: () => {
      if (!note) throw new Error("Save the draft first");
      return deleteDebitNote(companyId, note.id);
    },
    onSuccess: () => navigate("/debit-notes"),
    onError: (err) => setError(errorText(err)),
  });
  return (
    <>
      <PageHeader
        title={isNew ? "New debit note" : note.docNo || "Debit note"}
        backTo="/debit-notes"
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
        {isNew ? <BillPicker bills={bills} capped={capped} value={billId} onChange={onBillChange} /> : <p className="text-[13px]">Against {note.purchaseBillDocNo} · {note.supplierName}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><Input type="date" disabled={billingReadOnly} value={docDate} onChange={(event) => setDocDate(event.target.value)} /></Field>
          <Field label="Note"><Input disabled={billingReadOnly} value={text} onChange={(event) => setText(event.target.value)} /></Field>
        </div>
        <Card className="divide-y divide-border">
          {lines.map((line) => (
            <div key={line.purchaseLineId} className="grid gap-2 p-3 md:grid-cols-[1fr_160px_140px]">
              <div>
                <div className="font-medium">{line.name}</div>
                <div className="text-[12px] text-ink-muted">Billed qty {formatQty(line.maxQty)} · line value {formatINR(line.lineValue)}</div>
              </div>
              <Select disabled={billingReadOnly} value={line.mode} onChange={(event) => setLines((rows) => rows.map((row) => row.purchaseLineId === line.purchaseLineId ? { ...row, mode: event.target.value as NoteLine["mode"] } : row))}>
                <option value="return">Goods return</option>
                <option value="cut">Price / tax cut</option>
              </Select>
              {line.mode === "return"
                ? <Input disabled={billingReadOnly} value={line.qty} onChange={(event) => setLines((rows) => rows.map((row) => row.purchaseLineId === line.purchaseLineId ? { ...row, qty: event.target.value } : row))} placeholder="Qty" />
                : <Input disabled={billingReadOnly} value={line.amount} onChange={(event) => setLines((rows) => rows.map((row) => row.purchaseLineId === line.purchaseLineId ? { ...row, amount: event.target.value } : row))} placeholder="Amount" />}
            </div>
          ))}
        </Card>
        <p className="text-[12px] text-ink-muted">Goods return (qty above 0) reduces the lot. A price or tax cut uses qty 0 and an amount, and does not move stock. Qty cannot pass the billed quantity, and the cut cannot pass the line value.</p>
      </PageBody>
    </>
  );
}

function noteLines(bill: PurchaseBill, note: DebitNote | null): NoteLine[] {
  const saved = new Map((note?.lines ?? []).map((line) => [line.purchaseLineId ?? "", line]));
  return bill.lines.map((line) => {
    const match = saved.get(line.id);
    const lineValue = bill.taxMode === "inclusive" ? line.lineTotal : line.taxableValue;
    if (!match) return { purchaseLineId: line.id, name: line.productName, maxQty: line.qty, lineValue, mode: "return", qty: "0", amount: "" };
    if (match.qty > 0) return { purchaseLineId: line.id, name: line.productName, maxQty: line.qty, lineValue, mode: "return", qty: String(match.qty), amount: "" };
    return { purchaseLineId: line.id, name: line.productName, maxQty: line.qty, lineValue, mode: "cut", qty: "0", amount: String(cutAmount(match, bill.taxMode)) };
  });
}

function cutAmount(line: AdjustmentLine, taxMode: TaxMode) {
  return taxMode === "inclusive" ? line.lineTotal : line.taxableValue;
}

function debitPayload(lines: NoteLine[]): DebitLineInput[] {
  return lines.flatMap((line) => {
    if (line.mode === "return" && Number(line.qty) > 0) {
      const qty = qtyNumber(Number(line.qty));
      if (qty - line.maxQty > 0.0001) throw new Error(`${line.name} return qty cannot exceed ${formatQty(line.maxQty)}`);
      return [{ purchaseLineId: line.purchaseLineId, qty }];
    }
    if (line.mode === "cut" && Number(line.amount) > 0) {
      const amount = moneyNumber(Number(line.amount));
      if (amount - line.lineValue > 0.001) throw new Error(`${line.name} price cut cannot exceed ${formatINR(line.lineValue)}`);
      return [{ purchaseLineId: line.purchaseLineId, qty: 0, amount }];
    }
    return [];
  });
}
