import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getCustomerBalance } from "../../api/balances";
import { ApiError, errorText } from "../../api/http";
import { getCustomer, listCustomers } from "../../api/parties";
import { getProduct, listProducts } from "../../api/products";
import { createSaleInvoice, deleteSaleInvoice, getSaleInvoice, postSaleInvoice, updateSaleInvoice, type SaleLineInput } from "../../api/sales";
import { listStaff } from "../../api/staff";
import { listLots } from "../../api/stock";
import type { LotStock, Party, PayMode, Product, TaxMode } from "../../api/types";
import { listUnits } from "../../api/units";
import { printHref } from "../../components/layout/nav";
import { Badge, Button, ErrorBanner, Input, Modal, Select } from "../../components/ui/ui";
import { GST_SLABS, previewTax, supplyTypeFor } from "../../lib/gst";
import { formatINR, formatQty, formatRate, moneyNumber, qtyNumber, roundHalfAway, todayISO } from "../../lib/format";
import { emptyPaymentDetails, paymentDetailsPayload, rowPaymentError, type PaymentDetailFields } from "../../lib/payment-details";
import { useShop } from "../../lib/shop-context";
import { pushToast } from "../../lib/toast-bus";
import { canGoBack } from "../../lib/use-url-filters";
import { PaymentDetailInputs } from "../payment-fields";
import { ProductSearch } from "../pickers";

type EditorLine = {
  key: string;
  product: Product;
  unitId: string;
  qty: string;
  rate: string;
  rateTouched: boolean;
  discount: string;
  gstPercent: number;
  gstOverridden: boolean;
  lotId: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  unitCost: number | null;
  unitMrp: number | null;
};

type ReceiptRow = { key: string; mode: PayMode; amount: string } & PaymentDetailFields;

export function SalesPosPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { company, companyId } = useShop();
  const queryClient = useQueryClient();
  const invoice = useQuery({ queryKey: ["sale", companyId, id], queryFn: () => getSaleInvoice(companyId, id!), enabled: Boolean(id) });
  const customers = useQuery({ queryKey: ["customer", companyId, "pos"], queryFn: () => listCustomers(companyId, { isActive: "true", limit: 50, offset: 0 }) });
  const staff = useQuery({ queryKey: ["staff", companyId, "active"], queryFn: () => listStaff(companyId, { isActive: "true", limit: 50, offset: 0 }) });
  const units = useQuery({ queryKey: ["units", companyId], queryFn: () => listUnits(companyId) });
  const shelf = useQuery({ queryKey: ["products", companyId, "shelf"], queryFn: () => listProducts(companyId, { isActive: "true", limit: 12, offset: 0 }) });
  const savedCustomer = useQuery({
    queryKey: ["customer", companyId, invoice.data?.customerId],
    queryFn: () => getCustomer(companyId, invoice.data!.customerId),
    enabled: Boolean(invoice.data?.customerId),
  });
  const cash = customers.data?.items.find((party) => party.isCash);
  const [customer, setCustomer] = useState<Party | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [saleType, setSaleType] = useState<"retail" | "wholesale">("retail");
  const [taxMode, setTaxMode] = useState<TaxMode>(company.retailTaxMode);
  const [taxTouched, setTaxTouched] = useState(false);
  const [docDate, setDocDate] = useState(todayISO());
  const [note, setNote] = useState("");
  const [credit, setCredit] = useState("0");
  const [billDiscount, setBillDiscount] = useState("0");
  const [discountMode, setDiscountMode] = useState<"inr" | "pct">("inr");
  const [discountPct, setDiscountPct] = useState("");
  const [lines, setLines] = useState<EditorLine[]>([]);
  const [receipts, setReceipts] = useState<ReceiptRow[]>(blankReceipts);
  const [loaded, setLoaded] = useState("");
  const [baseline, setBaseline] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resave, setResave] = useState(false);
  const [lotFor, setLotFor] = useState<{ product: Product; lineKey: string | null } | null>(null);
  const [shelfOpen, setShelfOpen] = useState(true);
  const [posted, setPosted] = useState<{ id: string; docNo: string | null } | null>(null);

  useEffect(() => {
    if (!customer && cash && !id) setCustomer(cash);
  }, [cash, customer, id]);

  useEffect(() => {
    if (!invoice.data || loaded === invoice.data.id || !units.data) return;
    if (invoice.data.customerId && savedCustomer.isLoading) return;
    let cancelled = false;
    void Promise.all(invoice.data.lines.map((line) => getProduct(companyId, line.productId))).then((products) => {
      if (cancelled || !invoice.data) return;
      const party = savedCustomer.data ?? customers.data?.items.find((item) => item.id === invoice.data.customerId) ?? {
        id: invoice.data.customerId,
        name: invoice.data.customerName,
        phone: "",
        address: "",
        stateCode: null,
        stateName: null,
        gstin: null,
        isActive: true,
        createdAt: "",
        updatedAt: "",
      };
      const nextLines = invoice.data.lines.map((line) => {
        const product = products.find((item) => item.id === line.productId)!;
        const unit = units.data.find((item) => (item.id === product.unitId || item.baseUnitId === product.unitId) && item.name === line.unitName && Number(item.factor) === Number(line.factor))
          ?? units.data.find((item) => item.id === product.unitId);
        return {
          key: line.id,
          product,
          unitId: unit?.id ?? product.unitId,
          qty: String(line.qty),
          rate: String(line.rate),
          rateTouched: true,
          discount: String(line.discountAmount),
          gstPercent: line.gstPercent,
          gstOverridden: line.gstPercent !== product.gstPercent,
          lotId: product.trackBatch ? line.lotId ?? null : null,
          batchNo: line.batchNo ?? null,
          expiryDate: line.expiryDate ?? null,
          unitCost: null,
          unitMrp: line.mrp == null ? null : line.mrp / (line.factor || 1),
        };
      });
      const nextReceipts = blankReceipts();
      for (const receipt of invoice.data.receipts) {
        const slot = nextReceipts.find((row) => row.mode === receipt.mode);
        if (!slot) continue;
        slot.amount = String(Number(slot.amount || 0) + receipt.amount);
        if (!slot.referenceNo && receipt.referenceNo) slot.referenceNo = receipt.referenceNo;
        if (!slot.upiId && receipt.upiId) slot.upiId = receipt.upiId;
        if (!slot.cardLast4 && receipt.cardLast4) slot.cardLast4 = receipt.cardLast4;
        if (!slot.cardNetwork && receipt.cardNetwork) slot.cardNetwork = receipt.cardNetwork;
      }
      const expectedTax = invoice.data.saleType === "wholesale" ? company.wholesaleTaxMode : company.retailTaxMode;
      setCustomer(party);
      setStaffId(invoice.data.staffId);
      setSaleType(invoice.data.saleType);
      setTaxMode(invoice.data.taxMode);
      setTaxTouched(invoice.data.taxMode !== expectedTax);
      setDocDate(invoice.data.docDate);
      setNote(invoice.data.note);
      setCredit(String(invoice.data.creditToApply));
      setBillDiscount(moneyNumber(invoice.data.discountAmount ?? 0).toFixed(2));
      setDiscountMode("inr");
      setLines(nextLines);
      setReceipts(nextReceipts);
      setBaseline(draftKey({
        customerId: party.id,
        staffId: invoice.data.staffId,
        saleType: invoice.data.saleType,
        taxMode: invoice.data.taxMode,
        docDate: invoice.data.docDate,
        note: invoice.data.note,
        credit: String(invoice.data.creditToApply),
        billDiscount: moneyNumber(invoice.data.discountAmount ?? 0).toFixed(2),
        lines: nextLines,
        receipts: nextReceipts,
      }));
      setLoaded(invoice.data.id);
    });
    return () => {
      cancelled = true;
    };
  }, [invoice.data, loaded, units.data, customers.data, savedCustomer.data, savedCustomer.isLoading, companyId, company.retailTaxMode, company.wholesaleTaxMode]);

  const ledger = useQuery({
    queryKey: ["customer-ledger", companyId, customer?.id, docDate],
    queryFn: () => getCustomerBalance(companyId, customer!.id, { asOfDate: docDate }),
    enabled: Boolean(customer),
  });
  const creditCap = customer?.isCash ? ledger.data?.sameDayCreditAvailable ?? 0 : ledger.data?.unappliedCredit ?? 0;
  const supply = supplyTypeFor(company.stateCode, customer?.stateCode);
  const lineInputs = lines.map((line) => ({ qty: Number(line.qty) || 0, rate: Number(line.rate) || 0, discountAmount: Number(line.discount) || 0, gstPercent: line.gstPercent }));
  const subtotal = previewTax(lineInputs, taxMode, supply, 0).subtotalAfterLineDiscount;
  const discountRaw = discountMode === "pct" ? discountPct : billDiscount;
  const discountParsed = parsedBillDiscount(discountRaw);
  const rupeeDiscount = discountParsed.invalid ? 0 : discountMode === "pct" ? moneyNumber((subtotal * discountParsed.value) / 100) : moneyNumber(discountParsed.value);
  const preview = previewTax(lineInputs, taxMode, supply, rupeeDiscount);
  const sentDiscount = rupeeDiscount.toFixed(2);
  const receiptTotal = receipts.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const creditValue = moneyNumber(Number(credit) || 0);
  const settled = Math.abs(receiptTotal + creditValue - preview.grandTotal) < 0.02;
  const balanceDue = Math.max(0, moneyNumber(preview.grandTotal - receiptTotal - creditValue));
  const overpaid = Boolean(customer && !customer.isCash) && receiptTotal + creditValue - preview.grandTotal > 0.02;
  const creditOver = creditValue - creditCap > 0.001;
  const staffInactive = Boolean(staffId && staff.data && !staff.data.items.some((member) => member.id === staffId));
  const postedView = invoice.data?.status === "posted" || Boolean(posted);
  const readOnly = postedView || company.billing.readOnly;
  const hasPhysical = lines.some((line) => line.product.type === "physical");
  const hasService = lines.some((line) => line.product.type === "service");
  const mixedBlocked = company.separateServiceSeries && hasPhysical && hasService;
  const seriesBadge = company.separateServiceSeries && lines.length > 0 && !mixedBlocked ? (hasService ? "Service series" : "Goods series") : null;
  const dirty = draftKey({ customerId: customer?.id ?? "", staffId, saleType, taxMode, docDate, note, credit, billDiscount: sentDiscount, lines, receipts }) !== (baseline ?? draftKey({
    customerId: cash?.id ?? "",
    staffId: null,
    saleType: "retail",
    taxMode: company.retailTaxMode,
    docDate: todayISO(),
    note: "",
    credit: "0",
    billDiscount: "0.00",
    lines: [],
    receipts: blankReceipts(),
  }));

  function factorFor(unitId: string) {
    return (units.data ?? []).find((unit) => unit.id === unitId)?.factor ?? 1;
  }

  function applyTaxMode(nextMode: TaxMode) {
    setTaxMode(nextMode);
    setLines((current) =>
      current.map((line) =>
        line.product.type === "physical" && !line.rateTouched
          ? { ...line, rate: defaultPhysicalRate(line.unitMrp, factorFor(line.unitId), nextMode) }
          : line,
      ),
    );
  }

  function changeSaleType(next: "retail" | "wholesale") {
    setSaleType(next);
    if (!taxTouched) applyTaxMode(next === "wholesale" ? company.wholesaleTaxMode : company.retailTaxMode);
  }

  function refuseOpposite(product: Product) {
    if (!company.separateServiceSeries || lines.length === 0) return false;
    if (!lines.some((line) => line.product.type !== product.type)) return false;
    pushToast("warning", "Separate service series is on — put physical products and services on separate invoices.");
    return true;
  }

  function addProduct(product: Product) {
    if (refuseOpposite(product)) return;
    if (product.trackBatch) {
      setLotFor({ product, lineKey: null });
      return;
    }
    const unitMrp = product.type === "physical" ? product.nextLotMrp : null;
    const initialRate = product.type === "service"
      ? (product.servicePrice != null ? moneyNumber(product.servicePrice).toFixed(2) : "")
      : defaultPhysicalRate(unitMrp, 1, taxMode);
    setLines((current) => [
      ...current,
      { key: crypto.randomUUID(), product, unitId: product.unitId, qty: "1", rate: initialRate, rateTouched: false, discount: "0", gstPercent: product.gstPercent, gstOverridden: false, lotId: null, batchNo: null, expiryDate: null, unitCost: null, unitMrp },
    ]);
  }

  function addLot(product: Product, lot: LotStock, lineKey: string | null) {
    if (!lineKey && refuseOpposite(product)) return;
    const next = {
      unitId: product.unitId,
      gstPercent: lot.gstPercent,
      gstOverridden: lot.gstPercent !== product.gstPercent,
      lotId: lot.id,
      batchNo: lot.batchNo,
      expiryDate: lot.expiryDate,
      unitCost: lot.unitCost,
      unitMrp: lot.mrp,
    };
    const nextRate = defaultPhysicalRate(lot.mrp, 1, taxMode);
    setLines((current) => {
      if (lineKey && current.some((line) => line.key === lineKey)) {
        return current.map((line) =>
          line.key === lineKey ? { ...line, ...next, rate: line.rateTouched ? line.rate : nextRate } : line,
        );
      }
      return [...current, { key: crypto.randomUUID(), product, qty: "1", rate: nextRate, rateTouched: false, discount: "0", ...next }];
    });
    setLotFor(null);
  }

  function linePayload(): SaleLineInput[] {
    return lines.map((line) => {
      const body: SaleLineInput = {
        productId: line.product.id,
        unitId: line.unitId,
        qty: qtyNumber(Number(line.qty)),
        rate: moneyNumber(Number(line.rate) || 0),
      };
      const discount = moneyNumber(Number(line.discount) || 0);
      if (discount > 0) body.discountAmount = discount;
      if (line.gstOverridden) body.gstPercent = line.gstPercent;
      if (line.product.trackBatch && line.lotId) body.lotId = line.lotId;
      return body;
    });
  }

  async function persistDraft() {
    if (!customer) throw new Error("Choose a customer");
    if (lines.length === 0) throw new Error("Add a product");
    if (company.separateServiceSeries && lines.some((line) => line.product.type === "physical") && lines.some((line) => line.product.type === "service")) {
      throw new Error("Separate service series is on — put physical products and services on separate invoices.");
    }
    if (creditOver) throw new Error(`Credit cannot exceed ${formatINR(creditCap)}`);
    if (discountParsed.invalid) throw new Error("Bill discount cannot be negative");
    if (preview.billDiscountOver) throw new Error(`Bill discount cannot exceed ${formatINR(preview.subtotalAfterLineDiscount)}`);
    const receiptError = receipts.map((row) => rowPaymentError(row.mode, row, row.amount)).find((message) => message);
    if (receiptError) throw new Error(receiptError);
    const body = {
      customerId: customer.id,
      staffId,
      docDate,
      saleType,
      taxMode,
      note: note.trim(),
      discountAmount: rupeeDiscount,
      creditToApply: creditValue,
      lines: linePayload(),
      receipts: receipts.filter((row) => Number(row.amount) > 0).map((row) => ({ mode: row.mode, amount: moneyNumber(Number(row.amount)), docDate, ...paymentDetailsPayload(row.mode, row) })),
    };
    return id ? updateSaleInvoice(companyId, id, body) : createSaleInvoice(companyId, body);
  }

  const save = useMutation({
    mutationFn: persistDraft,
    onSuccess: async (saved) => {
      pushToast("success", saved.lines.length > lines.length ? "Draft saved. Lots were allocated — review the lines." : "Draft saved");
      setLoaded("");
      await queryClient.invalidateQueries({ queryKey: ["sale", companyId, saved.id] });
      if (!id) navigate(`/sales/${saved.id}/edit`, { replace: true });
    },
    onError: (err) => setError(errorText(err)),
  });

  const remove = useMutation({
    mutationFn: () => deleteSaleInvoice(companyId, id!),
    onSuccess: () => navigate("/sales"),
    onError: (err) => setError(errorText(err)),
  });

  const post = useMutation({
    mutationFn: async () => {
      let targetId = id;
      let createdId: string | null = null;
      try {
        if (!id || dirty) {
          const saved = await persistDraft();
          createdId = saved.id;
          if (saved.lines.length !== lines.length) {
            setLoaded("");
            await queryClient.invalidateQueries({ queryKey: ["sale", companyId, saved.id] });
            if (!id) navigate(`/sales/${saved.id}/edit`, { replace: true });
            return { split: true as const, doc: saved };
          }
          targetId = saved.id;
        }
        return { split: false as const, doc: await postSaleInvoice(companyId, targetId!) };
      } catch (err) {
        if (!id && createdId) {
          setLoaded("");
          await queryClient.invalidateQueries({ queryKey: ["sale", companyId, createdId] });
          navigate(`/sales/${createdId}/edit`, { replace: true });
        }
        throw err;
      }
    },
    onSuccess: (result) => {
      if (result.split) {
        pushToast("success", "Draft saved. Lots were allocated — review the lines before posting.");
        return;
      }
      setPosted({ id: result.doc.id, docNo: result.doc.docNo });
      pushToast("success", "Invoice posted");
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 400 && err.messages.some((message) => message.includes("save the draft again"))) setResave(true);
      else setError(errorText(err));
    },
  });

  const receiptDetailError = receipts.map((row) => rowPaymentError(row.mode, row, row.amount)).find((message) => message) ?? null;
  const cashBlocked = Boolean(customer?.isCash) && !settled;
  const postBlocked = readOnly || post.isPending || cashBlocked || staffInactive || overpaid || creditOver || discountParsed.invalid || preview.billDiscountOver || Boolean(receiptDetailError) || lines.length === 0 || !customer || mixedBlocked;
  const postRef = useRef(postBlocked);
  postRef.current = postBlocked;
  const postNow = useRef(post.mutate);
  postNow.current = post.mutate;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "F2") {
        event.preventDefault();
        document.querySelector<HTMLInputElement>("[data-pos-search]")?.focus();
      }
      if (event.key === "F8") {
        event.preventDefault();
        if (readOnly) return;
        const left = Math.max(0, moneyNumber(preview.grandTotal - creditValue - receiptTotal + (Number(receipts.find((row) => row.mode === "cash")?.amount) || 0)));
        setReceipts((rows) => rows.map((row) => (row.mode === "cash" ? { ...row, amount: left.toFixed(2) } : row)));
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        if (!postRef.current) postNow.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview.grandTotal, creditValue, receiptTotal, receipts, readOnly]);

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-[52px] items-center justify-between gap-3 border-b border-border bg-white px-4">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" className="text-[13px] text-ink-secondary hover:text-ink" onClick={() => (canGoBack() ? navigate(-1) : navigate("/sales"))}>← Exit POS</button>
          <div className="truncate text-[13px] font-medium">{company.legalName}</div>
          <span className="hidden font-mono-code text-[11px] text-ink-muted sm:inline">{company.gstin} · {company.stateCode}</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={postedView ? "posted" : "draft"}>{postedView ? `Posted · ${posted?.docNo ?? invoice.data?.docNo ?? ""}` : id ? "Draft saved" : "Draft · Unsaved"}</Badge>
          {seriesBadge ? <Badge tone="info">{seriesBadge}</Badge> : null}
          <Input type="date" className="w-auto" disabled={readOnly} value={docDate} onChange={(event) => setDocDate(event.target.value)} />
          <span className="hidden text-[11.5px] text-ink-muted xl:inline">F2 Search · F8 Exact cash · Ctrl+Enter Post</span>
        </div>
      </header>
      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_416px]">
        <div className="min-w-0 space-y-3 overflow-y-auto p-4">
          <ErrorBanner message={error} />
          {mixedBlocked ? <ErrorBanner message="Separate service series is on — put physical products and services on separate invoices." /> : null}
          <div className="flex flex-wrap items-center gap-2">
            <div className="seg-track flex rounded-lg text-[12px] font-medium">
              {(["retail", "wholesale"] as const).map((value) => (
                <button key={value} type="button" disabled={readOnly} className={`seg-btn rounded-md px-2.5 py-1 capitalize ${saleType === value ? "active" : ""}`} onClick={() => changeSaleType(value)}>{value}</button>
              ))}
            </div>
            <div className="seg-track flex rounded-lg text-[12px] font-medium">
              {(["inclusive", "exclusive"] as const).map((value) => (
                <button key={value} type="button" disabled={readOnly} className={`seg-btn rounded-md px-2.5 py-1 ${taxMode === value ? "active" : ""}`} onClick={() => { setTaxTouched(true); applyTaxMode(value); }}>GST {value}</button>
              ))}
            </div>
            <Select className="w-auto" disabled={readOnly} value={customer?.id ?? ""} onChange={(event) => {
              const next = customers.data?.items.find((item) => item.id === event.target.value) ?? (customer?.id === event.target.value ? customer : null);
              setCustomer(next);
              setCredit("0");
            }}>
              <option value="">Customer</option>
              {customer && !(customers.data?.items ?? []).some((party) => party.id === customer.id) ? <option value={customer.id}>{partyOption(customer)}</option> : null}
              {(customers.data?.items ?? []).map((party) => <option key={party.id} value={party.id}>{partyOption(party)}</option>)}
            </Select>
          </div>
          {!readOnly ? <ProductSearch floating placeholder="Search product (F2)" onPick={addProduct} /> : null}
          <button type="button" className="text-[12px] text-ink-secondary" onClick={() => setShelfOpen((value) => !value)}>{shelfOpen ? "Hide" : "Show"} quick shelf</button>
          {shelfOpen ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
              {(shelf.data?.items ?? []).map((product) => {
                const unit = (units.data ?? []).find((item) => item.id === product.unitId);
                const out = product.type === "physical" && (product.sellableQty ?? 0) <= 0;
                return (
                  <button key={product.id} type="button" disabled={readOnly || out} className="rounded-lg border border-border bg-surface-subtle px-2.5 py-2 text-left disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-subtle disabled:text-ink-muted" onClick={() => addProduct(product)}>
                    <div className="truncate text-[12px] font-medium">{product.name}</div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
                      <span>{product.gstPercent}% GST</span>
                      <span className="font-mono-code text-[10.5px]">{product.type === "service" ? (product.servicePrice == null ? "Service" : formatINR(product.servicePrice)) : `${formatQty(product.sellableQty ?? 0)} ${unit?.code ?? ""}`}{product.trackBatch ? " · B" : ""}</span>
                    </div>
                    {product.type === "physical" && product.nextLotMrp != null ? <div className="mt-0.5 text-[11px] tabular-nums text-ink-secondary">MRP {formatRate(product.nextLotMrp)}</div> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="overflow-x-auto rounded-xl border border-border bg-white">
            <table className="w-full text-left text-[12.5px]">
              <thead className="bg-surface-subtle text-[11px] tracking-[0.04em] text-ink-secondary uppercase">
                <tr>{["Product", "Unit", "Qty", "Rate", "Disc.", "GST", "Total", ""].map((head) => <th key={head} className={`px-2 py-2 ${head === "Total" ? "text-right" : ""}`}>{head}</th>)}</tr>
              </thead>
              <tbody>
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-16 text-center">
                      <div className="text-[14px] font-medium">No items on this invoice yet</div>
                      <p className="mt-1 text-[12.5px] text-ink-secondary">Press F2 to search products or click a tile in the quick shelf above.</p>
                    </td>
                  </tr>
                ) : null}
                {lines.map((line, index) => {
                  const family = (units.data ?? []).filter((unit) => unit.id === line.product.unitId || unit.baseUnitId === line.product.unitId);
                  const factor = family.find((unit) => unit.id === line.unitId)?.factor ?? 1;
                  const expired = Boolean(line.expiryDate && line.expiryDate < docDate);
                  const lineMrp = line.unitMrp == null ? null : roundHalfAway(line.unitMrp * factor, 2);
                  const mrpCap = line.unitMrp == null ? null : roundHalfAway((Number(line.qty) || 0) * factor * line.unitMrp, 2);
                  const overMrp = line.product.type === "physical" && mrpCap != null && (preview.lines[index]?.lineTotal ?? 0) > mrpCap;
                  return (
                    <tr key={line.key} className={`border-t border-border ${expired ? "bg-danger-bg" : ""}`}>
                      <td className="px-2 py-2">
                        <div className="font-medium">{line.product.name}</div>
                        <div className="text-[11px] text-ink-muted">
                          {line.product.type === "service" ? <Badge chip tone="info">Service</Badge> : line.product.trackBatch ? (
                            <button type="button" disabled={readOnly} className="rounded-full border border-control-border bg-white px-2 py-0.5 font-mono-code" onClick={() => setLotFor({ product: line.product, lineKey: line.key })}>{line.batchNo || "Choose lot"}</button>
                          ) : <Badge chip tone="neutral">Auto-FIFO</Badge>}
                          {expired ? <span className="ml-1 text-danger">Expired for this date</span> : null}
                          {line.unitCost !== null ? <span> · cost {formatINR(line.unitCost)}</span> : null}
                          {lineMrp != null ? <span className="tabular-nums"> · MRP {formatINR(lineMrp)}</span> : null}
                          {line.product.type === "service" ? null : <span> · base {formatQty((Number(line.qty) || 0) * factor)}</span>}
                          {overMrp ? <div className="text-danger">Line total is above MRP {formatINR(mrpCap ?? 0)}</div> : null}
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <Select
                          disabled={readOnly}
                          value={line.unitId}
                          onChange={(event) => {
                            const nextUnitId = event.target.value;
                            const nextFactor = family.find((unit) => unit.id === nextUnitId)?.factor ?? 1;
                            setLines((rows) => rows.map((row) =>
                              row.key === line.key
                                ? { ...row, unitId: nextUnitId, rate: row.product.type === "physical" && !row.rateTouched ? defaultPhysicalRate(row.unitMrp, nextFactor, taxMode) : row.rate }
                                : row,
                            ));
                          }}
                        >
                          {family.map((unit) => <option key={unit.id} value={unit.id}>{unit.code}</option>)}
                        </Select>
                      </td>
                      <td className="px-2 py-2"><Input disabled={readOnly} className="w-16" value={line.qty} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, qty: event.target.value } : row))} /></td>
                      <td className="px-2 py-2"><Input disabled={readOnly} className="w-20" placeholder="Rate" value={line.rate} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, rate: event.target.value, rateTouched: true } : row))} /></td>
                      <td className="px-2 py-2"><Input disabled={readOnly} className="w-16" value={line.discount} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, discount: event.target.value } : row))} /></td>
                      <td className="px-2 py-2">
                        <Select disabled={readOnly} value={line.gstPercent} onChange={(event) => setLines((rows) => rows.map((row) => row.key === line.key ? { ...row, gstPercent: Number(event.target.value), gstOverridden: true } : row))}>
                          {GST_SLABS.map((slab) => <option key={slab} value={slab}>{slab}</option>)}
                        </Select>
                        {line.gstOverridden ? <div className="text-[11px] text-draft">Override</div> : null}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{formatINR(preview.lines[index]?.lineTotal ?? 0)}</td>
                      <td className="px-2 py-2">{readOnly ? null : <Button size="sm" onClick={() => setLines((rows) => rows.filter((row) => row.key !== line.key))}>Remove</Button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Input placeholder="Note" disabled={readOnly} value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
        <aside className="flex flex-col border-t border-border bg-white lg:border-t-0 lg:border-l">
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-[13px]">
            <div className="font-medium">{customer?.name ?? "No customer"}</div>
            <div className="text-[12px] text-ink-muted">{supply === "inter" ? "Inter-state · IGST" : "Intra-state · CGST + SGST"}</div>
            <div>
              <div className="mb-1 flex items-center justify-between text-[12px] text-ink-secondary">
                <span>Bill discount</span>
                <span className="flex rounded-md border border-control-border p-0.5">
                  <button type="button" disabled={readOnly} className={`rounded px-1.5 ${discountMode === "inr" ? "bg-white text-ink shadow-[inset_0_-2px_0_var(--brand)]" : ""}`} onClick={() => { setBillDiscount(rupeeDiscount.toFixed(2)); setDiscountMode("inr"); }}>₹</button>
                  <button type="button" disabled={readOnly} className={`rounded px-1.5 ${discountMode === "pct" ? "bg-white text-ink shadow-[inset_0_-2px_0_var(--brand)]" : ""}`} onClick={() => { setDiscountPct(subtotal > 0 ? String(moneyNumber((rupeeDiscount / subtotal) * 100)) : "0"); setDiscountMode("pct"); }}>%</button>
                </span>
              </div>
              <Input disabled={readOnly} value={discountMode === "pct" ? discountPct : billDiscount} onChange={(event) => (discountMode === "pct" ? setDiscountPct(event.target.value) : setBillDiscount(event.target.value))} />
              {discountParsed.invalid ? <div className="mt-1 text-[12px] text-danger">Bill discount cannot be negative</div> : null}
              {preview.billDiscountOver ? <div className="mt-1 text-[12px] text-danger">Bill discount cannot exceed {formatINR(preview.subtotalAfterLineDiscount)}.</div> : null}
            </div>
            <Row label="Taxable" value={preview.taxableTotal} />
            <Row label={supply === "inter" ? "IGST" : "CGST + SGST"} value={preview.cgstTotal + preview.sgstTotal + preview.igstTotal} />
            <Row label="Round-off" value={preview.roundOff} />
            <div className="flex justify-between text-[18px] font-semibold tracking-[-0.02em]"><span>Grand total</span><span className="tabular-nums">{formatINR(preview.grandTotal)}</span></div>
            {customer && !customer.isCash ? <div className="flex justify-between text-[12.5px]"><span>Balance on credit</span><span className="tabular-nums">{formatINR(balanceDue)}</span></div> : null}
            {creditCap > 0 ? (
              <div>
                <div className="mb-1 text-[12px] text-ink-secondary">{customer?.isCash ? "Counter exchange credit (same day)" : "Apply customer credit"} · {formatINR(creditCap)}</div>
                <Input disabled={readOnly} value={credit} onChange={(event) => setCredit(event.target.value)} />
              </div>
            ) : null}
            {creditOver ? <div className="rounded-lg bg-danger-bg px-3 py-2 text-[12.5px] text-danger">Credit cannot exceed {formatINR(creditCap)}.</div> : null}
            {overpaid ? <div className="rounded-lg bg-danger-bg px-3 py-2 text-[12.5px] text-danger">Receipts plus credit cannot exceed the grand total.</div> : null}
            <div className="space-y-2">
              {receipts.map((row) => {
                const showDetails = row.mode !== "cash" && (Number(row.amount) > 0 || Boolean(row.referenceNo || row.upiId || row.cardLast4 || row.cardNetwork));
                const detailError = rowPaymentError(row.mode, row, row.amount);
                return (
                  <div key={row.key} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-12 capitalize text-ink-secondary">{row.mode}</span>
                      <Input disabled={readOnly} value={row.amount} onChange={(event) => setReceipts((rows) => rows.map((item) => item.key === row.key ? { ...item, amount: event.target.value } : item))} />
                      <Button size="sm" disabled={readOnly} onClick={() => {
                        const others = receipts.filter((item) => item.key !== row.key).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
                        const exact = Math.max(0, moneyNumber(preview.grandTotal - creditValue - others));
                        setReceipts((rows) => rows.map((item) => item.key === row.key ? { ...item, amount: exact.toFixed(2) } : item));
                      }}>Exact</Button>
                    </div>
                    {showDetails ? (
                      <PaymentDetailInputs
                        mode={row.mode}
                        fields={row}
                        disabled={readOnly}
                        onChange={(fields) => setReceipts((rows) => rows.map((item) => item.key === row.key ? { ...item, ...fields } : item))}
                      />
                    ) : null}
                    {detailError ? <div className="text-[12px] text-danger">{detailError}</div> : null}
                  </div>
                );
              })}
            </div>
            {cashBlocked ? <div className="rounded-lg bg-draft-bg px-3 py-2 text-[12.5px] text-draft">Walk-in cash must be paid in full before posting.</div> : null}
          </div>
          <div className="space-y-2 border-t border-border p-3">
            <label className="block text-[12px] font-medium text-ink-secondary">
              Staff
              <Select className="mt-1" disabled={readOnly} value={staffId ?? ""} onChange={(event) => setStaffId(event.target.value || null)}>
                <option value="">None</option>
                {(staff.data?.items ?? []).map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                {staffInactive && invoice.data?.staffName ? <option value={staffId ?? ""}>{invoice.data.staffName} (inactive)</option> : null}
              </Select>
            </label>
            {staffInactive ? <div className="rounded-lg border border-draft-border bg-draft-bg px-3 py-2 text-[12.5px] text-draft">Selected staff member is inactive — pick another active staff member or clear before posting.</div> : null}
            <div className="flex gap-2">
            {id && !readOnly ? <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>Delete</Button> : null}
            <Button className="flex-1" disabled={readOnly || save.isPending || discountParsed.invalid || Boolean(receiptDetailError) || mixedBlocked} onClick={() => save.mutate()}>Save draft</Button>
            <Button className="flex-1" variant="primary" disabled={postBlocked} onClick={() => post.mutate()}>{dirty || !id ? "Save & post" : "Post & print"}</Button>
            </div>
          </div>
        </aside>
      </div>
      <LotPicker product={lotFor?.product ?? null} docDate={docDate} onClose={() => setLotFor(null)} onPick={(lot) => lotFor && addLot(lotFor.product, lot, lotFor.lineKey)} />
      <Modal open={resave} title="Lots changed" onClose={() => setResave(false)} footer={<><Button onClick={() => setResave(false)}>Close</Button><Button variant="primary" onClick={() => { setResave(false); save.mutate(); }}>Re-allocate and save draft</Button></>}>
        <p className="text-[13px] text-ink-secondary">Stock on a picked lot changed. Save the draft again so lots are re-picked and you can check the total.</p>
      </Modal>
      <Modal open={Boolean(posted)} title="Invoice posted" onClose={() => navigate(`/sales/${posted?.id}`)} footer={<Button variant="primary" onClick={() => navigate(printHref("sale-invoices", posted?.id ?? ""))}>Print</Button>}>
        <p className="font-mono-code text-[13px]">{posted?.docNo}</p>
      </Modal>
    </div>
  );
}

function defaultPhysicalRate(unitMrp: number | null, factor: number, taxMode: TaxMode): string {
  if (taxMode !== "inclusive" || unitMrp == null) return "";
  return roundHalfAway(unitMrp * factor, 2).toFixed(2);
}

function blankReceipts(): ReceiptRow[] {
  return (["cash", "upi", "card", "bank"] as const).map((mode) => ({ key: mode, mode, amount: "", ...emptyPaymentDetails() }));
}

function parsedBillDiscount(raw: string): { value: number; invalid: boolean } {
  const trimmed = raw.trim();
  if (trimmed === "") return { value: 0, invalid: false };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) return { value: 0, invalid: true };
  return { value, invalid: false };
}

function partyOption(party: Party) {
  if (!party.isCash || /^cash$/i.test(party.name.trim())) return party.name;
  return `${party.name} · Cash`;
}

function draftKey(draft: { customerId: string; staffId: string | null; saleType: string; taxMode: string; docDate: string; note: string; credit: string; billDiscount: string; lines: EditorLine[]; receipts: ReceiptRow[] }) {
  return JSON.stringify({
    customerId: draft.customerId,
    staffId: draft.staffId,
    saleType: draft.saleType,
    taxMode: draft.taxMode,
    docDate: draft.docDate,
    note: draft.note,
    credit: draft.credit,
    billDiscount: draft.billDiscount,
    lines: draft.lines.map((line) => ({ productId: line.product.id, unitId: line.unitId, qty: line.qty, rate: line.rate, discount: line.discount, gstPercent: line.gstPercent, gstOverridden: line.gstOverridden, lotId: line.lotId })),
    receipts: draft.receipts.map((row) => ({ mode: row.mode, amount: row.amount, referenceNo: row.referenceNo, upiId: row.upiId, cardLast4: row.cardLast4, cardNetwork: row.cardNetwork })),
  });
}

function Row({ label, value }: { label: string; value: number }) {
  return <div className="flex justify-between text-ink-secondary"><span>{label}</span><span className="tabular-nums text-ink">{formatINR(value)}</span></div>;
}

function LotPicker({ product, docDate, onClose, onPick }: { product: Product | null; docDate: string; onClose: () => void; onPick: (lot: LotStock) => void }) {
  const { companyId } = useShop();
  const lots = useQuery({
    queryKey: ["lots", companyId, product?.id, docDate],
    queryFn: () => listLots(companyId, { productId: product?.id, inStock: "true", asOfDate: docDate, limit: 50, offset: 0 }),
    enabled: Boolean(product),
  });
  const suggested = useMemo(() => (lots.data?.items ?? []).find((lot) => lot.expiryStatus !== "expired"), [lots.data]);
  return (
    <Modal open={Boolean(product)} title={product ? `Choose lot · ${product.name}` : "Lot"} onClose={onClose} wide>
      <div className="space-y-2">
        {(lots.data?.items ?? []).map((lot) => {
          const expired = lot.expiryStatus === "expired";
          return (
            <button key={lot.id} type="button" disabled={expired} onClick={() => onPick(lot)} className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left ${expired ? "border-danger-border text-ink-muted line-through" : suggested?.id === lot.id ? "border-brand bg-brand-tint shadow-[inset_3px_0_0_var(--brand)]" : "border-border hover:bg-surface-subtle"}`}>
              <span>
                <span className="font-mono-code text-[12px]">{lot.batchNo || "No batch"}</span>
                <span className="ml-2 text-[12px]">{lot.expiryDate ?? "No expiry"}</span>
                {suggested?.id === lot.id ? <span className="ml-2 text-[11px] text-brand">Nearest</span> : null}
              </span>
              <span className="text-right tabular-nums">{formatQty(lot.qtyOnHand)} {lot.unitName}{lot.mrp != null ? <div>MRP {formatRate(lot.mrp)}</div> : null}</span>
            </button>
          );
        })}
        {lots.isFetched && (lots.data?.items.length ?? 0) === 0 ? <div className="text-[13px] text-ink-muted">No stock lots for this date.</div> : null}
      </div>
    </Modal>
  );
}
