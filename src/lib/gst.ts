import { roundHalfAway } from "./format";

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const GST_SLABS = [0, 5, 12, 18, 28] as const;
export type GstSlab = (typeof GST_SLABS)[number];

export type GstState = { code: string; name: string };

/** 37 GST state and union-territory codes (25 Daman & Diu merged into 26). */
export const GST_STATES: GstState[] = [
  { code: "01", name: "Jammu and Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "11", name: "Sikkim" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" },
  { code: "14", name: "Manipur" },
  { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" },
  { code: "17", name: "Meghalaya" },
  { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" },
  { code: "20", name: "Jharkhand" },
  { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu" },
  { code: "27", name: "Maharashtra" },
  { code: "28", name: "Andhra Pradesh (Old)" },
  { code: "29", name: "Karnataka" },
  { code: "30", name: "Goa" },
  { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" },
  { code: "33", name: "Tamil Nadu" },
  { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman and Nicobar Islands" },
  { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
];

export function stateByCode(code: string | null | undefined): GstState | undefined {
  if (!code) return undefined;
  return GST_STATES.find((state) => state.code === code);
}

export function gstinCheckChar(first14: string): string {
  let sum = 0;
  for (let index = 0; index < 14; index += 1) {
    const product = GSTIN_CHARS.indexOf(first14[index]) * (index % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

export type GstinResult = { ok: true; gstin: string } | { ok: false; message: string };

export function validateGstin(value: string, stateCode?: string | null): GstinResult {
  const trimmed = value.trim().toUpperCase();
  if (!/^[0-9]{2}[0-9A-Z]{13}$/.test(trimmed)) {
    return { ok: false, message: "GSTIN must be 15 characters" };
  }
  if (gstinCheckChar(trimmed.slice(0, 14)) !== trimmed[14]) {
    return { ok: false, message: "GSTIN check character is wrong" };
  }
  if (stateCode && trimmed.slice(0, 2) !== stateCode) {
    return { ok: false, message: "GSTIN state code must match the selected state" };
  }
  return { ok: true, gstin: trimmed };
}

export function validateHsn(value: string): string | null {
  const trimmed = value.trim();
  if (!/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(trimmed)) {
    return "HSN / SAC must be 4, 6, or 8 digits";
  }
  return null;
}

export type TaxMode = "inclusive" | "exclusive";
export type SupplyType = "intra" | "inter";

export type TaxLineInput = {
  qty: number;
  rate: number;
  discountAmount: number;
  gstPercent: number;
};

export type TaxLineResult = {
  gross: number;
  taxable: number;
  tax: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
};

export type TaxPreview = {
  supplyType: SupplyType;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  lineTotal: number;
  roundOff: number;
  grandTotal: number;
  lines: TaxLineResult[];
};

export function supplyTypeFor(shopState: string | null | undefined, partyState: string | null | undefined): SupplyType {
  if (!partyState || !shopState || partyState.trim() === shopState.trim()) return "intra";
  return "inter";
}

/** Mirrors the SQL in sale and purchase recalculate. */
export function previewTax(lines: TaxLineInput[], taxMode: TaxMode, supply: SupplyType): TaxPreview {
  const computed = lines.map((line) => lineTax(line, taxMode, supply));
  const taxableTotal = roundHalfAway(computed.reduce((sum, line) => sum + line.taxable, 0), 2);
  const cgstTotal = roundHalfAway(computed.reduce((sum, line) => sum + line.cgst, 0), 2);
  const sgstTotal = roundHalfAway(computed.reduce((sum, line) => sum + line.sgst, 0), 2);
  const igstTotal = roundHalfAway(computed.reduce((sum, line) => sum + line.igst, 0), 2);
  const lineTotal = roundHalfAway(computed.reduce((sum, line) => sum + line.lineTotal, 0), 2);
  const grandTotal = roundHalfAway(lineTotal, 0);
  return {
    supplyType: supply,
    taxableTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    lineTotal,
    roundOff: roundHalfAway(grandTotal - lineTotal, 2),
    grandTotal,
    lines: computed,
  };
}

function lineTax(line: TaxLineInput, taxMode: TaxMode, supply: SupplyType): TaxLineResult {
  const gross = roundHalfAway(line.qty * line.rate - line.discountAmount, 2);
  const taxable = taxMode === "exclusive" ? gross : roundHalfAway(gross / (1 + line.gstPercent / 100), 2);
  const tax = taxMode === "exclusive" ? roundHalfAway((gross * line.gstPercent) / 100, 2) : roundHalfAway(gross - taxable, 2);
  const intra = supply === "intra";
  const cgst = intra ? roundHalfAway(tax / 2, 2) : 0;
  const sgst = intra ? roundHalfAway(tax - cgst, 2) : 0;
  const igst = intra ? 0 : tax;
  return { gross, taxable, tax, cgst, sgst, igst, lineTotal: roundHalfAway(taxable + tax, 2) };
}
