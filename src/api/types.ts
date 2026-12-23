export type Page<T> = {
  items: T[];
  total: number;
  limit: number;
  offset: number;
};

export type TaxMode = "inclusive" | "exclusive";
export type DocStatus = "draft" | "posted";
export type PayMode = "cash" | "upi" | "card" | "bank";
export type CardNetwork = "visa" | "mastercard" | "rupay" | "amex" | "other";
export type PaymentDetails = {
  referenceNo: string | null;
  upiId: string | null;
  cardLast4: string | null;
  cardNetwork: CardNetwork | null;
};
export type PaymentDetailInput = {
  referenceNo?: string | null;
  upiId?: string | null;
  cardLast4?: string | null;
  cardNetwork?: CardNetwork | null;
};
export type SupplyType = "intra" | "inter";

export type Me = { id: string; email: string; fullName: string; appVersion?: string };

export type Company = {
  id: string;
  role: string;
  legalName: string;
  address: string;
  stateCode: string;
  stateName: string;
  gstin: string;
  phone: string;
  retailTaxMode: TaxMode;
  wholesaleTaxMode: TaxMode;
  separateServiceSeries: boolean;
  hasLogo: boolean;
  logoUpdatedAt: string | null;
  billing: CompanyBilling;
  updatedAt: string;
};

export type BillingStatus = "trialing" | "active" | "expired" | "none";

export type CompanyBilling = {
  status: BillingStatus;
  planCode: string | null;
  planName: string | null;
  startsAt: string | null;
  endsAt: string | null;
  daysRemaining: number;
  inGracePeriod: boolean;
  readOnly: boolean;
};

export type AppliedOffer = {
  id: string;
  kind: "seasonal" | "coupon";
  name: string;
  code: string | null;
  discountType: "percent" | "flat";
  discountPercent: number | null;
  discountAmountPaise: number | null;
  maxDiscountPaise: number | null;
};

export type BillingQuote = {
  planId: string;
  planCode: string;
  planName: string;
  planPriceId: string;
  intervalUnit: "day" | "month" | "year";
  intervalCount: number;
  baseAmountPaise: number;
  seasonalOffer: AppliedOffer | null;
  seasonalDiscountPaise: number;
  couponOffer: AppliedOffer | null;
  couponDiscountPaise: number;
  taxableAmountPaise: number;
  taxPercent: number;
  supplyType: "intra" | "inter";
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  totalAmountPaise: number;
  notice: string | null;
  amounts: {
    base: number;
    seasonalDiscount: number;
    couponDiscount: number;
    taxable: number;
    cgst: number;
    sgst: number;
    igst: number;
    totalTax: number;
    total: number;
  };
};

export type BillingPlan = {
  id: string;
  code: string;
  name: string;
  description: string;
  amountPaise: number;
  taxPercent: number;
  intervalUnit: "day" | "month" | "year";
  intervalCount: number;
};

export type BillingOrder = {
  id: string;
  companyId: string;
  status: "created" | "paid" | "failed" | "refunded" | "cancelled";
  paymentMethod: "razorpay" | "manual" | "free_coupon";
  planId: string;
  planCode: string;
  planName: string;
  currency: "INR";
  baseAmountPaise: number;
  seasonalOfferId: string | null;
  seasonalOfferName: string | null;
  seasonalDiscountPaise: number;
  couponOfferId: string | null;
  couponCode: string | null;
  couponDiscountPaise: number;
  taxableAmountPaise: number;
  taxPercent: number;
  supplyType: "intra" | "inter";
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalAmountPaise: number;
  durationDays: number | null;
  invoiceNo: string | null;
  invoiceDate: string | null;
  periodStartsAt: string | null;
  periodEndsAt: string | null;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  manualReference: string;
  note: string;
  paidAt: string | null;
  createdAt: string;
};

export type BillingStatusResponse = {
  billing: CompanyBilling;
  plan: BillingPlan;
  quote: BillingQuote;
  onlinePaymentEnabled: boolean;
  orders: BillingOrder[];
};

export type BillingCheckoutResponse =
  | { mode: "free_activated"; order: BillingOrder; billing: CompanyBilling }
  | {
      mode: "razorpay";
      orderId: string;
      razorpayOrderId: string;
      keyId: string;
      amountPaise: number;
      currency: "INR";
      prefill: { name: string; email: string; contact: string };
      companyName: string;
      description: string;
    };

export type BillingVerifyInput = {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
};

export type DocType =
  | "opening_stock"
  | "purchase_bill"
  | "payment"
  | "debit_note"
  | "sale_invoice"
  | "service_sale_invoice"
  | "receipt"
  | "credit_note";

export type DocumentSeries = {
  docType: DocType;
  fy: string;
  prefix: string;
  nextNumber: number;
  nextDocNo: string;
  editable: boolean;
};

export type Unit = {
  id: string;
  name: string;
  code: string;
  baseUnitId: string | null;
  factor: number;
  isActive: boolean;
};

export type Product = {
  id: string;
  type: "physical" | "service";
  name: string;
  sku: string;
  unitId: string;
  hsn: string;
  gstPercent: number;
  trackBatch: boolean;
  trackExpiry: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  usedOnDocs: boolean;
  qtyOnHand: number | null;
  sellableQty: number | null;
  lotCount: number | null;
  hasExpiredLot: boolean | null;
  hasExpiringSoonLot: boolean | null;
  servicePrice: number | null;
  nextLotMrp: number | null;
};

export type Party = {
  id: string;
  name: string;
  phone: string;
  address: string;
  stateCode: string | null;
  stateName: string | null;
  gstin: string | null;
  isCash?: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Staff = {
  id: string;
  name: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProductStock = {
  productId: string;
  name: string;
  sku: string;
  unitName: string;
  isActive: boolean;
  qtyOnHand: number;
  lotCount: number;
};

export type LotStock = {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  unitName: string;
  batchNo: string | null;
  expiryDate: string | null;
  qtyOnHand: number;
  unitCost: number;
  mrp: number | null;
  hsn: string;
  gstPercent: number;
  expiryStatus: "expired" | "expiring_soon" | "valid";
  sourceType: "purchase_bill" | "opening_stock";
  sourceId: string;
  sourceDocNo: string;
  sourceDocDate: string;
};

export type CustomerBalanceRow = {
  customerId: string;
  name: string;
  phone: string;
  isCash: boolean;
  balance: number;
  unappliedCredit: number;
};

export type CustomerLedger = {
  customerId: string;
  name: string;
  phone: string;
  isCash: boolean;
  balance: number;
  unappliedCredit: number;
  asOfDate: string;
  sameDayCreditAvailable: number | null;
  sales: Array<{
    id: string;
    docNo: string;
    docDate: string;
    grandTotal: number;
    receiptTotal: number;
    creditNoteTotal: number;
    creditApplied: number;
    due: number;
  }>;
  receipts: Array<{
    id: string;
    docNo: string;
    docDate: string;
    mode: PayMode;
    amount: number;
    saleInvoiceId: string;
    saleInvoiceDocNo: string;
  } & PaymentDetails>;
  creditNotes: Array<{
    id: string;
    docNo: string;
    docDate: string;
    grandTotal: number;
    saleInvoiceId: string;
    saleInvoiceDocNo: string;
  }>;
};

export type SupplierBalanceRow = {
  supplierId: string;
  name: string;
  phone: string;
  balance: number;
  unappliedCredit: number;
};

export type SupplierLedger = {
  supplierId: string;
  name: string;
  phone: string;
  balance: number;
  unappliedCredit: number;
  bills: Array<{
    id: string;
    docNo: string;
    docDate: string;
    grandTotal: number;
    paymentTotal: number;
    debitNoteTotal: number;
    creditApplied: number;
    due: number;
  }>;
  payments: Array<{
    id: string;
    docNo: string;
    docDate: string;
    mode: PayMode;
    amount: number;
    purchaseBillId: string;
    purchaseBillDocNo: string;
  } & PaymentDetails>;
  debitNotes: Array<{
    id: string;
    docNo: string;
    docDate: string;
    grandTotal: number;
    purchaseBillId: string;
    purchaseBillDocNo: string;
  }>;
};

export type OpeningLine = {
  id: string;
  productId: string;
  batchNo: string | null;
  expiryDate: string | null;
  unitId: string;
  unitName: string;
  factor: number;
  qty: number;
  baseQty: number;
  unitCost: number;
  mrp: number | null;
  hsn: string;
  gstPercent: number;
  sortOrder: number;
};

export type OpeningLot = {
  id: string;
  productId: string;
  openingStockLineId: string;
  batchNo: string | null;
  expiryDate: string | null;
  qtyOnHand: number;
  unitCost: number;
  mrp: number | null;
  hsn: string;
  gstPercent: number;
};

export type OpeningStock = {
  id: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  fy: string | null;
  note: string;
  lines: OpeningLine[];
  lots: OpeningLot[];
};

export type OpeningStockRow = {
  id: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  note: string;
  createdAt: string;
};

export type MoneyLine = {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  unitId?: string;
  unitName: string;
  factor: number;
  qty: number;
  baseQty: number;
  rate: number;
  discountAmount: number;
  mrp: number | null;
  billDiscountShare: number;
  hsn: string;
  gstPercent: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  batchNo?: string | null;
  expiryDate?: string | null;
  lotId?: string | null;
  sortOrder: number;
};

export type DraftPayment = {
  id: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  mode: PayMode;
  amount: number;
  note: string;
} & PaymentDetails;

export type PurchaseBill = {
  id: string;
  supplierId: string;
  supplierName: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  fy: string | null;
  taxMode: TaxMode;
  supplyType: SupplyType | null;
  note: string;
  discountAmount: number;
  creditToApply: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  lines: MoneyLine[];
  payments: DraftPayment[];
  lots: Array<{
    id: string;
    productId: string;
    purchaseLineId: string;
    batchNo: string | null;
    expiryDate: string | null;
    qtyOnHand: number;
    unitCost: number;
    mrp: number | null;
    hsn: string;
    gstPercent: number;
  }>;
};

export type PurchaseBillRow = {
  id: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  grandTotal: number;
  supplyType: SupplyType | null;
  due: number | null;
  supplierId: string;
  supplierName: string;
};

export type SaleInvoice = {
  id: string;
  customerId: string;
  customerName: string;
  staffId: string | null;
  staffName: string | null;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  fy: string | null;
  saleType: "retail" | "wholesale";
  taxMode: TaxMode;
  supplyType: SupplyType | null;
  note: string;
  discountAmount: number;
  creditToApply: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  lines: MoneyLine[];
  receipts: DraftPayment[];
};

export type SaleInvoiceRow = {
  id: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  grandTotal: number;
  saleType: "retail" | "wholesale";
  supplyType: SupplyType | null;
  due: number | null;
  customerId: string;
  customerName: string;
  staffId: string | null;
  staffName: string | null;
};

export type Payment = {
  id: string;
  purchaseBillId: string;
  purchaseBillDocNo: string | null;
  supplierName: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  fy: string | null;
  mode: PayMode;
  amount: number;
  note: string;
  due: number;
} & PaymentDetails;

export type Receipt = {
  id: string;
  saleInvoiceId: string;
  saleInvoiceDocNo: string | null;
  customerName: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  fy: string | null;
  mode: PayMode;
  amount: number;
  note: string;
  due: number;
} & PaymentDetails;

export type AdjustmentLine = {
  id: string;
  saleLineId?: string;
  purchaseLineId?: string;
  productName: string;
  sku: string;
  unitName: string;
  factor: number;
  qty: number;
  baseQty: number;
  rate: number;
  discountAmount: number;
  hsn: string;
  gstPercent: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
};

export type CreditNote = {
  id: string;
  saleInvoiceId: string;
  saleInvoiceDocNo: string | null;
  customerId: string;
  customerName: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  taxMode: TaxMode;
  supplyType: SupplyType | null;
  note: string;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  lines: AdjustmentLine[];
};

export type CreditNoteRow = {
  id: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  grandTotal: number;
  saleInvoiceId: string;
  saleInvoiceDocNo: string | null;
  customerName: string;
};

export type DebitNote = {
  id: string;
  purchaseBillId: string;
  purchaseBillDocNo: string | null;
  supplierId: string;
  supplierName: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  taxMode: TaxMode;
  supplyType: SupplyType | null;
  note: string;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
  lines: AdjustmentLine[];
};

export type DebitNoteRow = {
  id: string;
  status: DocStatus;
  docNo: string | null;
  docDate: string;
  grandTotal: number;
  purchaseBillId: string;
  purchaseBillDocNo: string | null;
  supplierName: string;
};

export type Dashboard = {
  asOfDate: string;
  period: "today" | "7d" | "month";
  fromDate: string;
  toDate: string;
  kpis: {
    salesPostedTotal: number;
    salesRetailTotal: number;
    salesWholesaleTotal: number;
    salesInvoiceCount: number;
    receiptsTotal: number;
    purchasesPostedTotal: number;
    purchaseBillCount: number;
    customerReceivablesTotal: number;
    customersWithDueCount: number;
    unappliedCustomerCreditTotal: number;
    supplierPayablesTotal: number;
    openPurchaseBillsCount: number;
    netGstPayable: number;
  };
  gstSummary: {
    outputCgst: number;
    outputSgst: number;
    outputIgst: number;
    outputTaxTotal: number;
    inputCgst: number;
    inputSgst: number;
    inputIgst: number;
    inputTaxTotal: number;
    netLiability: number;
  };
  series: Array<{
    date: string;
    salesTotal: number;
    retailTotal: number;
    wholesaleTotal: number;
    receiptsTotal: number;
  }>;
  lotAlerts: {
    expiredCount: number;
    expiringSoonCount: number;
    items: Array<{
      lotId: string;
      productId: string;
      productName: string;
      sku: string;
      unitName: string;
      batchNo: string | null;
      expiryDate: string;
      qtyOnHand: number;
      status: "expired" | "expiring_soon";
    }>;
  };
  draftCounts: {
    saleInvoices: number;
    purchaseBills: number;
    openingStocks: number;
    creditNotes: number;
    debitNotes: number;
    receipts: number;
    payments: number;
  };
  recentDocuments: Array<{
    docType: string;
    id: string;
    docNo: string;
    docDate: string;
    partyName: string;
    amount: number;
    postedAt: string;
  }>;
};

export type PrintLine = {
  productName: string;
  sku: string;
  hsn: string;
  unitName: string;
  unitCode: string;
  qty: number;
  rate: number;
  discountAmount: number;
  gstPercent: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  lineTotal: number;
  mrp: number | null;
  billDiscountShare: number;
  batchNo: string | null;
  expiryDate: string | null;
};

export type PrintParty = {
  name: string;
  gstin: string | null;
  address: string;
  stateCode: string | null;
  stateName: string | null;
};

export type PrintCompany = {
  legalName: string;
  gstin: string;
  address: string;
  stateCode: string;
  stateName: string;
  phone: string;
  hasLogo: boolean;
  logoUpdatedAt: string | null;
};

export type PrintDocument = {
  kind: "sale_invoice" | "credit_note" | "purchase_bill" | "debit_note";
  id: string;
  docNo: string;
  docDate: string;
  taxMode: TaxMode;
  supplyType: SupplyType;
  saleType: "retail" | "wholesale" | null;
  note: string;
  discountAmount: number;
  sourceDocNo: string | null;
  staffName: string | null;
  company: PrintCompany;
  party: PrintParty;
  lines: PrintLine[];
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  roundOff: number;
  grandTotal: number;
};

export type PrintVoucher = {
  kind: "receipt" | "payment";
  id: string;
  docNo: string;
  docDate: string;
  mode: PayMode;
  amount: number;
  note: string;
  sourceDocNo: string;
  sourceDocDate: string;
  sourceGrandTotal: number;
  company: PrintCompany;
  party: PrintParty;
} & PaymentDetails;

export type ReportName = "sales" | "purchases" | "stock" | "expiry";

export type ReportResponse<S, R> = {
  meta: {
    report: ReportName;
    generatedAt: string;
    company: {
      legalName: string;
      gstin: string;
      address: string;
      stateCode: string;
      stateName: string;
      phone: string;
    };
    filters: Record<string, string | number | boolean | null>;
  };
  summary: S;
  items: R[];
  total: number;
  limit: number;
  offset: number;
  paymentBreakdown?: SalesPaymentBreakdown;
};

export type SalesPaymentModeRow = {
  mode: PayMode;
  receiptCount: number;
  amount: number;
};

export type SalesPaymentBreakdown = {
  byMode: SalesPaymentModeRow[];
  receiptsTotal: number;
  creditAppliedCount: number;
  creditAppliedAmount: number;
  totalSettled: number;
};

export type SalesReportRow = {
  id: string;
  docDate: string;
  docNo: string;
  customerId: string;
  customerName: string;
  customerGstin: string | null;
  staffName: string | null;
  saleType: "retail" | "wholesale";
  taxMode: TaxMode;
  supplyType: SupplyType;
  discountAmount: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  creditNoteAmount: number;
  dueAmount: number;
};

export type SalesReportSummary = {
  invoiceCount: number;
  retailCount: number;
  wholesaleCount: number;
  discountTotal: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  roundOffTotal: number;
  grandTotal: number;
  paidTotal: number;
  creditNoteTotal: number;
  dueTotal: number;
  unappliedCreditTotal: number | null;
};

export type PurchaseReportRow = {
  id: string;
  docDate: string;
  docNo: string;
  supplierId: string;
  supplierName: string;
  supplierGstin: string | null;
  taxMode: TaxMode;
  supplyType: SupplyType;
  discountAmount: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  roundOff: number;
  grandTotal: number;
  paidAmount: number;
  debitNoteAmount: number;
  dueAmount: number;
};

export type PurchaseReportSummary = {
  billCount: number;
  discountTotal: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  totalTax: number;
  roundOffTotal: number;
  grandTotal: number;
  paidTotal: number;
  debitNoteTotal: number;
  dueTotal: number;
  unappliedCreditTotal: number | null;
};

export type StockReportRow = {
  productId: string;
  sku: string;
  productName: string;
  hsn: string;
  gstPercent: number;
  unitCode: string;
  unitName: string;
  isActive: boolean;
  activeLotCount: number;
  qtyOnHand: number;
  sellableQty: number;
  expiredQty: number;
  avgUnitCost: number;
  stockValueAtCost: number;
  sellableValueAtCost: number;
  expiredValueAtCost: number;
  nextLotMrp: number | null;
};

export type StockReportSummary = {
  productCount: number;
  inStockProductCount: number;
  zeroStockProductCount: number;
  totalQtyOnHand: number;
  totalSellableQty: number;
  totalExpiredQty: number;
  totalStockValueAtCost: number;
  totalSellableValueAtCost: number;
  totalExpiredValueAtCost: number;
};

export type ExpiryReportRow = {
  lotId: string;
  productId: string;
  sku: string;
  productName: string;
  batchNo: string | null;
  expiryDate: string;
  daysToExpiry: number;
  expiryStatus: "expired" | "expiring_soon" | "valid";
  qtyOnHand: number;
  unitCode: string;
  unitName: string;
  unitCost: number;
  mrp: number | null;
  valueAtCost: number;
  sourceType: "purchase_bill" | "opening_stock";
  sourceId: string;
  sourceDocNo: string | null;
  sourceDocDate: string | null;
};

export type ExpiryReportSummary = {
  lotCount: number;
  expiredLotCount: number;
  expiringSoonLotCount: number;
  validLotCount: number;
  totalQty: number;
  expiredQty: number;
  expiringSoonQty: number;
  totalValueAtCost: number;
  expiredValueAtCost: number;
  expiringSoonValueAtCost: number;
};
