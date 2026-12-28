import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { errorText } from "../../api/http";
import { createProduct, getProduct, listProducts, updateProduct, type ProductInput } from "../../api/products";
import { listLots } from "../../api/stock";
import type { LotStock, Product, Unit } from "../../api/types";
import { createUnit, listUnits } from "../../api/units";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Badge, Button, Card, DataTable, EmptyState, ErrorBanner, Field, Input, Pagination, SegmentedControl, Select, SlideOverDrawer, Switch, type Column } from "../../components/ui/ui";
import { GST_SLABS, validateHsn } from "../../lib/gst";
import { formatDateShort, formatINR, formatQty, formatRate, moneyNumber } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { useDebounced } from "../../lib/use-debounced";
import { useUrlFilters } from "../../lib/use-url-filters";
import { DocNo, Mono, SearchBox, StatusBadge } from "../widgets";

type QuickTab = "all" | "physical" | "service" | "expiring";

const quickTabs: Array<{ id: QuickTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "physical", label: "Physical" },
  { id: "service", label: "Services" },
  { id: "expiring", label: "Expiring" },
];

const PRODUCT_DEFAULTS = { tab: "all", active: "true", tracking: "all", limit: 25, offset: 0 };

export function ProductsListPage() {
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const filters = useUrlFilters();
  const search = filters.get("search");
  const debounced = useDebounced(search);
  const rawTab = filters.get("tab", "all");
  const tab: QuickTab = quickTabs.some((item) => item.id === rawTab) ? (rawTab as QuickTab) : "all";
  const type = filters.get("type");
  const gst = filters.get("gst");
  const active = filters.get("active", "true");
  const tracking = filters.get("tracking", "all");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const [lotsFor, setLotsFor] = useState<Product | null>(null);
  const resetFilters = () => filters.patch({ search: "", type: "", gst: "", active: "true", tracking: "all", tab: "all", offset: 0 }, PRODUCT_DEFAULTS);
  const filtersOn = Boolean(debounced || type || gst || active !== "true" || tracking !== "all" || tab !== "all");
  const trackBatch = tracking === "both" || tracking === "batch" ? "true" : tracking === "none" || tracking === "expiry" ? "false" : undefined;
  const trackExpiry = tracking === "both" || tracking === "expiry" ? "true" : tracking === "none" || tracking === "batch" ? "false" : undefined;
  const query = useQuery({
    queryKey: ["products", companyId, debounced, type, gst, active, tracking, limit, offset, tab],
    queryFn: async () => {
      const shared = {
        search: debounced,
        gstPercent: gst || undefined,
        isActive: active === "all" ? undefined : active,
        trackBatch,
        trackExpiry,
      };
      if (tab !== "expiring") {
        return listProducts(companyId, { ...shared, type: type || undefined, limit, offset });
      }
      const page = await listProducts(companyId, { ...shared, type: "physical", limit: 100, offset: 0 });
      const matched = page.items.filter((item) => item.hasExpiredLot || item.hasExpiringSoonLot);
      return { items: matched.slice(offset, offset + limit), total: matched.length, limit, offset, capped: page.total > page.items.length };
    },
  });
  const units = useQuery({ queryKey: ["units", companyId], queryFn: () => listUnits(companyId) });
  const unitName = (id: string) => units.data?.find((unit) => unit.id === id)?.code ?? "";

  const columns: Column<Product>[] = [
    {
      key: "name",
      header: "Product / SKU",
      render: (row) => (
        <div>
          <Link to={`/products/${row.id}`} className="font-medium hover:underline">{row.name}</Link>
          <div><Mono>{row.sku}</Mono></div>
        </div>
      ),
    },
    { key: "type", header: "Type", render: (row) => <Badge tone={row.type === "service" ? "info" : "neutral"} chip>{row.type}</Badge> },
    { key: "hsn", header: "HSN / SAC", render: (row) => <Mono>{row.hsn}</Mono> },
    { key: "gst", header: "GST %", align: "right", render: (row) => <span className="tabular-nums">{row.gstPercent}</span> },
    {
      key: "price",
      header: "Price / MRP",
      align: "right",
      render: (row) =>
        row.type === "service" ? (
          <span className="tabular-nums">{row.servicePrice == null ? "—" : formatINR(row.servicePrice)}</span>
        ) : (
          <span className="tabular-nums">{row.nextLotMrp == null ? "—" : `MRP ${formatRate(row.nextLotMrp)}`}</span>
        ),
    },
    { key: "unit", header: "Unit", render: (row) => unitName(row.unitId) },
    {
      key: "track",
      header: "Tracking",
      render: (row) => (
        <span className="text-[12px] text-ink-secondary">
          {row.type === "service" ? "—" : [row.trackBatch ? "Batch" : null, row.trackExpiry ? "Expiry" : null].filter(Boolean).join(" + ") || "Untracked"}
        </span>
      ),
    },
    {
      key: "stock",
      header: "On-hand",
      align: "right",
      render: (row) =>
        row.qtyOnHand === null ? (
          <span className="text-ink-muted">—</span>
        ) : (
          <div>
            <div className="tabular-nums">{formatQty(row.qtyOnHand)}</div>
            <div className="text-[11.5px] text-ink-muted">
              Sellable {formatQty(row.sellableQty ?? 0)}
              {row.hasExpiredLot ? <span className="ml-1 inline-block h-1.5 w-1.5 rounded-[1px] bg-danger" title="Expired lot" aria-label="Expired lot" /> : null}
              {row.hasExpiringSoonLot ? <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-draft" title="Expiring soon" aria-label="Expiring soon" /> : null}
            </div>
          </div>
        ),
    },
    { key: "status", header: "Status", render: (row) => <StatusBadge status={row.isActive ? "active" : "inactive"} /> },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (row) => (
        <div className="flex justify-end gap-1.5">
          {row.type === "physical" ? <Button size="sm" onClick={() => setLotsFor(row)}>Lots</Button> : null}
          <Link to={`/products/${row.id}`} className="inline-flex items-center rounded-lg border border-control-border bg-white px-2.5 py-1 text-[12px] font-medium">Edit</Link>
          <ProductActiveButton product={row} />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Products"
        meta={<span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono-code text-[11.5px] text-ink-secondary">{query.data?.total ?? 0}</span>}
        actions={billingReadOnly ? <span className="inline-flex items-center rounded-lg border border-border bg-surface-subtle px-3.5 py-1.5 text-[12.5px] font-medium text-ink-secondary">Add product</span> : <Link to="/products/new" className="inline-flex items-center rounded-lg bg-brand px-3.5 py-1.5 text-[12.5px] font-medium text-white hover:bg-brand-hover">Add product</Link>}
      />
      <PageBody>
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-3.5 py-3">
            {quickTabs.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`rounded-lg px-3 py-1.5 text-[12.5px] font-medium ${tab === item.id ? "bg-white text-ink shadow-[inset_0_-2px_0_var(--brand)]" : "border border-control-border bg-white text-ink-secondary hover:bg-surface-subtle hover:text-ink"}`}
                onClick={() => {
                  filters.patch(
                    {
                      tab: item.id,
                      type: item.id === "physical" || item.id === "expiring" ? "physical" : item.id === "service" ? "service" : "",
                      offset: 0,
                    },
                    PRODUCT_DEFAULTS,
                  );
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-border bg-surface-subtle p-3.5">
            <SearchBox value={search} onChange={(value) => filters.patch({ search: value, offset: 0 }, PRODUCT_DEFAULTS)} placeholder="Search name, SKU, or HSN / SAC" />
            <Select className="w-auto" value={type} onChange={(event) => filters.patch({ type: event.target.value, tab: "all", offset: 0 }, PRODUCT_DEFAULTS)}>
              <option value="">Type: All</option>
              <option value="physical">Physical</option>
              <option value="service">Service</option>
            </Select>
            <Select className="w-auto" value={gst} onChange={(event) => filters.patch({ gst: event.target.value, offset: 0 }, PRODUCT_DEFAULTS)}>
              <option value="">GST: All</option>
              {GST_SLABS.map((slab) => <option key={slab} value={slab}>GST {slab}%</option>)}
            </Select>
            <Select className="w-auto" value={tracking} onChange={(event) => filters.patch({ tracking: event.target.value, offset: 0 }, PRODUCT_DEFAULTS)}>
              <option value="all">Tracking: Any</option>
              <option value="both">Batch + Expiry</option>
              <option value="batch">Batch only</option>
              <option value="expiry">Expiry only</option>
              <option value="none">Untracked</option>
            </Select>
            <Select className="w-auto" value={active} onChange={(event) => filters.patch({ active: event.target.value, offset: 0 }, PRODUCT_DEFAULTS)}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
              <option value="all">All</option>
            </Select>
            {filtersOn ? <button type="button" className="text-[12px] font-medium text-brand" onClick={resetFilters}>Reset</button> : null}
          </div>
          <DataTable
            columns={columns}
            rows={query.data?.items ?? []}
            rowKey={(row) => row.id}
            loading={query.isLoading}
            empty={filtersOn ? <EmptyState title="No matching products" body="Clear a filter to see the catalog again." action={<Button onClick={resetFilters}>Clear all filters</Button>} /> : <EmptyState title="No products yet" body="Add a physical good or a service." action={billingReadOnly ? <span className="text-[13px] text-ink-muted">Add product</span> : <Link to="/products/new" className="text-[13px] font-medium text-brand">Add product</Link>} />}
          />
          {query.data && "capped" in query.data && query.data.capped ? <p className="border-t border-border px-4 py-2 text-[12px] text-ink-muted">Expiring matches are taken from the first 100 physical products. The list API has no expiry filter.</p> : null}
          <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PRODUCT_DEFAULTS)} />
        </Card>
        {query.isError ? <ErrorBanner message={errorText(query.error)} /> : null}
      </PageBody>
      <LotsDrawer product={lotsFor} onClose={() => setLotsFor(null)} />
    </>
  );
}

function LotsDrawer({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { companyId } = useShop();
  const lots = useQuery({
    queryKey: ["lots", companyId, product?.id],
    queryFn: () => listLots(companyId, { productId: product?.id, limit: 50, offset: 0 }),
    enabled: Boolean(product),
  });
  return (
    <SlideOverDrawer open={Boolean(product)} title={product ? `${product.name} lots` : "Lots"} onClose={onClose}>
      <DataTable
        columns={[
          { key: "batch", header: "Batch", render: (row) => <div><Mono>{row.batchNo || "—"}</Mono><div className="text-[11.5px] text-ink-muted">{row.expiryDate ? formatDateShort(row.expiryDate) : "No expiry"}</div></div> },
          { key: "qty", header: "Qty", align: "right" as const, render: (row) => formatQty(row.qtyOnHand) },
          { key: "mrp", header: "MRP", align: "right" as const, render: (row) => <span className="tabular-nums">{formatRate(row.mrp)}</span> },
          { key: "status", header: "Expiry", render: (row) => <Badge tone={row.expiryStatus === "expired" ? "danger" : row.expiryStatus === "expiring_soon" ? "draft" : "posted"}>{row.expiryStatus.replace("_", " ")}</Badge> },
          { key: "source", header: "Source", render: (row) => <DocNo docNo={row.sourceDocNo} href={row.sourceType === "purchase_bill" ? `/purchases/${row.sourceId}` : `/opening-stocks/${row.sourceId}`} /> },
        ]}
        rows={lots.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={lots.isLoading}
        empty={<div>No lots for this product</div>}
      />
    </SlideOverDrawer>
  );
}

type Draft = {
  type: "physical" | "service";
  name: string;
  sku: string;
  unitId: string;
  hsn: string;
  gstPercent: number;
  trackBatch: boolean;
  trackExpiry: boolean;
  isActive: boolean;
  servicePrice: string;
};

const blank: Draft = { type: "physical", name: "", sku: "", unitId: "", hsn: "", gstPercent: 18, trackBatch: false, trackExpiry: false, isActive: true, servicePrice: "" };

function draftFrom(product: Product | null): Draft {
  if (!product) return blank;
  return {
    type: product.type,
    name: product.name,
    sku: product.sku,
    unitId: product.unitId,
    hsn: product.hsn,
    gstPercent: product.gstPercent,
    trackBatch: product.trackBatch,
    trackExpiry: product.trackExpiry,
    isActive: product.isActive,
    servicePrice: product.servicePrice == null ? "" : String(product.servicePrice),
  };
}

export function ProductEditPage() {
  const { id } = useParams();
  const { companyId } = useShop();
  const product = useQuery({ queryKey: ["product", companyId, id], queryFn: () => getProduct(companyId, id!), enabled: Boolean(id) });
  if (id && product.isLoading) {
    return (
      <>
        <PageHeader title="Product" backTo="/products" />
        <PageBody><p className="text-[13px] text-ink-secondary">Loading product</p></PageBody>
      </>
    );
  }
  if (id && product.isError) {
    return (
      <>
        <PageHeader title="Product" backTo="/products" />
        <PageBody><ErrorBanner message={errorText(product.error)} /></PageBody>
      </>
    );
  }
  return <ProductEditor key={product.data?.id ?? "new"} product={product.data ?? null} />;
}

function ProductEditor({ product }: { product: Product | null }) {
  const isNew = !product;
  const navigate = useNavigate();
  const { companyId, company } = useShop();
  const billingReadOnly = company.billing.readOnly;
  const queryClient = useQueryClient();
  const units = useQuery({ queryKey: ["units", companyId], queryFn: () => listUnits(companyId) });
  const bases = (units.data ?? []).filter((unit) => unit.baseUnitId === null && unit.isActive);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(product));
  const [error, setError] = useState<string | null>(null);
  const [addingPack, setAddingPack] = useState(false);
  const [packName, setPackName] = useState("");
  const [packCode, setPackCode] = useState("");
  const [packFactor, setPackFactor] = useState("");
  const locked = product?.usedOnDocs === true;
  const hsnError = draft.hsn ? validateHsn(draft.hsn) : null;
  const saved = draftFrom(product);
  const dirty = product ? JSON.stringify(draft) !== JSON.stringify(saved) : true;
  const base = (units.data ?? []).find((unit) => unit.id === draft.unitId);
  const packs = (units.data ?? []).filter((unit) => unit.baseUnitId === draft.unitId);

  const save = useMutation({
    mutationFn: async () => {
      if (!draft.name.trim() || !draft.sku.trim() || !draft.unitId) throw new Error("Name, SKU, and unit are required");
      if (validateHsn(draft.hsn)) throw new Error(validateHsn(draft.hsn) ?? "Invalid HSN");
      const service = draft.type === "service";
      let servicePrice: number | null = null;
      if (service && draft.servicePrice.trim()) {
        const raw = Number(draft.servicePrice);
        if (!Number.isFinite(raw) || raw < 0) throw new Error("Service price must be a non-negative amount");
        servicePrice = moneyNumber(raw);
      }
      if (isNew) {
        const body: ProductInput = {
          type: draft.type,
          name: draft.name.trim(),
          sku: draft.sku.trim(),
          unitId: draft.unitId,
          hsn: draft.hsn.trim(),
          gstPercent: draft.gstPercent,
          trackBatch: service ? false : draft.trackBatch,
          trackExpiry: service ? false : draft.trackExpiry,
          servicePrice,
        };
        return createProduct(companyId, body);
      }
      const current = product!;
      const body: Partial<ProductInput> & { isActive?: boolean } = {};
      if (!locked && draft.type !== current.type) body.type = draft.type;
      if (draft.name.trim() !== current.name) body.name = draft.name.trim();
      if (draft.sku.trim() !== current.sku) body.sku = draft.sku.trim();
      if (!locked && draft.unitId !== current.unitId) body.unitId = draft.unitId;
      if (draft.hsn.trim() !== current.hsn) body.hsn = draft.hsn.trim();
      if (draft.gstPercent !== current.gstPercent) body.gstPercent = draft.gstPercent;
      if (servicePrice !== current.servicePrice) body.servicePrice = servicePrice;
      const nextBatch = service ? false : draft.trackBatch;
      const nextExpiry = service ? false : draft.trackExpiry;
      if (nextBatch !== current.trackBatch) body.trackBatch = nextBatch;
      if (nextExpiry !== current.trackExpiry) body.trackExpiry = nextExpiry;
      if (draft.isActive !== current.isActive) body.isActive = draft.isActive;
      if (Object.keys(body).length === 0) return current;
      return updateProduct(companyId, current.id, body);
    },
    onSuccess: async (saved) => {
      pushToast("success", isNew ? "Product created" : "Product saved");
      await queryClient.invalidateQueries({ queryKey: ["products", companyId] });
      await queryClient.invalidateQueries({ queryKey: ["product", companyId, saved.id] });
      if (isNew) navigate(`/products/${saved.id}`, { replace: true });
    },
    onError: (err) => setError(errorText(err)),
  });
  const addPack = useMutation({
    mutationFn: () => {
      const factor = Number(packFactor);
      if (!draft.unitId) throw new Error("Choose a base unit first");
      if (!packName.trim() || !packCode.trim() || !(factor > 0)) throw new Error("Pack name, code, and a factor above 0 are required");
      return createUnit(companyId, { name: packName.trim(), code: packCode.trim().toUpperCase(), baseUnitId: draft.unitId, factor });
    },
    onSuccess: async (unit) => {
      setPackName("");
      setPackCode("");
      setPackFactor("");
      setAddingPack(false);
      pushToast("success", `${unit.name} added`);
      await queryClient.invalidateQueries({ queryKey: ["units", companyId] });
    },
    onError: (err) => setError(errorText(err)),
  });

  return (
    <>
      <PageHeader
        title={isNew ? "New product" : draft.name || "Product"}
        backTo="/products"
        meta={dirty && !isNew ? <Badge tone="draft">Unsaved</Badge> : product ? <Mono>{product.sku}</Mono> : null}
        actions={<Button variant="primary" disabled={billingReadOnly || save.isPending} onClick={() => save.mutate()}>{isNew ? "Create product" : "Save product"}</Button>}
      />
      <PageBody>
        <div className="grid items-start gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <ErrorBanner message={error} />
            <Card className="space-y-3 p-5">
              <h2 className="text-[14px] font-semibold">Identity</h2>
              <Field label="Type" hint={locked ? "Locked after document use" : undefined}>
                <div className="flex items-center gap-2">
                  <SegmentedControl value={draft.type} disabled={locked} onChange={(type) => setDraft({ ...draft, type, trackBatch: type === "service" ? false : draft.trackBatch, trackExpiry: type === "service" ? false : draft.trackExpiry })} options={[{ value: "physical", label: "Physical" }, { value: "service", label: "Service" }]} />
                  {locked ? <Lock className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} /> : null}
                </div>
              </Field>
              <Field label="Name"><Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
              <Field label="SKU"><Input className="font-mono-code" value={draft.sku} onChange={(event) => setDraft({ ...draft, sku: event.target.value })} /></Field>
            </Card>
            <Card className="space-y-3 p-5">
              <h2 className="text-[14px] font-semibold">GST and classification</h2>
              <Field label={draft.type === "service" ? "SAC code" : "HSN code"} error={hsnError}>
                <Input className="font-mono-code" value={draft.hsn} onChange={(event) => setDraft({ ...draft, hsn: event.target.value.replace(/\D/g, "").slice(0, 8) })} />
              </Field>
              {draft.type === "service" ? (
                <Field label="Service price" hint="Optional. Pre-fills the POS rate and stays editable after this service is used on a document.">
                  <Input value={draft.servicePrice} inputMode="decimal" onChange={(event) => setDraft({ ...draft, servicePrice: event.target.value })} />
                </Field>
              ) : product?.nextLotMrp != null ? (
                <p className="text-[12.5px] text-ink-muted">Next lot MRP (per base unit) <span className="tabular-nums text-ink">{formatRate(product.nextLotMrp)}</span></p>
              ) : null}
              <Field label="GST slab">
                <div className="flex flex-wrap gap-1.5">
                  {GST_SLABS.map((slab) => (
                    <button key={slab} type="button" onClick={() => setDraft({ ...draft, gstPercent: slab })} className={`rounded-lg border px-3 py-1.5 text-[13px] tabular-nums ${draft.gstPercent === slab ? "border-brand bg-brand text-white" : "border-control-border bg-white"}`}>{slab}%</button>
                  ))}
                </div>
              </Field>
            </Card>
            <Card className="space-y-3 p-5">
              <h2 className="text-[14px] font-semibold">Base unit and derived packs</h2>
              <p className="text-[12px] text-ink-muted">Stock is stored in the base unit. A document line moves stock by quantity times the pack factor.</p>
              <Field label="Base unit" hint={locked ? "Locked after document use" : undefined}>
                <Select disabled={locked} value={draft.unitId} onChange={(event) => setDraft({ ...draft, unitId: event.target.value })}>
                  <option value="">Select unit</option>
                  {bases.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.code})</option>)}
                </Select>
              </Field>
              {draft.type === "physical" && draft.unitId ? (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[12px] font-medium text-ink-secondary">Derived pack units ({base?.code ?? "base"})</span>
                    <button type="button" disabled={billingReadOnly} className="text-[12px] font-medium text-brand hover:underline disabled:cursor-not-allowed disabled:text-ink-muted disabled:no-underline" onClick={() => setAddingPack((open) => !open)}>+ New pack unit</button>
                  </div>
                  {addingPack ? (
                    <div className="mb-3 grid gap-2 rounded-lg border border-control-border bg-surface-subtle p-3 sm:grid-cols-12">
                      <Input className="sm:col-span-5" placeholder="Pack name" value={packName} onChange={(event) => setPackName(event.target.value)} />
                      <Input className="font-mono-code uppercase sm:col-span-3" placeholder="Code" value={packCode} onChange={(event) => setPackCode(event.target.value.toUpperCase())} />
                      <Input className="sm:col-span-2" placeholder="Factor" inputMode="decimal" value={packFactor} onChange={(event) => setPackFactor(event.target.value)} />
                      <Button variant="primary" className="sm:col-span-2" disabled={billingReadOnly || addPack.isPending} onClick={() => addPack.mutate()}>Add</Button>
                    </div>
                  ) : null}
                  <div className="overflow-hidden rounded-lg border border-border">
                    <table className="w-full text-left text-[12.5px]">
                      <thead className="bg-surface-subtle text-[11px] font-medium uppercase tracking-[0.04em] text-ink-secondary">
                        <tr>
                          <th className="px-3 py-2">Unit name</th>
                          <th className="px-3 py-2">Code</th>
                          <th className="px-3 py-2 text-right">Factor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {packs.length === 0 ? <tr><td colSpan={3} className="px-3 py-3 text-ink-muted">No pack units for this base yet.</td></tr> : packs.map((unit) => (
                          <tr key={unit.id}>
                            <td className="px-3 py-2">{unit.name}{unit.isActive ? "" : " · inactive"}</td>
                            <td className="px-3 py-2"><Mono>{unit.code}</Mono></td>
                            <td className="px-3 py-2 text-right tabular-nums">{unit.factor} {base?.code}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </Card>
            {draft.type === "physical" ? (
              <Card className="space-y-3 p-5">
                <h2 className="text-[14px] font-semibold">Lot tracking</h2>
                <div className="flex flex-wrap gap-x-5 gap-y-3">
                  <Switch checked={draft.trackBatch} disabled={locked && !product?.trackBatch} onChange={(trackBatch) => setDraft({ ...draft, trackBatch })} label="Track batch" />
                  <Switch checked={draft.trackExpiry} disabled={locked && !product?.trackExpiry} onChange={(trackExpiry) => setDraft({ ...draft, trackExpiry })} label="Track expiry" />
                </div>
                {locked && (product?.trackBatch || product?.trackExpiry) ? <p className="text-[12px] text-draft">Turning tracking off is allowed. Turning it on is locked after document use.</p> : null}
              </Card>
            ) : null}
          </div>
          <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-4">
            <Card className="space-y-2.5 p-4">
              <h2 className="text-[13px] font-semibold">Document behaviour</h2>
              {behaviourRows(draft, base).map(([label, value]) => (
                <div key={label} className="border-b border-border pb-2 last:border-0 last:pb-0">
                  <div className="text-[11px] font-medium uppercase tracking-[0.04em] text-ink-muted">{label}</div>
                  <div className="text-[12.5px] text-ink">{value}</div>
                </div>
              ))}
            </Card>
            {product && draft.type === "physical" ? <StockLotsRail product={product} unitCode={base?.code ?? ""} /> : null}
            <Card className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[13px] font-semibold">Catalog status</h2>
                  <p className="mt-0.5 text-[11.5px] text-ink-muted">{draft.isActive ? "Visible in POS and purchase search" : "Archived — hidden from new documents"}</p>
                </div>
                {!isNew ? <Switch checked={draft.isActive} disabled={billingReadOnly} onChange={(isActive) => setDraft({ ...draft, isActive })} /> : null}
              </div>
              {!isNew ? <p className="border-t border-border pt-2 text-[11.5px] text-ink-secondary">Used on documents: {product?.usedOnDocs ? "yes" : "no"}. Masters are deactivated, never deleted.</p> : null}
            </Card>
          </aside>
        </div>
      </PageBody>
    </>
  );
}

function behaviourRows(draft: Draft, base: Unit | undefined): Array<[string, string]> {
  if (draft.type === "service") {
    return [
      ["Stock ledger", "No lots and no stock movement"],
      ["Sale tax", `Product default (${draft.gstPercent}%), overridable`],
      ["Code", `SAC ${draft.hsn || "—"}`],
    ];
  }
  const unit = base ? `${base.name} (${base.code})` : "the base unit";
  return [
    ["Stock unit", `Stored in ${unit}. Packs convert on the line.`],
    ["Sale allocation", draft.trackBatch ? "Cashier picks the lot. Nearest expiry is suggested." : "Automatic FIFO by nearest expiry, then the oldest lot."],
    ["Expiry", draft.trackExpiry ? "Expired lots are blocked on the POS and at post." : "No expiry date is required."],
  ];
}

function StockLotsRail({ product, unitCode }: { product: Product; unitCode: string }) {
  const { companyId } = useShop();
  const lots = useQuery({
    queryKey: ["lots", companyId, product.id, "rail"],
    queryFn: () => listLots(companyId, { productId: product.id, limit: 20, offset: 0 }),
  });
  const rows = lots.data?.items ?? [];
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-[13px] font-semibold">Stock lots</h2>
        <span className="text-[12px] font-semibold tabular-nums text-brand">{formatQty(product.qtyOnHand ?? 0)} {unitCode}</span>
      </div>
      <div className="max-h-[260px] divide-y divide-border overflow-y-auto">
        {lots.isLoading ? <div className="px-4 py-3 text-[12px] text-ink-muted">Loading lots</div> : null}
        {lots.isFetched && rows.length === 0 ? <div className="px-4 py-4 text-center text-[12px] text-ink-muted">No stock lots yet. Add them from Opening Stock or a purchase bill.</div> : null}
        {rows.map((lot) => <LotRailRow key={lot.id} lot={lot} unitCode={unitCode} />)}
      </div>
    </Card>
  );
}

function LotRailRow({ lot, unitCode }: { lot: LotStock; unitCode: string }) {
  const expired = lot.expiryStatus === "expired";
  return (
    <div className={`flex items-center justify-between gap-2 px-4 py-2.5 ${expired ? "bg-danger-bg" : ""}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <Mono>{lot.batchNo || "Unbatched"}</Mono>
          {expired ? <Badge tone="danger" chip>Expired</Badge> : null}
        </div>
        <div className="mt-0.5 text-[11px] text-ink-secondary">{lot.expiryDate ? formatDateShort(lot.expiryDate) : "No expiry"} · {formatINR(lot.unitCost)} · MRP {formatRate(lot.mrp)}</div>
      </div>
      <div className="text-right">
        <div className={`text-[12.5px] font-semibold tabular-nums ${expired ? "text-danger line-through" : ""}`}>{formatQty(lot.qtyOnHand)} {unitCode}</div>
        <div className="font-mono-code text-[10.5px] text-ink-muted">GST {lot.gstPercent}%</div>
      </div>
    </div>
  );
}

function ProductActiveButton({ product }: { product: Product }) {
  const { companyId, company } = useShop();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => updateProduct(companyId, product.id, { isActive: !product.isActive }),
    onSuccess: async () => {
      pushToast("success", product.isActive ? "Product archived" : "Product restored");
      await queryClient.invalidateQueries({ queryKey: ["products", companyId] });
    },
    onError: (error) => pushToast("error", errorText(error)),
  });
  return <Button size="sm" disabled={company.billing.readOnly || mutation.isPending} onClick={() => mutation.mutate()}>{product.isActive ? "Archive" : "Restore"}</Button>;
}
