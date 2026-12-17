import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { errorText } from "../../api/http";
import { getCreditNotePrint, getDebitNotePrint, getPaymentPrint, getPurchasePrint, getReceiptPrint, getSalePrint } from "../../api/prints";
import type { PrintDocument, PrintVoucher } from "../../api/types";
import { Button } from "../../components/ui/ui";
import { useCompanyLogoUrl } from "../../lib/company-logo";
import { formatDateShort, formatINR, formatQty } from "../../lib/format";
import { formatPaymentSummary } from "../../lib/payment-details";
import { useShop } from "../../lib/shop-context";

const loaders = {
  "sale-invoices": getSalePrint,
  "credit-notes": getCreditNotePrint,
  "purchase-bills": getPurchasePrint,
  "debit-notes": getDebitNotePrint,
  receipts: getReceiptPrint,
  payments: getPaymentPrint,
} as const;

export function PrintPage() {
  const { kind = "", id = "" } = useParams();
  const [params] = useSearchParams();
  const { companyId } = useShop();
  const known = kind in loaders;
  const query = useQuery<PrintDocument | PrintVoucher>({
    queryKey: ["print", companyId, kind, id],
    queryFn: () => loaders[kind as keyof typeof loaders](companyId, id),
    enabled: known && Boolean(id),
  });
  const doc = query.data;
  const showLogo = Boolean(doc?.company.hasLogo && (doc.kind === "sale_invoice" || doc.kind === "credit_note" || doc.kind === "receipt"));
  const logoUrl = useCompanyLogoUrl(companyId, showLogo, doc?.company.logoUpdatedAt ?? null);
  useEffect(() => {
    if (query.data && params.get("autoprint") === "1") window.print();
  }, [query.data, params]);
  return (
    <div className="min-h-screen bg-[#E7E6E1] py-6 print:min-h-0 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-3 flex max-w-[800px] justify-end gap-2 px-4">
        <Button onClick={() => window.history.back()}>Back</Button>
        <Button variant="primary" onClick={() => window.print()}>Print</Button>
      </div>
      <div id="print-root" className="mx-auto max-w-[800px] bg-white px-8 py-8 text-[12px] text-black shadow print:shadow-none">
        {!known ? <p>Unknown print type</p> : null}
        {query.isLoading ? <p>Loading document</p> : null}
        {query.isError ? <p>{errorText(query.error)}</p> : null}
        {query.data && isTaxPrint(query.data) ? <TaxPrint doc={query.data} logoUrl={logoUrl} /> : null}
        {query.data && isVoucher(query.data) ? <VoucherPrint doc={query.data} logoUrl={logoUrl} /> : null}
      </div>
    </div>
  );
}

function TaxPrint({ doc, logoUrl }: { doc: PrintDocument; logoUrl: string | null }) {
  const inter = doc.supplyType === "inter";
  return (
    <article>
      <header className="flex items-start justify-between gap-4 border-b border-black pb-3">
        <div>
          <h1 className="text-[18px] font-semibold">{titleFor(doc.kind)}</h1>
          <div className="mt-2 font-semibold">{doc.company.legalName}</div>
          <div>{doc.company.address}</div>
          <div>{doc.company.stateName} ({doc.company.stateCode}) · {doc.company.phone}</div>
          <div className="font-mono-code">GSTIN {doc.company.gstin}</div>
        </div>
        {logoUrl ? <img src={logoUrl} alt={doc.company.legalName} className="max-h-14 max-w-[160px] object-contain" /> : null}
      </header>
      <div className="grid grid-cols-2 gap-4 py-3">
        <div>
          <div className="text-[11px] uppercase">Bill to</div>
          <div className="font-medium">{doc.party.name}</div>
          <div>{doc.party.address}</div>
          <div>{doc.party.stateName} {doc.party.stateCode}</div>
          {doc.party.gstin ? <div className="font-mono-code">GSTIN {doc.party.gstin}</div> : null}
        </div>
        <div className="text-right">
          <div className="font-mono-code text-[13px]">{doc.docNo}</div>
          <div>{formatDateShort(doc.docDate)}</div>
          <div className="capitalize">{doc.taxMode} · {doc.supplyType === "inter" ? "Inter-state" : "Intra-state"}</div>
          {doc.saleType ? <div className="capitalize">{doc.saleType}</div> : null}
          {doc.staffName ? <div>Staff {doc.staffName}</div> : null}
          {doc.sourceDocNo ? <div>Source {doc.sourceDocNo}</div> : null}
        </div>
      </div>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-y border-black text-[10px] uppercase">
            <th className="py-1 pr-2">Item</th>
            <th className="py-1 pr-2">HSN</th>
            <th className="py-1 pr-2 text-right">Qty</th>
            <th className="py-1 pr-2 text-right">Rate</th>
            <th className="py-1 pr-2 text-right">MRP</th>
            <th className="py-1 pr-2 text-right">Discount</th>
            <th className="py-1 pr-2 text-right">Taxable</th>
            <th className="py-1 pr-2 text-right">GST %</th>
            {inter ? <th className="py-1 pr-2 text-right">IGST</th> : <><th className="py-1 pr-2 text-right">CGST</th><th className="py-1 pr-2 text-right">SGST</th></>}
            <th className="py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((line, index) => (
            <tr key={index} className="border-b border-[#ddd]">
              <td className="py-1 pr-2">{line.productName}{line.batchNo ? <div className="font-mono-code text-[10px]">{line.batchNo} {line.expiryDate ?? ""}</div> : null}</td>
              <td className="py-1 pr-2 font-mono-code">{line.hsn}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{formatQty(line.qty)} {line.unitCode}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{formatINR(line.rate)}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{line.mrp == null ? "—" : formatINR(line.mrp)}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{formatINR(line.discountAmount)}{line.billDiscountShare > 0 ? <div className="text-[10px]">share {formatINR(line.billDiscountShare)}</div> : null}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{formatINR(line.taxableValue)}</td>
              <td className="py-1 pr-2 text-right tabular-nums">{line.gstPercent}</td>
              {inter ? <td className="py-1 pr-2 text-right tabular-nums">{formatINR(line.igstAmount)}</td> : <><td className="py-1 pr-2 text-right tabular-nums">{formatINR(line.cgstAmount)}</td><td className="py-1 pr-2 text-right tabular-nums">{formatINR(line.sgstAmount)}</td></>}
              <td className="py-1 text-right tabular-nums">{formatINR(line.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 ml-auto w-56 space-y-1">
        {(doc.kind === "sale_invoice" || doc.kind === "purchase_bill") && doc.discountAmount > 0 ? <div className="flex justify-between"><span>Bill discount</span><span className="tabular-nums">{formatINR(doc.discountAmount)}</span></div> : null}
        <div className="flex justify-between"><span>Taxable</span><span className="tabular-nums">{formatINR(doc.taxableTotal)}</span></div>
        {inter ? <div className="flex justify-between"><span>IGST</span><span className="tabular-nums">{formatINR(doc.igstTotal)}</span></div> : <><div className="flex justify-between"><span>CGST</span><span className="tabular-nums">{formatINR(doc.cgstTotal)}</span></div><div className="flex justify-between"><span>SGST</span><span className="tabular-nums">{formatINR(doc.sgstTotal)}</span></div></>}
        <div className="flex justify-between"><span>Round-off</span><span className="tabular-nums">{formatINR(doc.roundOff)}</span></div>
        <div className="flex justify-between border-t border-black pt-1 font-semibold"><span>Grand total</span><span className="tabular-nums">{formatINR(doc.grandTotal)}</span></div>
      </div>
      {doc.note ? <p className="mt-4">Note: {doc.note}</p> : null}
      <p className="mt-10 text-right">Authorised signatory</p>
    </article>
  );
}

function VoucherPrint({ doc, logoUrl }: { doc: PrintVoucher; logoUrl: string | null }) {
  return (
    <article>
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[18px] font-semibold">{doc.kind === "receipt" ? "Receipt voucher" : "Payment voucher"}</h1>
          <div className="mt-2 font-semibold">{doc.company.legalName}</div>
          <div>{doc.company.address}</div>
          <div className="font-mono-code">GSTIN {doc.company.gstin}</div>
        </div>
        {logoUrl ? <img src={logoUrl} alt={doc.company.legalName} className="max-h-14 max-w-[160px] object-contain" /> : null}
      </header>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <div>{doc.party.name}</div>
          <div>{doc.party.address}</div>
          {doc.party.gstin ? <div className="font-mono-code">GSTIN {doc.party.gstin}</div> : null}
        </div>
        <div className="text-right">
          <div className="font-mono-code">{doc.docNo}</div>
          <div>{formatDateShort(doc.docDate)}</div>
          <div>{formatPaymentSummary(doc)}</div>
        </div>
      </div>
      <p className="mt-6 text-[16px] font-semibold tabular-nums">{formatINR(doc.amount)}</p>
      <p className="mt-2">Against {doc.sourceDocNo} dated {formatDateShort(doc.sourceDocDate)} (<span className="tabular-nums">{formatINR(doc.sourceGrandTotal)}</span>)</p>
      {doc.note ? <p className="mt-2">Note: {doc.note}</p> : null}
      <p className="mt-10 text-right">Authorised signatory</p>
    </article>
  );
}

function isTaxPrint(doc: PrintDocument | PrintVoucher): doc is PrintDocument {
  return doc.kind === "sale_invoice" || doc.kind === "credit_note" || doc.kind === "purchase_bill" || doc.kind === "debit_note";
}

function isVoucher(doc: PrintDocument | PrintVoucher): doc is PrintVoucher {
  return doc.kind === "receipt" || doc.kind === "payment";
}

function titleFor(kind: PrintDocument["kind"]) {
  switch (kind) {
    case "sale_invoice":
      return "Tax invoice";
    case "credit_note":
      return "Credit note";
    case "purchase_bill":
      return "Purchase bill";
    case "debit_note":
      return "Debit note";
  }
}
