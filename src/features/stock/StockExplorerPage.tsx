import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { listLots, listStock } from "../../api/stock";
import { errorText } from "../../api/http";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Badge, Card, DataTable, ErrorBanner, Input, Pagination, SegmentedControl, Select } from "../../components/ui/ui";
import { formatDateShort, formatINR, formatQty, formatRate, todayISO } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { useDebounced } from "../../lib/use-debounced";
import { useUrlFilters } from "../../lib/use-url-filters";
import { DocNo, Mono, SearchBox, StatusBadge } from "../widgets";

const EXPIRY_FILTERS = ["expired", "expiring_soon", "valid"];
const PRODUCT_STOCK_DEFAULTS = { inStock: "", limit: 25, offset: 0 };
const LOT_STOCK_DEFAULTS = { tab: "lots", inStock: "true", limit: 25, offset: 0 };

// Deep links: /stock?tab=lots&expiryStatus=expired (used by dashboard lot alerts).
export function StockExplorerPage() {
  const [params, setParams] = useSearchParams();
  const tab: "product" | "lot" = params.get("tab") === "lots" ? "lot" : "product";
  function setTab(next: "product" | "lot") {
    setParams(next === "lot" ? { tab: "lots" } : {}, { replace: true });
  }
  return (
    <>
      <PageHeader title="Stock & Lots" actions={<SegmentedControl value={tab} onChange={setTab} options={[{ value: "product", label: "By product" }, { value: "lot", label: "By lot" }]} />} />
      <PageBody>{tab === "product" ? <ByProduct /> : <ByLot />}</PageBody>
    </>
  );
}

function ByProduct() {
  const { companyId } = useShop();
  const filters = useUrlFilters();
  const search = filters.get("search");
  const debounced = useDebounced(search);
  const inStock = filters.get("inStock");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const query = useQuery({
    queryKey: ["stock", companyId, debounced, inStock, limit, offset],
    queryFn: () => listStock(companyId, { search: debounced, inStock: inStock || undefined, limit, offset }),
  });
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2.5 border-b border-[#ECEBE5] bg-[#FAF9F6]/70 p-3.5">
        <SearchBox value={search} onChange={(value) => filters.patch({ search: value, offset: 0 }, PRODUCT_STOCK_DEFAULTS)} placeholder="Search product or SKU" />
        <Select className="w-auto" value={inStock} onChange={(event) => filters.patch({ inStock: event.target.value, offset: 0 }, PRODUCT_STOCK_DEFAULTS)}>
          <option value="">Stock: Any</option>
          <option value="true">In stock</option>
          <option value="false">Zero stock</option>
        </Select>
      </div>
      <DataTable
        columns={[
          { key: "name", header: "Product", render: (row) => <div><Link className="font-medium hover:underline" to={`/products/${row.productId}`}>{row.name}</Link><div><Mono>{row.sku}</Mono></div></div> },
          { key: "unit", header: "Unit", render: (row) => row.unitName },
          { key: "qty", header: "On hand", align: "right" as const, render: (row) => formatQty(row.qtyOnHand) },
          { key: "lots", header: "Lots", align: "right" as const, render: (row) => row.lotCount },
          { key: "status", header: "Status", render: (row) => <StatusBadge status={row.isActive ? "active" : "inactive"} /> },
        ]}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.productId}
        loading={query.isLoading}
        empty={<div>No stock rows</div>}
      />
      <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, PRODUCT_STOCK_DEFAULTS)} />
      {query.isError ? <div className="p-4"><ErrorBanner message={errorText(query.error)} /></div> : null}
    </Card>
  );
}

function ByLot() {
  const { companyId } = useShop();
  const filters = useUrlFilters();
  const search = filters.get("search");
  const debounced = useDebounced(search);
  const rawInStock = filters.params.get("inStock");
  const inStock = rawInStock === null ? "true" : rawInStock === "all" ? "" : rawInStock;
  const rawExpiry = filters.get("expiryStatus");
  const expiry = EXPIRY_FILTERS.includes(rawExpiry) ? rawExpiry : "";
  const sellableOn = filters.get("sellableOn");
  const limit = filters.getNumber("limit", 25);
  const offset = filters.getNumber("offset", 0);
  const query = useQuery({
    queryKey: ["lots", companyId, debounced, inStock, expiry, sellableOn, limit, offset],
    queryFn: () => listLots(companyId, { search: debounced, inStock: inStock || undefined, expiryStatus: expiry || undefined, sellableOn: sellableOn || undefined, asOfDate: todayISO(), limit, offset }),
  });
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2.5 border-b border-[#ECEBE5] bg-[#FAF9F6]/70 p-3.5">
        <SearchBox value={search} onChange={(value) => filters.patch({ search: value, offset: 0 }, LOT_STOCK_DEFAULTS)} placeholder="Search product, SKU, or batch" />
        <Select className="w-auto" value={inStock} onChange={(event) => filters.patch({ inStock: event.target.value || "all", offset: 0 }, LOT_STOCK_DEFAULTS)}>
          <option value="">Qty: Any</option>
          <option value="true">In stock</option>
          <option value="false">Empty</option>
        </Select>
        <Select className="w-auto" value={expiry} onChange={(event) => filters.patch({ expiryStatus: event.target.value, offset: 0 }, LOT_STOCK_DEFAULTS)}>
          <option value="">Expiry: Any</option>
          <option value="expired">Expired</option>
          <option value="expiring_soon">Expiring soon</option>
          <option value="valid">Valid</option>
        </Select>
        <Input className="w-auto" type="date" value={sellableOn} onChange={(event) => filters.patch({ sellableOn: event.target.value, offset: 0 }, LOT_STOCK_DEFAULTS)} />
      </div>
      <DataTable
        columns={[
          { key: "product", header: "Product", render: (row) => <div className="font-medium"><Link className="hover:underline" to={`/products/${row.productId}`}>{row.productName}</Link><div><Mono>{row.sku}</Mono></div></div> },
          { key: "batch", header: "Batch", render: (row) => <Mono>{row.batchNo || "—"}</Mono> },
          { key: "expiry", header: "Expiry", render: (row) => formatDateShort(row.expiryDate) },
          { key: "status", header: "Status", render: (row) => <Badge tone={row.expiryStatus === "expired" ? "danger" : row.expiryStatus === "expiring_soon" ? "draft" : "posted"}>{row.expiryStatus.replaceAll("_", " ")}</Badge> },
          { key: "qty", header: "Qty", align: "right" as const, render: (row) => `${formatQty(row.qtyOnHand)} ${row.unitName}` },
          { key: "cost", header: "Unit cost", align: "right" as const, render: (row) => formatINR(row.unitCost) },
          { key: "mrp", header: "MRP", align: "right" as const, render: (row) => <span className="tabular-nums">{formatRate(row.mrp)}</span> },
          { key: "source", header: "Source", render: (row) => <DocNo docNo={row.sourceDocNo} href={row.sourceType === "purchase_bill" ? `/purchases/${row.sourceId}` : `/opening-stocks/${row.sourceId}`} /> },
        ]}
        rows={query.data?.items ?? []}
        rowKey={(row) => row.id}
        loading={query.isLoading}
        empty={<div>No lots</div>}
      />
      <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => filters.patch({ limit: nextLimit, offset: nextOffset }, LOT_STOCK_DEFAULTS)} />
    </Card>
  );
}
