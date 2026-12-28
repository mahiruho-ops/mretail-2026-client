import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { errorText } from "../../api/http";
import { createOpeningStock, deleteOpeningStock, getOpeningStock, listOpeningStocks, postOpeningStock, updateOpeningStock, type OpeningLineInput } from "../../api/opening-stock";
import { getProduct } from "../../api/products";
import type { OpeningStock, Product } from "../../api/types";
import { listUnits } from "../../api/units";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Button, Card, DataTable, ErrorBanner, Field, Input, Pagination, Select } from "../../components/ui/ui";
import { GST_SLABS, validateHsn } from "../../lib/gst";
import { formatDateShort, formatINR, formatQty, formatRate, moneyNumber, qtyNumber, todayISO } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { useUrlFilters } from "../../lib/use-url-filters";
import { ProductSearch } from "../pickers";
import { DocNo, Mono, StatusBadge } from "../widgets";

const OPENING_DEFAULTS = { limit: 25, offset: 0 };

export function OpeningStocksListPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const filters = useUrlFilters();
  const status = filters.get("status");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const query = useQuery({
    queryKey: ["opening", companyId, status, limit, offset],
    queryFn: () => listOpeningStocks(companyId, { status: status || undefined, limit, offset }),
  });
  return (
    <>
      <PageHeader title="Opening Stock" actions={billingReadOnly ? <span className="rounded-lg border border-border bg-surface-subtle px-3.5 py-1.5 text-[12.5px] font-medium text-ink-secondary">New entry</span> : <Link to="/opening-stocks/new" className="rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-white">New entry</Link>} />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-surface-subtle p-3.5">
            <Select className="w-auto" value={status} onChange={(event) => filters.patch({ status: event.target.value, offset: 0 }, OPENING_DEFAULTS)}>
              <option value="">All</option>
              <option value="draft">Draft</option>
              <option value="posted">Posted</option>
            </Select>
          </div>
          <DataTable
            columns={[
              { key: "doc", header: "Document", render: (row) => <DocNo docNo={row.docNo} href={`/opening-stocks/${row.id}`} /> },
              { key: "date", header: "Date", render: (row) => formatDateShort(row.docDate) },
              { key: "note", header: "Note", render: (row) => row.note || "—" },
              { key: "status", header: "Status", render: (row) => <StatusBadge status={row.status} /> },
            ]}
            rows={query.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            empty={<div>No opening stock entries</div>}
          />
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, OPENING_DEFAULTS)} />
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
  unitCost: string;
  mrp: string;
  hsn: string;
  gstPercent: number;
  batchNo: string;
  expiryDate: string;
};

export function OpeningStockEditPage() {
  const { id } = useParams();
  const { companyId } = useShop();
  const doc = useQuery({ queryKey: ["opening", companyId, id], queryFn: () => getOpeningStock(companyId, id!), enabled: Boolean(id) });
  const productIds = [...new Set(doc.data?.lines.map((line) => line.productId) ?? [])];
  const productQueries = useQueries({
    queries: productIds.map((productId) => ({
      queryKey: ["product", companyId, productId],
      queryFn: () => getProduct(companyId, productId),
    })),
  });
  if (id && doc.isLoading) return <OpeningStockWait title="Opening stock" label="Loading the entry" />;
  if (id && doc.isError) return <OpeningStockWait title="Opening stock" message={errorText(doc.error)} />;
  const productError = productQueries.find((query) => query.isError)?.error;
  if (productError) return <OpeningStockWait title="Opening stock" message={errorText(productError)} />;
  if (productQueries.some((query) => query.isPending)) return <OpeningStockWait title="Opening stock" label="Loading products" />;
  const products = new Map(productQueries.flatMap((query) => (query.data ? [[query.data.id, query.data] as const] : [])));
  return <OpeningStockEditor key={`${doc.data?.id ?? "new"}:${doc.data?.status ?? "draft"}`} doc={doc.data ?? null} products={products} />;
}

function OpeningStockWait({ title, label, message }: { title: string; label?: string; message?: string }) {
  return (
    <>
      <PageHeader title={title} backTo="/opening-stocks" />
      <PageBody>{message ? <ErrorBanner message={message} /> : <p className="text-[13px] text-ink-secondary">{label}</p>}</PageBody>
    </>
  );
}

function OpeningStockEditor({ doc, products }: { doc: OpeningStock | null; products: Map<string, Product> }) {
  const isNew = !doc;
  const navigate = useNavigate();
  const { companyId, company } = useShop();
  const queryClient = useQueryClient();
  const units = useQuery({ queryKey: ["units", companyId], queryFn: () => listUnits(companyId) });
  const [docDate, setDocDate] = useState(doc?.docDate ?? todayISO());
  const [note, setNote] = useState(doc?.note ?? "");
  const [lines, setLines] = useState<Line[]>(() =>
    (doc?.lines ?? []).map((line) => ({
      key: line.id,
      product: products.get(line.productId)!,
      unitId: line.unitId,
      qty: String(line.qty),
      unitCost: String(line.unitCost),
      mrp: line.mrp == null ? "" : String(line.mrp),
      hsn: line.hsn,
      gstPercent: line.gstPercent,
      batchNo: line.batchNo ?? "",
      expiryDate: line.expiryDate ?? "",
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const postedDoc = doc?.status === "posted";
  const posted = postedDoc || company.billing.readOnly;

  function addProduct(product: Product) {
    setLines((current) => [
      ...current,
      { key: crypto.randomUUID(), product, unitId: product.unitId, qty: "1", unitCost: "0", mrp: "", hsn: product.hsn, gstPercent: product.gstPercent, batchNo: "", expiryDate: "" },
    ]);
  }

  function payloadLines(): OpeningLineInput[] {
    return lines.map((line, index) => {
      const product = line.product;
      if (product.trackBatch && !line.batchNo.trim()) throw new Error(`Line ${index + 1} needs a batch number`);
      if (product.trackExpiry && !line.expiryDate) throw new Error(`Line ${index + 1} needs an expiry date`);
      if (validateHsn(line.hsn)) throw new Error(`Line ${index + 1}: ${validateHsn(line.hsn)}`);
      const body: OpeningLineInput = {
        productId: product.id,
        unitId: line.unitId,
        qty: qtyNumber(Number(line.qty)),
        unitCost: moneyNumber(Number(line.unitCost)),
        mrp: line.mrp.trim() ? moneyNumber(Number(line.mrp)) : null,
        hsn: line.hsn.trim(),
        gstPercent: line.gstPercent,
      };
      if (line.mrp.trim() && (body.mrp == null || !Number.isFinite(body.mrp) || body.mrp < 0)) throw new Error(`Line ${index + 1} MRP must be a non-negative amount`);
      if (line.batchNo.trim()) body.batchNo = line.batchNo.trim();
      if (line.expiryDate) body.expiryDate = line.expiryDate;
      return body;
    });
  }

  const save = useMutation({
    mutationFn: async () => {
      const body = { docDate, note: note.trim(), lines: payloadLines() };
      return isNew ? createOpeningStock(companyId, body) : updateOpeningStock(companyId, doc.id, body);
    },
    onSuccess: async (saved) => {
      pushToast("success", "Draft saved");
      await queryClient.invalidateQueries({ queryKey: ["opening", companyId] });
      if (isNew) navigate(`/opening-stocks/${saved.id}`, { replace: true });
    },
    onError: (err) => setError(errorText(err)),
  });

  const remove = useMutation({
    mutationFn: () => {
      if (!doc) throw new Error("Save the draft first");
      return deleteOpeningStock(companyId, doc.id);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["opening", companyId] });
      navigate("/opening-stocks");
    },
    onError: (err) => setError(errorText(err)),
  });

  const post = useMutation({
    mutationFn: () => {
      if (!doc) throw new Error("Save the draft first");
      return postOpeningStock(companyId, doc.id);
    },
    onSuccess: async () => {
      pushToast("success", "Opening stock posted");
      if (doc) await queryClient.invalidateQueries({ queryKey: ["opening", companyId, doc.id] });
    },
    onError: (err) => setError(errorText(err)),
  });

  return (
    <>
      <PageHeader
        title={isNew ? "New opening stock" : doc.docNo || "Opening stock draft"}
        backTo="/opening-stocks"
        meta={doc ? <StatusBadge status={doc.status} /> : null}
        actions={
          posted ? null : (
            <>
              {!isNew ? <Button variant="danger" onClick={() => remove.mutate()}>Delete draft</Button> : null}
              <Button onClick={() => save.mutate()} disabled={save.isPending}>Save draft</Button>
              {!isNew ? <Button variant="primary" onClick={() => post.mutate()}>Post</Button> : null}
            </>
          )
        }
      />
      <PageBody>
        <ErrorBanner message={error} />
        <Card className="grid gap-3 p-4 sm:grid-cols-2">
          <Field label="Date"><Input type="date" disabled={posted} value={docDate} onChange={(event) => setDocDate(event.target.value)} /></Field>
          <Field label="Note"><Input disabled={posted} value={note} onChange={(event) => setNote(event.target.value)} /></Field>
        </Card>
        {!posted ? <ProductSearch physicalOnly placeholder="Add a physical product" onPick={addProduct} /> : null}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-surface-subtle text-[11px] tracking-[0.04em] text-ink-secondary uppercase">
                <tr>
                  {["Product", "Unit", "Qty", "Base qty", "Cost", "MRP", "HSN", "GST", "Batch", "Expiry", ""].map((head) => <th key={head} className="px-3 py-2">{head}</th>)}
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const product = line.product;
                  const family = (units.data ?? []).filter((unit) => unit.id === product.unitId || unit.baseUnitId === product.unitId);
                  const factor = family.find((unit) => unit.id === line.unitId)?.factor ?? 1;
                  const cost = Number(line.unitCost);
                  const mrp = Number(line.mrp);
                  const costOver = line.mrp.trim() !== "" && Number.isFinite(cost) && Number.isFinite(mrp) && cost > mrp;
                  return (
                    <tr key={line.key} className="border-t border-border">
                      <td className="px-3 py-2"><div className="font-medium">{product.name}</div><Mono>{product.sku}</Mono></td>
                      <td className="px-3 py-2">
                        <Select disabled={posted} value={line.unitId} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, unitId: event.target.value } : row))}>
                          {family.map((unit) => <option key={unit.id} value={unit.id}>{unit.code}</option>)}
                        </Select>
                      </td>
                      <td className="px-3 py-2"><Input disabled={posted} className="w-20" value={line.qty} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, qty: event.target.value } : row))} /></td>
                      <td className="px-3 py-2 tabular-nums">{formatQty(Number(line.qty || 0) * factor)}</td>
                      <td className="px-3 py-2">
                        <Input disabled={posted} className="w-24" value={line.unitCost} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, unitCost: event.target.value } : row))} />
                        {costOver ? <div className="mt-1 text-[11px] text-danger">Cost is above MRP</div> : null}
                      </td>
                      <td className="px-3 py-2"><Input disabled={posted} className="w-24" placeholder="Optional" value={line.mrp} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, mrp: event.target.value } : row))} /></td>
                      <td className="px-3 py-2"><Input disabled={posted} className="w-24 font-mono-code" value={line.hsn} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, hsn: event.target.value } : row))} /></td>
                      <td className="px-3 py-2">
                        <Select disabled={posted} value={line.gstPercent} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, gstPercent: Number(event.target.value) } : row))}>
                          {GST_SLABS.map((slab) => <option key={slab} value={slab}>{slab}</option>)}
                        </Select>
                      </td>
                      <td className="px-3 py-2">{product.trackBatch ? <Input disabled={posted} className="w-24 font-mono-code" value={line.batchNo} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, batchNo: event.target.value } : row))} /> : "—"}</td>
                      <td className="px-3 py-2">{product.trackExpiry ? <Input disabled={posted} type="date" value={line.expiryDate} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, expiryDate: event.target.value } : row))} /> : "—"}</td>
                      <td className="px-3 py-2">{posted ? null : <Button size="sm" onClick={() => setLines((rows) => rows.filter((row) => row.key !== line.key))}>Remove</Button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
        {postedDoc && doc ? (
          <Card className="overflow-hidden">
            <div className="border-b border-border px-4 py-3 text-[13px] font-medium">Lots created</div>
            <DataTable
              columns={[
                { key: "batch", header: "Batch", render: (row) => row.batchNo || "—" },
                { key: "expiry", header: "Expiry", render: (row) => formatDateShort(row.expiryDate) },
                { key: "qty", header: "Qty", align: "right" as const, render: (row) => formatQty(row.qtyOnHand) },
                { key: "cost", header: "Cost", align: "right" as const, render: (row) => formatINR(row.unitCost) },
                { key: "mrp", header: "MRP", align: "right" as const, render: (row) => <span className="tabular-nums">{formatRate(row.mrp)}</span> },
              ]}
              rows={doc.lots}
              rowKey={(row) => row.id}
              empty={<div>No lots</div>}
            />
          </Card>
        ) : null}
      </PageBody>
    </>
  );
}
