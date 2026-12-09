import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { listLots, listStock } from "../../api/stock";
import { errorText } from "../../api/http";
import { PageBody, PageHeader } from "../../components/layout/shell";
import { Badge, Card, DataTable, ErrorBanner, Input, Pagination, SegmentedControl, Select } from "../../components/ui/ui";
import { formatDateShort, formatINR, formatQty, formatRate, todayISO } from "../../lib/format";
import { useShop } from "../../lib/shop-context";
import { useDebounced } from "../../lib/use-debounced";
import { DocNo, Mono, SearchBox, StatusBadge } from "../widgets";

const EXPIRY_FILTERS = ["expired", "expiring_soon", "valid"];

// Deep links: /stock?tab=lots&expiryStatus=expired (used by dashboard lot alerts).
export function StockExplorerPage() {
  const [params, setParams] = useSearchParams();
  const tab: "product" | "lot" = params.get("tab") === "lots" ? "lot" : "product";
  const expiryParam = params.get("expiryStatus") ?? "";
  const initialExpiry = EXPIRY_FILTERS.includes(expiryParam) ? expiryParam : "";
  function setTab(next: "product" | "lot") {
    setParams(next === "lot" ? { tab: "lots" } : {});
  }
  return (
    <>
      <PageHeader title="Stock & Lots" actions={<SegmentedControl value={tab} onChange={setTab} options={[{ value: "product", label: "By product" }, { value: "lot", label: "By lot" }]} />} />
      <PageBody>{tab === "product" ? <ByProduct /> : <ByLot key={params.toString()} initialExpiry={initialExpiry} />}</PageBody>
    </>
  );
}

function ByProduct() {
  const { companyId } = useShop();
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [inStock, setInStock] = useState("");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ["stock", companyId, debounced, inStock, limit, offset],
    queryFn: () => listStock(companyId, { search: debounced, inStock: inStock || undefined, limit, offset }),
  });
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2.5 border-b border-[#ECEBE5] bg-[#FAF9F6]/70 p-3.5">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setOffset(0); }} placeholder="Search product or SKU" />
        <Select className="w-auto" value={inStock} onChange={(event) => { setInStock(event.target.value); setOffset(0); }}>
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
      <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => { setLimit(nextLimit); setOffset(nextOffset); }} />
      {query.isError ? <div className="p-4"><ErrorBanner message={errorText(query.error)} /></div> : null}
    </Card>
  );
}

function ByLot({ initialExpiry }: { initialExpiry: string }) {
  const { companyId } = useShop();
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [inStock, setInStock] = useState("true");
  const [expiry, setExpiry] = useState(initialExpiry);
  const [sellableOn, setSellableOn] = useState("");
  const [limit, setLimit] = useState(25);
  const [offset, setOffset] = useState(0);
  const query = useQuery({
    queryKey: ["lots", companyId, debounced, inStock, expiry, sellableOn, limit, offset],
    queryFn: () => listLots(companyId, { search: debounced, inStock: inStock || undefined, expiryStatus: expiry || undefined, sellableOn: sellableOn || undefined, asOfDate: todayISO(), limit, offset }),
  });
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap gap-2.5 border-b border-[#ECEBE5] bg-[#FAF9F6]/70 p-3.5">
        <SearchBox value={search} onChange={(value) => { setSearch(value); setOffset(0); }} placeholder="Search product, SKU, or batch" />
        <Select className="w-auto" value={inStock} onChange={(event) => { setInStock(event.target.value); setOffset(0); }}>
          <option value="">Qty: Any</option>
          <option value="true">In stock</option>
          <option value="false">Empty</option>
        </Select>
        <Select className="w-auto" value={expiry} onChange={(event) => { setExpiry(event.target.value); setOffset(0); }}>
          <option value="">Expiry: Any</option>
          <option value="expired">Expired</option>
          <option value="expiring_soon">Expiring soon</option>
          <option value="valid">Valid</option>
        </Select>
        <Input className="w-auto" type="date" value={sellableOn} onChange={(event) => { setSellableOn(event.target.value); setOffset(0); }} />
      </div>
      <DataTable
        columns={[
          { key: "product", header: "Product", render: (row) => <div className="font-medium">{row.productName}<div><Mono>{row.sku}</Mono></div></div> },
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
      <Pagination total={query.data?.total ?? 0} limit={limit} offset={offset} onChange={({ limit: nextLimit, offset: nextOffset }) => { setLimit(nextLimit); setOffset(nextOffset); }} />
    </Card>
  );
}
