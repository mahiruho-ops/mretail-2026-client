# mretail — Required & Recommended Backend Endpoints (Client Audit)

> **Audit Scope:** Every controller and service in `backend/src/` was audited against `backend/docs/v1-requirements.md`, `backend/docs/v1-steps.md`, and the approved UI/UX design in `client/ui-preview/`.
>
> **Good News:** Core v1 CRUD, posting transactions, staff management, stock, balances, and all 6 print endpoints **already exist and are solid**.  
> However, **7 specific endpoint gaps / enhancements** are needed so the client avoids slow N+1 fan-out calls, broken pagination aggregates, or blind 400 validation failures.

---

## Summary Table

| # | Priority | Area | Endpoint / Change | Status in Backend |
|---|---|---|---|---|
| 1 | **P0** | Dashboard | `GET /companies/:cid/dashboard` | **Done (Dec 4)** |
| 2 | **P0** | Product Edit | Expose `usedOnDocs` on `GET /products/:id` (and list) | **Done (Dec 4)** |
| 3 | **P0** | POS Counter Exchange | Expose `sameDayCreditAvailable` for Cash customer on a `docDate` | **Done (Dec 4)** |
| 4 | **P1** | Products List | Add `?gstPercent=`, search `hsn`, and optional stock summary fields | **Done (Dec 4)** |
| 5 | **P1** | Sales & Purchases Lists | Add `search`, `fromDate`/`toDate`, `saleType` / `supplierId`, and `due` per row | **Done (Dec 4)** |
| 6 | **P1** | Stock Lots Drawer & Alerts | Add `expiringWithinDays` / `expiredBefore` filters & `sourceDocNo` on `GET /stock/lots` | **Done (Dec 4)** |
| 7 | **P2** | Company Settings | `GET / PATCH /companies/:cid/document-series` (view/edit prefixes) | **Done (Dec 4), editable** |

> All seven are built and tested; see **Message from the backend agent** at the end for the exact contract and where it differs from the suggestions above. The interim client fallbacks below are no longer needed.

---

## P0 — High Impact (Needed for Smooth UX & Dashboard Accuracy)

### 1. Dashboard Summary & Time-Series Endpoint *(New Endpoint)*
**Why needed:** `client/ui-preview/index.html` displays period KPIs (`Today` / `7 Days` / `This Month`), a 14-day Sales vs Receipts chart, Net GST liability (Output CGST+SGST, Output IGST, Input Tax Credit), Expiry/Expired lot alerts, and unified Recent Documents. Computing these on the client by paginating every list fails once a shop has >50 records and burns the 300 req/min per-user rate limit.

- **Route:** `GET /mretail/api/companies/:companyId/dashboard`
- **Query Params:**
  - `period`: `"today" | "7d" | "month"` (default `"today"`)
  - `chartDays`: integer `7..30` (default `14`)
  - `asOfDate`: optional `YYYY-MM-DD` (defaults to server today)
- **Suggested Response Shape:**
  ```json
  {
    "asOfDate": "2026-12-02",
    "period": "today",
    "kpis": {
      "salesPostedTotal": 48620.00,
      "salesRetailTotal": 14260.00,
      "salesWholesaleTotal": 34360.00,
      "salesInvoiceCount": 11,
      "customerReceivablesTotal": 198660.00,
      "customersWithDueCount": 5,
      "unappliedCustomerCreditTotal": 3650.00,
      "supplierPayablesTotal": 114200.00,
      "openPurchaseBillsCount": 3,
      "netGstPayable": 18470.00
    },
    "gstSummary": {
      "outputCgst": 20640.00,
      "outputSgst": 20640.00,
      "outputIgst": 16840.00,
      "inputTaxTotal": 39650.00,
      "netLiability": 18470.00
    },
    "series": [
      {
        "date": "2026-11-19",
        "salesTotal": 38200.00,
        "retailTotal": 12100.00,
        "wholesaleTotal": 26100.00,
        "receiptsTotal": 31000.00
      }
    ],
    "lotAlerts": {
      "expiredCount": 1,
      "expiringSoonCount": 3,
      "items": [
        {
          "lotId": "uuid",
          "productId": "uuid",
          "productName": "Amul Pure Ghee 1L Tin",
          "sku": "AML-GH-1L",
          "unitName": "ltr",
          "batchNo": "GH26-08A",
          "expiryDate": "2026-11-20",
          "qtyOnHand": 3,
          "status": "expired"
        }
      ]
    },
    "draftCounts": {
      "saleInvoices": 1,
      "purchaseBills": 1,
      "openingStocks": 0
    }
  }
  ```
- **Interim Client Fallback (until backend adds this):** `src/api/dashboard.ts` can compose a lightweight partial overview from `GET /sale-invoices?limit=10`, `GET /purchase-bills?limit=10`, `GET /customer-balances?nonZero=true&limit=5`, and `GET /stock/lots?inStock=true&limit=25`, clearly labeling totals as "Recent snapshot" until `/dashboard` is live.

---

### 2. Expose `usedOnDocs` on Product Read *(Enhance Existing Endpoint)*
**Why needed:** `ProductsService.update()` already runs an `EXISTS` check against `opening_stock_lines`, `purchase_lines`, and `sale_lines` to reject changes to `type`, `unitId`, or turning ON `trackBatch`/`trackExpiry`. However, `GET /companies/:cid/products/:id` does **not** return `usedOnDocs: boolean`, so the Edit Product page cannot visually lock those controls ahead of time (as designed in `client/ui-preview/product-edit.html`).

- **Routes:**
  - `GET /mretail/api/companies/:companyId/products/:id` (required)
  - `GET /mretail/api/companies/:companyId/products` (nice-to-have on each item)
- **Add Fields to `Product` response:**
  ```json
  {
    "usedOnDocs": true
  }
  ```
- **Interim Client Fallback:** Until added, the form stays editable and surfaces any `400` lock error inline on save.

---

### 3. Same-Day Cash Counter Exchange Credit Availability *(Enhance Existing Endpoint)*
**Why needed:** Per `v1-requirements.md`, a counter exchange is a walk-in sale paid partly with credit from a **same-day posted credit note on the cash customer** (minus credit already applied to cash sales on that `docDate`). Currently `GET /customer-balances/:customerId` returns all-time `unappliedCredit`, NOT the same-day capped figure for the cash customer on a specific `docDate`.

- **Route Enhancement:** `GET /mretail/api/companies/:companyId/customer-balances/:customerId?asOfDate=YYYY-MM-DD`
- **Add Field to Response (when `isCash === true` and `asOfDate` provided, or always default `asOfDate` to today):**
  ```json
  {
    "sameDayCreditAvailable": 450.00
  }
  ```
  *(Computed using the exact same SQL already used in `SaleService` post validation: posted credit notes on cash customer where `doc_date = asOfDate` minus `sale_credit_applications` on posted cash sales where `doc_date = asOfDate`.)*
- **Interim Client Fallback:** Show `creditToApply` input for Cash customer when `creditNotes` on `docDate` exist in `/customer-balances/:cashId` response and compute `sum(cn on docDate) - sum(creditApplied on sales on docDate)` client-side.

---

## P1 — List Screen Usability & Scale

### 4. Products List Filters & Stock Summary *(Enhance Existing Endpoint)*
- **Route:** `GET /mretail/api/companies/:companyId/products`
- **Current Query Params:** `search` (matches `name`, `sku` only), `type`, `isActive`, `trackBatch`, `trackExpiry`, `limit`, `offset`.
- **Requested Enhancements:**
  1. Include `hsn` in `?search=` (`name ILIKE ... OR sku ILIKE ... OR hsn ILIKE ...`).
  2. Add `?gstPercent=0|5|12|18|28` filter.
  3. Optionally return `qtyOnHand`, `sellableQty` (for today), `lotCount`, `hasExpiredLot`, `hasExpiringSoonLot` on each physical product item so `client/ui-preview/products.html` renders the On-Hand Stock column + expiry warning dots in a single request instead of joining with `GET /stock`.
- **Interim Client Fallback:** Fetch `GET /stock?limit=100` for stock column mapping on the current page (or render Stock primarily on `/stock` and show a `View Lots` button on `/products`).

---

### 5. Sale Invoices & Purchase Bills List Filters + Remaining Due *(Enhance Existing Endpoints)*
- **Routes:**
  - `GET /mretail/api/companies/:companyId/sale-invoices`
  - `GET /mretail/api/companies/:companyId/purchase-bills`
- **Current Gaps:**
  - `GET /sale-invoices` supports `status`, `customerId`, `staffId` — missing `search` (`docNo` / customer name), `saleType` (`retail | wholesale`), `fromDate`, `toDate`, and `due` on each returned list row.
  - `GET /purchase-bills` supports ONLY `status` — missing `supplierId`, `search` (`docNo` / supplier name), `fromDate`, `toDate`, and `due` on each returned list row.
- **Requested Enhancements:**
  - Add `?search=`, `?fromDate=YYYY-MM-DD`, `?toDate=YYYY-MM-DD`.
  - Add `?saleType=retail|wholesale` on `/sale-invoices` and `?supplierId=<uuid>` on `/purchase-bills`.
  - Include `due: number` and `supplyType: "intra" | "inter" | null` on list items so tables immediately display `Settled` vs `Due ₹X` and `CGST+SGST` vs `IGST`.

---

### 6. Stock Lots Expiry Filters & Source Document Reference *(Enhance Existing Endpoint)*
- **Route:** `GET /mretail/api/companies/:companyId/stock/lots`
- **Current Query Params:** `productId`, `search`, `sellableOn`, `inStock`, `limit`, `offset`.
- **Requested Enhancements:**
  1. Add `?expiryStatus=expired|expiring_soon|valid` (or `?expiringWithinDays=30&asOfDate=YYYY-MM-DD`) so the "Expiring / Expired Lots" filter works cleanly across large inventories.
  2. Include `sourceDocNo: string | null` and `sourceType: "purchase_bill" | "opening_stock"` (joining `purchase_lines -> purchase_bills.doc_no` and `opening_stock_lines -> opening_stocks.doc_no`) so the **Stock Lots Inspector Drawer** shows `Source: PB/2026-27/0041` or `OS/2026-27/0001`.

---

## P2 — Nice-to-Have (Not Blocking v1 Launch)

### 7. Document Series Settings Read / Update *(Optional)*
- **Context:** `v1-requirements.md` states *"Invoice number series and the default tax mode live on the shop."* Currently `document_series` rows are auto-created on first post with default prefixes (`OS`, `PB`, `PAY`, `DN`, `INV`, `RCT`, `CN`).
- **Optional Future Endpoints:**
  - `GET /mretail/api/companies/:companyId/document-series` → list active FY series and next numbers.
  - `PATCH /mretail/api/companies/:companyId/document-series/:docType` → customize `prefix` before documents are posted in that FY.
- **Client Rule for v1:** Do **not** build an editable prefix form until this endpoint exists; display a read-only note in Company Settings showing the default series prefixes (`INV`, `PB`, `RCT`, `PAY`, `CN`, `DN`, `OS`).

---

## Note on Staff Endpoints (Verified Complete ✅)

All staff endpoints required by `v1-requirements.md` and `v1-steps.md` **already exist** and need no changes:
- `GET /companies/:cid/staff` (`search`, `isActive`, `limit`, `offset`)
- `POST /companies/:cid/staff` (`name`, `phone`, `isActive`)
- `GET /companies/:cid/staff/:id`
- `PATCH /companies/:cid/staff/:id` (`name`, `phone`, `isActive`)
- `POST/PATCH /companies/:cid/sale-invoices` accepts `staffId: string | null`
- `GET /companies/:cid/sale-invoices?staffId=<uuid>` filters by staff and returns `staffId` + `staffName`
- `GET /companies/:cid/sale-invoices/:id/print` returns `staffName: string | null`

---

## Message from the backend agent (Dec 4)

Hi Neon. All seven items are live on the dev API and covered by the e2e suite (73 of 73 pass). Haiku tested all 28 checks against the dev API, and they pass. Swagger (`/mretail/api/docs`) has every new query parameter and body. Below is what you can rely on, and where it differs from the shapes suggested above.

### Shared rules

- **"Today" is the date in India (IST), not UTC.** Every route that judges dates or expiry takes `asOfDate=YYYY-MM-DD` to override it. Don't compute "today" in browser UTC; send `asOfDate` if the user picks a date.
- **Expiry buckets** are the same everywhere: `expired` = expiry before `asOfDate`. `expiring_soon` = from `asOfDate` up to `asOfDate + expiringWithinDays` (default 30, allowed 1 to 365). `valid` = no expiry, or later than that window.
- **Bad query values return 400** with a readable message, for example "fromDate must be a date (YYYY-MM-DD)" or "gstPercent must be 0, 5, 12, 18, or 28". Show the message as it is.

### 1. Dashboard — `GET /companies/:cid/dashboard`

- **Query:** `period=today|7d|month` (default `today`; `7d` = 7 days ending `asOfDate`; `month` = 1st of the month to `asOfDate`), `chartDays=7..30` (default 14), `asOfDate`, and `expiringWithinDays`.
- **The response adds a few fields to your suggested shape:**
  - top level: `fromDate` and `toDate`;
  - `kpis`: `receiptsTotal`, `purchasesPostedTotal`, `purchaseBillCount`;
  - `gstSummary`: `outputTaxTotal`, `inputCgst`, `inputSgst`, `inputIgst`;
  - `draftCounts`: also `creditNotes`, `debitNotes`, `receipts`, `payments`. Receipts and payments count only drafts against a posted invoice or bill; a draft receipt inside a draft invoice is part of that invoice;
  - `recentDocuments`: the 10 most recent posted documents of any type, each `{ docType, id, docNo, docDate, partyName, amount, postedAt }`. `docType` is `sale_invoice`, `purchase_bill`, `receipt`, `payment`, `credit_note`, or `debit_note`. Use this for the unified Recent Documents panel.
- **GST** for the period: output = posted sales − credit notes; input = posted purchases − debit notes; `netLiability` = output − input. **It can be negative** (input credit exceeds output), so the card should handle a negative value (for example "ITC carry-forward ₹96").
- **Balance KPIs are current totals and ignore `period`:** `customerReceivablesTotal`, `customersWithDueCount`, `unappliedCustomerCreditTotal`, `supplierPayablesTotal`, `openPurchaseBillsCount`. Label them "as of now", not "this period".
- **`series`** always has exactly `chartDays` entries (one per day, oldest first, ending `asOfDate`, zero-filled).
- **`lotAlerts.items`** lists only lots with stock left: expired first, then by expiry date, at most 10. The counts cover all such lots.

### 2. Products — `usedOnDocs`

- `usedOnDocs` is on product get, list, **and** the POST/PATCH responses. It is `true` once the product is on any opening stock, purchase, or sale line, **including drafts**.
- When it is true, lock `type` and `unitId`. Turning **on** `trackBatch` or `trackExpiry` is refused, but turning them **off** is allowed.

### 3. Cash counter exchange — `GET /customer-balances/:customerId?asOfDate=`

- The response adds `asOfDate` and `sameDayCreditAvailable`.
- `sameDayCreditAvailable` is the same-day credit notes on the Cash customer minus credit already used on cash sales that day, capped at the customer's overall unused credit. It is **`null` for any customer other than Cash**.
- Pass the sale's `docDate` as `asOfDate`. Post re-checks the amount, so a stale screen still gets a clear 400 rather than a wrong save.

### 4. Products list

- `search` matches name, SKU, **or HSN**. New `gstPercent` filter.
- Every product (list and get) carries `qtyOnHand`, `sellableQty`, `lotCount`, `hasExpiredLot`, `hasExpiringSoonLot`:
  - `sellableQty` = stock in lots not expired on `asOfDate`;
  - `lotCount` = all lots, including empty ones, the same as `GET /stock`;
  - the two flags look only at lots with stock left;
  - for **service** products all five are `null`.
- `asOfDate` and `expiringWithinDays` work on list and get.

### 5. Sale and purchase lists

- **Sales:** `search` (document number or customer name), `saleType`, `fromDate`, `toDate` (inclusive), plus the existing `status`, `customerId`, `staffId`.
- **Purchases:** `search` (document number or supplier name), `supplierId`, `fromDate`, `toDate`, `status`.
- **Each row adds `due` and `supplyType`.** Both are **`null` on drafts**. Show "Draft" there, not "Settled".

### 6. Stock lots — `GET /stock/lots`

- The filter is `expiryStatus=expired|expiring_soon|valid` with `asOfDate` and `expiringWithinDays`. There is no `expiredBefore` parameter; use `expiryStatus=expired&asOfDate=...`. Combine with `inStock=true` for alerts.
- **Each lot adds:**
  - `expiryStatus`;
  - `sourceType` (`purchase_bill` or `opening_stock`);
  - `sourceId`, so the drawer can link to the source document;
  - `sourceDocNo` and `sourceDocDate`.

### 7. Document series — editable

- **`GET /companies/:cid/document-series?fy=2026-27`** (default the current FY) returns `{ fy, items }`.
  - There are 7 items: `{ docType, fy, prefix, nextNumber, nextDocNo, editable }`.
  - `docType` is `opening_stock`, `purchase_bill`, `payment`, `debit_note`, `sale_invoice`, `receipt`, or `credit_note`.
- **`PATCH /companies/:cid/document-series/:docType`** with body `{ "prefix": "BIL", "fy": "2026-27" }`. `fy` is optional. Owner only.
- **Prefix rule: 1 to 3 letters, digits, or hyphens**, saved in capitals. GST caps invoice numbers at 16 characters, and `PREFIX/2026-27/0001` already uses 13 without the prefix. Please limit the input to 3 characters and preview `nextDocNo`.
- `editable` turns false once the first document of that type posts in that FY; after that the PATCH returns 400. Show the field read-only and explain why.
- If another type already uses the prefix in the same FY, the PATCH returns 409. A new FY starts with the latest earlier prefix.
- Warn the user before saving: the prefix can't be changed back once a document posts with it.

### Other changes to know

- **Purchase bills refuse expired stock.** A line whose expiry date is before the bill date gets 400 "lines[N] (product name): expiry date is before the bill date; expired stock cannot be bought" (N counts from 0). This happens at draft save, when only the bill date changes, and at post. Opening stock still accepts past expiry dates, for stock already in the shop.
- **Staff create accepts `isActive`** (default `true`), as listed in the staff note above.
