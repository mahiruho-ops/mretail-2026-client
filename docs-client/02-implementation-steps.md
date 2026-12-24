# mretail — Client Implementation Steps & Agent Playbook

> **Audience:** Coding agent implementing the `client/` React + Vite app under supervisor review.  
> **Source of Truth Docs:**
> - Behavior & Domain Rules: `backend/docs/v1-requirements.md`
> - Schema & Tax Math: `backend/docs/v1-db.md`
> - Visual & UX Guidelines: `client/docs-client/01-ui-ux-guidelines.md`
> - Approved HTML Prototypes: `client/ui-preview/`
> - Backend Gap / New Endpoint Spec: `client/docs-client/03-required-backend-endpoints.md`

---

## 1. Stack & Environment Configuration

- **Framework:** React 19 + TypeScript (strict mode) + Vite (no Next.js).
- **Styling:** Tailwind CSS v4 (or v3 with custom tokens from `01-ui-ux-guidelines.md`), `Inter` + `JetBrains Mono` fonts, `lucide-react` icons.
- **Routing:** `react-router-dom` v7.
- **Server State:** `@tanstack/react-query` v5.
- **Printing:** Native browser `window.print()` with clean `@media print` layout.
- **Local Port & Origin Rules (STRICT):**
  - **Client dev server MUST run on `http://localhost:5173`** (`vite.config.ts`: `server: { port: 5173, strictPort: true }`) — this matches backend CORS `CLIENT_ORIGIN=http://localhost:5173`.
  - **NEVER bind the client or any helper server to port `3000`** (reserved for local Mahiruho Auth UI), **`4000`** (mretail backend API), or **`5001`** (Auth API).
- **Local Env (`client/.env.example`):**
  ```env
  VITE_API_BASE=http://localhost:4000/mretail/api
  VITE_AUTH_UI_URL=http://localhost:3000
  ```
- **API Client Rules:**
  - Always send `credentials: "include"` on every request.
  - Never read cookies in JS, never handle Firebase tokens or local passwords.
  - On HTTP `401`: redirect browser to `${VITE_AUTH_UI_URL}?redirect=${encodeURIComponent(window.location.href)}`.
  - On HTTP `429`: throw a typed `RateLimitError` and show a calm retry toast (do not auto-retry aggressively).
  - On HTTP `400` / `409`: surface the exact NestJS `message` cleanly (handle both string and string[] `message` formats).
  - **CRITICAL:** The backend uses strict `knownFields()` validation on every `POST`/`PATCH` — **never spread raw form/API objects into request payloads**. Always construct explicit allowlisted DTO payloads!

---

## 2. Recommended Client Folder Structure

```text
client/
├── docs-client/                  # Planning & supervision docs (do not delete)
├── ui-preview/                   # Approved HTML visual reference (do not delete)
├── index.html                    # Vite entry (loads Inter & JetBrains Mono)
├── package.json
├── vite.config.ts                # server.port = 5173
└── src/
    ├── main.tsx
    ├── App.tsx                   # Router + QueryClientProvider + ToastProvider
    ├── index.css                 # Tailwind + ledger tokens + @media print rules
    ├── api/
    │   ├── http.ts               # fetch wrapper, credentials: include, 401 redirect, 429/400 parsing
    │   ├── auth.ts               # GET /me
    │   ├── companies.ts          # /companies
    │   ├── units.ts              # /companies/:cid/units
    │   ├── products.ts           # /companies/:cid/products
    │   ├── parties.ts            # /customers & /suppliers
    │   ├── staff.ts              # /staff
    │   ├── opening-stock.ts      # /opening-stocks
    │   ├── purchases.ts          # /purchase-bills, /payments, /debit-notes
    │   ├── sales.ts              # /sale-invoices, /receipts, /credit-notes
    │   ├── stock.ts              # /stock, /stock/lots
    │   ├── balances.ts           # /customer-balances, /supplier-balances
    │   ├── prints.ts             # /*/:id/print
    │   ├── document-series.ts    # /document-series
    │   └── dashboard.ts          # /dashboard
    ├── lib/
    │   ├── format.ts             # formatINR, formatQty, formatDateShort, todayIST (Asia/Kolkata, never UTC!)
    │   ├── gst.ts                # Indian GST states list, GSTIN Mod-36 validator, HSN validator, live tax preview math
    │   └── shop-context.tsx      # Active companyId state + localStorage persistence
    ├── components/
    │   ├── layout/               # OperationsShell, Sidebar, ShopSwitcher, CommandPalette, PosShell
    │   ├── ui/                   # Button, Badge, Card, Input, Select, Switch, Modal, Drawer, DataTable, Pagination, Toast
    │   └── print/                # TaxInvoicePrint, CreditDebitNotePrint, VoucherPrint
    └── features/
        ├── auth/                 # AuthGate, ShopOnboardingPage
        ├── dashboard/            # DashboardPage, SalesFlowChart, QuickReceiptModal
        ├── products/             # ProductsListPage, ProductEditPage, LotsInspectorDrawer
        ├── stock/                # StockExplorerPage (By Product + By Lot)
        ├── units/                # UnitsPage
        ├── parties/              # CustomersPage, CustomerDetailPage, SuppliersPage, SupplierDetailPage, PartyFormDrawer
        ├── staff/                # StaffPage, StaffFormDrawer
        ├── opening-stock/        # OpeningStocksListPage, OpeningStockEditPage
        ├── purchases/            # PurchaseBillsListPage, PurchaseBillEditPage, PaymentsPage, DebitNotesPage
        ├── sales/                # SalesPosPage, SaleInvoicesListPage, SaleInvoiceDetailPage, LotPickerModal, ReceiptsPage, CreditNotesPage
        └── settings/             # CompanySettingsPage
```

---

## 3. Verified Existing Backend API Contract (Prefix: `/mretail/api`)

Every endpoint below is **verified live in `backend/src/` (all 73 e2e tests passing, Swagger at `/mretail/api/docs`)**.  
**Date rule:** Server "today" is IST (`Asia/Kolkata`). Always compute default dates in IST (`Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' })`) and pass `asOfDate=YYYY-MM-DD` when overriding.

### Auth, Companies, Dashboard & Document Series
| Method & Path | Query / Body (Exact Allowed Keys) |
|---|---|
| `GET /health` | Public health check |
| `GET /me` | Returns `{ id, email, fullName }` (401 triggers Auth UI redirect) |
| `GET /companies` | Lists user's shops (`Company[]`) |
| `POST /companies` | `{ legalName, address?, stateCode, stateName, gstin, phone?, retailTaxMode?, wholesaleTaxMode? }` |
| `GET /companies/:cid` | Single shop |
| `PATCH /companies/:cid` | Same keys as `POST /companies` |
| `GET /companies/:cid/dashboard` | `?period=today\|7d\|month&chartDays=7..30&asOfDate=YYYY-MM-DD&expiringWithinDays=1..365` → `{ asOfDate, period, fromDate, toDate, kpis, gstSummary, series, lotAlerts, draftCounts, recentDocuments }` |
| `GET /companies/:cid/document-series` | `?fy=2026-27` (optional) → `{ fy, items: [{ docType, fy, prefix, nextNumber, nextDocNo, editable }] }` |
| `PATCH /companies/:cid/document-series/:docType` | `{ prefix, fy? }` (`prefix` = 1–3 chars `[A-Za-z0-9-]`, uppercased; 400 if `!editable`, 409 on clash) |

### Master Data (All scoped under `/companies/:cid`)
| Method & Path | Query / Body (Exact Allowed Keys) |
|---|---|
| `GET /units` | `?baseUnitId=&isActive=true\|false` → `Unit[]` |
| `POST /units` | `{ name, code, baseUnitId, factor }` |
| `PATCH /units/:id` | `{ name?, code?, isActive? }` *(NEVER send `baseUnitId` or `factor`)* |
| `GET /products` | `?search=&type=&gstPercent=&isActive=&trackBatch=&trackExpiry=&asOfDate=&expiringWithinDays=&limit=&offset=` (`search` matches name, SKU, HSN; items include `usedOnDocs`, `qtyOnHand`, `sellableQty`, `lotCount`, `hasExpiredLot`, `hasExpiringSoonLot` — last 5 are `null` for services) |
| `POST /products` | `{ type, name, sku, unitId, hsn, gstPercent, trackBatch?, trackExpiry? }` |
| `GET /products/:id` | `?asOfDate=&expiringWithinDays=` → `Product` (includes `usedOnDocs` & stock summary fields) |
| `PATCH /products/:id` | `{ type?, name?, sku?, unitId?, hsn?, gstPercent?, trackBatch?, trackExpiry?, isActive? }` |
| `GET /customers` | `?search=&isActive=&isCash=&limit=&offset=` → `{ items, total, limit, offset }` |
| `POST /customers` | `{ name, phone?, address?, stateCode?, stateName?, gstin? }` *(NEVER send `isCash`)* |
| `GET /customers/:id` | Single `Party` |
| `PATCH /customers/:id` | `{ name?, phone?, address?, stateCode?, stateName?, gstin?, isActive? }` *(Cash customer: only `name`, `phone`, `address`)* |
| `GET /suppliers` | `?search=&isActive=&limit=&offset=` → `{ items, total, limit, offset }` |
| `POST /suppliers` | `{ name, phone?, address?, stateCode?, stateName?, gstin? }` |
| `GET /suppliers/:id` | Single `Party` |
| `PATCH /suppliers/:id` | `{ name?, phone?, address?, stateCode?, stateName?, gstin?, isActive? }` |
| `GET /staff` | `?search=&isActive=true\|false&limit=&offset=` → `{ items, total, limit, offset }` |
| `POST /staff` | `{ name, phone?, isActive? }` |
| `GET /staff/:id` | Single `Staff` |
| `PATCH /staff/:id` | `{ name?, phone?, isActive? }` |

### Stock & Balances (`/companies/:cid`)
| Method & Path | Query & Notable Fields |
|---|---|
| `GET /stock` | `?search=&isActive=&inStock=true\|false&limit=&offset=` |
| `GET /stock/lots` | `?productId=&search=&sellableOn=YYYY-MM-DD&inStock=true\|false&expiryStatus=expired\|expiring_soon\|valid&asOfDate=YYYY-MM-DD&expiringWithinDays=1..365&limit=&offset=` (items include `expiryStatus`, `sourceType`, `sourceId`, `sourceDocNo`, `sourceDocDate`) |
| `GET /customer-balances` | `?search=&nonZero=true\|false&limit=&offset=` |
| `GET /customer-balances/:customerId` | `?asOfDate=YYYY-MM-DD` → returns `{ customerId, name, phone, isCash, balance, unappliedCredit, asOfDate, sameDayCreditAvailable, sales[], receipts[], creditNotes[] }` (`sameDayCreditAvailable` is `null` for non-cash customers) |
| `GET /supplier-balances` | `?search=&nonZero=true\|false&limit=&offset=` |
| `GET /supplier-balances/:supplierId` | Returns `{ supplierId, name, phone, balance, unappliedCredit, bills[], payments[], debitNotes[] }` |

### Documents (`/companies/:cid`) — All follow `GET list`, `POST create (201)`, `GET :id`, `PATCH :id`, `DELETE :id` (draft only), `POST :id/post (200)`
| Resource | List Filters | Create / Update Allowed Keys |
|---|---|---|
| `/opening-stocks` | `status`, `limit`, `offset` | `{ docDate, note?, lines?: [{ productId, unitId, qty, unitCost, hsn?, gstPercent?, batchNo?, expiryDate? }] }` *(allows past expiry dates)* |
| `/purchase-bills` | `search`, `status`, `supplierId`, `fromDate`, `toDate`, `limit`, `offset` *(rows include `due`, `supplyType` — `null` on drafts)* | `{ supplierId, docDate, taxMode?, note?, creditToApply?, lines?: [{ productId, unitId, qty, rate, discountAmount?, hsn?, gstPercent?, batchNo?, expiryDate? }], payments?: [{ docDate?, mode, amount, note? }] }` *(refuses `expiryDate < docDate`)* |
| `/payments` | `status`, `purchaseBillId`, `limit`, `offset` | `{ purchaseBillId, docDate, mode, amount, note? }` (update: `docDate`, `mode`, `amount`, `note`) |
| `/debit-notes` | `status`, `purchaseBillId`, `limit`, `offset` | `{ purchaseBillId, docDate, note?, lines?: [{ purchaseLineId, qty, amount? }] }` |
| `/sale-invoices` | `search`, `status`, `saleType`, `customerId`, `staffId`, `fromDate`, `toDate`, `limit`, `offset` *(rows include `due`, `supplyType` — `null` on drafts)* | `{ customerId, staffId?, docDate, saleType?, taxMode?, note?, creditToApply?, lines?: [{ productId, unitId, qty, rate, discountAmount?, gstPercent?, lotId? }], receipts?: [{ docDate?, mode, amount, note? }] }` |
| `/receipts` | `status`, `saleInvoiceId`, `limit`, `offset` | `{ saleInvoiceId, docDate, mode, amount, note? }` (update: `docDate`, `mode`, `amount`, `note`) |
| `/credit-notes` | `status`, `saleInvoiceId`, `limit`, `offset` | `{ saleInvoiceId, docDate, note?, lines?: [{ saleLineId, qty, amount? }] }` |

### Print Read Endpoints (`/companies/:cid`)
- `GET /sale-invoices/:id/print`
- `GET /credit-notes/:id/print`
- `GET /purchase-bills/:id/print`
- `GET /debit-notes/:id/print`
- `GET /receipts/:id/print`
- `GET /payments/:id/print`

---

## 4. Phased Build Plan & Supervisor Checkpoints

> **Instructions for Coding Agent:** Complete one phase cleanly, verify `npm run build` + `npx tsc --noEmit` + live behavior against `http://localhost:4000/mretail/api`, then pause or report status per phase for supervisor review. Tick boxes only when verified against the live API.

### Phase 0 — Project Scaffold, Design Tokens & Core UI Kit
- [x] Initialize React + TypeScript + Vite app in `client/` (preserving `client/docs-client/` and `client/ui-preview/`). Configure `vite.config.ts` with `port: 5173`.
- [x] Set up Tailwind CSS, `Inter` + `JetBrains Mono` fonts, and CSS tokens matching `client/ui-preview/assets/app.css` + `@media print`.
- [x] Build `src/lib/format.ts` (`formatINR`, `formatQty`, `formatDateShort`, `todayISO`) and `src/lib/gst.ts` (37 Indian GST state codes, Mod-36 GSTIN check-char validator, HSN 4/6/8 validator, client-side tax preview calculator matching `v1-db.md`).
- [x] Build reusable primitives in `src/components/ui/`: `Button`, `Badge`, `Card`, `Input`, `Select`, `Switch`, `SegmentedControl`, `Modal`, `SlideOverDrawer`, `DataTable`, `Pagination`, `Toast`.
- **Supervisor Checkpoint 0:** Confirm tokens match `ui-preview/`, zero build errors, `client/ui-preview/` untouched.

### Phase 1 — Auth Client, MCS Session Redirect & Shop Context
- [x] Build `src/api/http.ts` (`credentials: "include"`, `401` → Auth UI `?redirect=<absolute_url>`, `429` rate-limit handling, NestJS error message extraction).
- [x] Implement `AuthGate` calling `GET /me` and `GET /companies`.
- [x] Implement `ShopOnboardingPage` (when `companies.length === 0`) with live GSTIN + state validation and default tax modes.
- [x] Implement `OperationsShell` (`244px` sidebar, Shop Switcher with GSTIN/State, `+ New Shop` modal, `Ctrl+K` Command Palette, user footer).
- **Supervisor Checkpoint 1:** Verify logged-out redirect to Auth UI, logged-in shop creation, and multi-shop switching invalidating cached queries.

### Phase 2 — Master Data: Company Settings, Document Series, Units, Products, Customers, Suppliers & Staff
- [x] **Company Settings & Document Series (`/settings`):**
  - Edit legal name, address, state, GSTIN, phone, default retail/wholesale tax modes (`PATCH /companies/:cid`).
  - Manage Document Number Series (`GET /document-series?fy=`, `PATCH /document-series/:docType`): 1–3 char uppercase prefix, live `nextDocNo` preview, lock read-only when `editable === false`, confirm-before-save warning, 409 clash handling.
- [x] **Units (`/units`):** Grouped base + derived pack units list, create derived unit, rename/deactivate unit (never sending `factor`/`baseUnitId` on PATCH).
- [x] **Products (`/products`, `/products/new`, `/products/:id`):** Match `ui-preview/products.html` & `product-edit.html` exactly — search (name, SKU, HSN), filters (`type`, `gstPercent`, `isActive`, `trackBatch`, `trackExpiry`), server pagination, stock/expiry indicators directly from product response, slide-over **Stock Lots Inspector Drawer** (`GET /stock/lots?productId=...` with clickable `sourceDocNo` links), editorial two-column form with HSN/SAC validation, 5-slab GST picker, and locked-field UI driven directly by `usedOnDocs`.
- [x] **Customers (`/customers`) & Suppliers (`/suppliers`):** Paginated lists, create/edit drawer with GSTIN check-char + state match, Cash Customer protections (`isCash` cannot deactivate or set GSTIN/state).
- [x] **Staff (`/staff`):** Paginated list (`search`, `isActive`), create/edit drawer (`name`, `phone`, `isActive`), `View Sales` link to `/sales?staffId=...`, clean 409 duplicate active name handling.
- **Supervisor Checkpoint 2:** Verify CRUD + deactivation on all 5 master modules against live API with zero 400 unknown-field errors.

### Phase 3 — Opening Stock & Stock Explorer
- [x] **Opening Stock (`/opening-stocks`, `/opening-stocks/new`, `/opening-stocks/:id`):** Draft list + editor (physical products only, base/derived units, batch/expiry conditional requirements), `Save Draft`, `Delete Draft`, `Post` + read-only lots view after post.
- [x] **Stock Explorer (`/stock`):** Two tabs — `By Product` (`GET /stock`) and `By Lot` (`GET /stock/lots` with `inStock`, `sellableOn`, `search`, expired visual badges).
- **Supervisor Checkpoint 3:** Post an opening stock entry and confirm lots appear immediately in Stock Explorer and Product Lot Drawer.

### Phase 4 — Purchases: Purchase Bills, Payments & Debit Notes
- [x] **Purchase Bills (`/purchases`, `/purchases/new`, `/purchases/:id`):** List with `search`, `status`, `supplierId`, `fromDate`, `toDate`, displaying `supplyType` and remaining `due` (render `Draft` / `—` when `null`, never `Settled`); bill editor with supplier picker, `taxMode`, lines with derived units + batch/expiry + HSN/GST overrides (**validate inline that `expiryDate >= docDate`** — purchase bills refuse expired stock), live Intra/Inter GST preview, **Apply Supplier Credit** (`GET /supplier-balances/:supplierId`), inline draft payments, `Save Draft`, `Delete Draft`, `Post`.
- [x] **Payments (`/payments`):** Standalone payment list & create/post flow against a posted bill with due-cap validation.
- [x] **Debit Notes (`/debit-notes`, `/debit-notes/new`):** Create against a posted purchase bill; support both goods return (`qty > 0`, lot qty reduced) and price/tax cut (`qty = 0`, `amount > 0`, no stock change).
- **Supervisor Checkpoint 4:** Post a part-paid purchase bill, post a standalone payment, and post both a goods-return and qty-0 debit note.

### Phase 5 — Sales POS, Sale Invoices, Receipts & Credit Notes
- [x] **Sales POS (`/pos` and `/sales/:id/edit`):** Match `ui-preview/pos.html` closely in Focused POS Shell:
  - `Retail | Wholesale` toggle (auto-sets tax mode), independent `GST Inclusive | Exclusive` toggle, `Customer` selector (defaulting to Cash customer), **optional `Staff` selector** (active staff only + inactive-staff warning on resumed drafts).
  - Keyboard-first product search (`F2`) + collapsible Quick Shelf.
  - **Lot Picker Modal** for batch-tracked products (`GET /stock/lots?productId=...&inStock=true&asOfDate=<docDate>`, nearest expiry suggested, expired lots disabled).
  - Non-batch auto-FIFO allocation review after `Save Draft` + graceful re-save prompt if post reports lot reallocation changed totals.
  - Line unit conversion (`qty × factor`), editable selling rate (never copied from cost), pre-tax line discount, overridable GST % with override indicator.
  - Settlement Dock: live tax breakdown (`CGST+SGST` or `IGST`), Round-off, Grand Total, **Apply Customer Credit / Counter Exchange Credit** (via `GET /customer-balances/:customerId?asOfDate=<docDate>` reading `unappliedCredit` or Cash `sameDayCreditAvailable`), split draft receipts (`Cash`/`UPI`/`Bank` + `Exact` buttons), Walk-in Cash full-payment guard, `Save Draft` & `Post & Print`.
- [x] **Sale Invoices List (`/sales`) & Posted Detail (`/sales/:id`):** Filter by `search`, `status`, `saleType`, `customerId`, **`staffId`**, `fromDate`, `toDate`; display `supplyType` and remaining `due` (render `Draft` / `—` when `null`); actions for `Resume Draft`, `View`, `Record Receipt`, `Create Credit Note`, `Print`.
- [x] **Receipts (`/receipts`):** Standalone receipt create/post capped at invoice remaining due.
- [x] **Credit Notes (`/credit-notes`):** Goods return (`qty > 0`, lot stock restored) & price/tax cut (`qty = 0`, `amount > 0`) against a posted sale invoice.
- **Supervisor Checkpoint 5:** Test walk-in cash sale (blocked when unpaid, succeeds when exact), wholesale inter-state IGST credit sale with staff assigned, batch lot pick, auto-FIFO multi-lot split, counter exchange credit, standalone receipt, and credit note.

### Phase 6 — Balances & Party Ledgers
- [x] **Customer Balances (`/customers` balance view + `/customers/:id`):** Powered by `GET /customer-balances` and `GET /customer-balances/:id` showing net balance, unapplied credit, and underlying posted invoices (with due), receipts, and credit notes + inline `Record Receipt` modal.
- [x] **Supplier Balances (`/suppliers` balance view + `/suppliers/:id`):** Symmetric view powered by `GET /supplier-balances` and `GET /supplier-balances/:id` + inline `Record Payment` modal.
- **Supervisor Checkpoint 6:** Confirm customer/supplier balances reconcile after invoices, receipts, payments, credit notes, and debit notes.

### Phase 7 — Browser Print Templates (All 6 Printable Types)
- [x] Implement clean A4 `@media print` views powered by `/print` endpoints for:
  1. Sale Invoice (includes GSTIN, HSN/SAC, Taxable, CGST/SGST or IGST, Round-off, Staff Name if present)
  2. Credit Note (includes source invoice no)
  3. Purchase Bill
  4. Debit Note (includes source bill no)
  5. Receipt Voucher
  6. Payment Voucher
- [x] Wire `Print` triggers on POS post modal, document detail pages, and list rows.
- **Supervisor Checkpoint 7:** Verify browser print preview renders cleanly with zero app chrome and accurate GST totals.

### Phase 8 — Dashboard Overview & Final Polish
- [x] Implement Dashboard (`/`) matching `client/ui-preview/index.html` wired directly to `GET /companies/:cid/dashboard` (period KPIs, "as of now" receivables/payables, negative `netLiability` as ITC carry-forward, zero-filled 14-day chart `series`, `lotAlerts`, `draftCounts`, `recentDocuments`, plus top receivables with inline Receipt modal).
- [x] Wire `Ctrl+K` Command Palette across pages, verify IST date handling everywhere, test responsive behavior at `1440px`, `1280px`, and `768px`, audit all loading/empty/error/429 states.
- **Supervisor Checkpoint 8 (Final Sign-Off):** Full end-to-end walkthrough of `backend/docs/v1-steps.md` Client checklist; verify `npx tsc --noEmit` and `npm run build` pass cleanly.

---

## 5. Coding Agent Reporting & Supervision Protocol

**Do NOT create separate status/report markdown files.** Use this file (`client/docs-client/02-implementation-steps.md`) as the single source of truth:

1. **Tick checkboxes (`- [x]`)** in Section 4 **only after** `npx tsc --noEmit`, `npm run build`, and live verification against `http://localhost:4000/mretail/api` pass.
2. **After completing each phase (or if blocked), append one concise entry** under `### Phase Handoff Log` below using this exact template:

```markdown
#### Phase X — <Title> (<Status: Ready for Review | Blocked>)
- **Files added/changed:** `src/...`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass), live checks performed (...)
- **Notes / deviations / blockers:** (brief bullet or "None")
- **Supervisor review:** _(pending)_
```

3. **Do not start the next phase if a blocker affects API contracts or visual tokens**; flag it under `Notes / deviations / blockers` for supervisor sign-off.
4. The supervisor will review the actual code + UI, fill in `Supervisor review:` (Approved / Changes requested), and note any fixes to apply before continuing.

### Phase Handoff Log

_(Coding agent appends entries here, oldest first.)_

#### Phase 0 — Project Scaffold, Design Tokens & Core UI Kit (Ready for Review)
- **Files added/changed:** `client/package.json`, `vite.config.ts`, `index.html`, `src/index.css`, `src/lib/format.ts`, `src/lib/gst.ts`, `src/components/ui/ui.tsx`, `src/components/ui/Toast.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). `client/ui-preview/` and `client/docs-client/` were not rewritten except this handoff.
- **Notes / deviations / blockers:** Tailwind v4 via `@tailwindcss/vite`, tokens copied from `ui-preview/assets/app.css`. GST state list is the 37 codes 01–24 and 26–38 (25 merged into 26).
- **Supervisor review:** **Changes requested (Iteration 1).** Build (`tsc`, `vite build`), tokens, `strictPort: 5173`, IST `todayISO`, Mod-36 GSTIN, and tax math are clean. **Must fix:** (1) `src/components/ui/ui.tsx:60-71` hardcodes `w-full` inside `inputClass` so passing `className="w-auto"` on `Select`/`Input` gets overridden by Tailwind v4 cascade — verified visually on `/products` and `/pos` where every toolbar select stacks full-width vertically! Make `w-full` conditional/default only when no width class is passed (or add `fullWidth?: boolean` / `className` override). (2) `src/features/pickers.tsx`: `ProductSearch` needs click-outside/Escape close + Arrow/Enter keyboard selection; `PartySelect` renders `"Cash · Cash"` when `party.name === "Cash"` and hard-caps at `limit: 50` with no search.

#### Phase 0 — Project Scaffold, Design Tokens & Core UI Kit (Ready for Review) — Iteration 2
- **Files added/changed:** `src/components/ui/ui.tsx`, `src/features/pickers.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live at 1440px: `/products` toolbar selects sit on one row (Type 95px, GST 101px, Tracking 131px, Active 90px, all `top: 101`). `/pos` date, customer, and staff controls sit inline (`w-auto`, widths 142 / 179 / 110). Product search Enter on "para" opened the lot picker for Paracetamol. Supplier search on `/purchases/new` filters ("Hygiene" → Karnataka Hygiene Distributors), ArrowDown + Enter selects Pune Pharma Agency, Escape and an outside mousedown close the list.
- **Notes / deviations / blockers:** `Input` / `TextArea` / `Select` apply `w-full` only when the caller did not pass `w-`, `min-w-`, or `max-w-`. `PartySelect` is a searchable combobox (limit 20 per query, not a 50-row cap). A party named Cash is labeled "Cash"; any other cash party is "Name · Cash". The POS header still uses its own `<Select>` and still shows "Cash · Cash" — that control is in `PosPage.tsx`, so it is left for the Phase 5 review.
- **Supervisor review:** **Approved (Iteration 2).** Verified `tsc --noEmit` + `vite build` pass and confirmed visually at 1440px: `/products` toolbar selects sit cleanly on one row (`top: 101`, widths 95/101/131/90), and `PartySelect` on `/purchases/new` filters live, highlights active option, and selects with `Enter` + closes cleanly. Non-blocking micro-note (can fold in anytime): also call `close()` on `Tab` in `ProductSearch`/`PartySelect` so tabbing out dismisses the listbox without needing a click. Clear to proceed to **Phase 1**.

#### Phase 1 — Auth Client, MCS Session Redirect & Shop Context (Ready for Review)
- **Files added/changed:** `src/api/http.ts`, `src/api/auth.ts`, `src/api/companies.ts`, `src/features/auth/AuthGate.tsx`, `src/lib/shop-context.tsx`, `src/components/layout/shell.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live: `GET /health` ok; unauthenticated `GET /me` is 401; signed-in browser session loaded shops and the operations shell.
- **Notes / deviations / blockers:** 401 redirects to `${VITE_AUTH_UI_URL}?redirect=<absolute url>`. Logged-out redirect was not replayed in the browser because that session already had a cookie.
- **Supervisor review:** **Approved with minor polish (Iteration 1).** `http.ts` (`credentials: "include"`, 401 redirect, 429 toast), shop-context invalidation, and shell layout look great. Minor: add a Retry button on `BootScreen` error state (`AuthGate.tsx:55`) and fix `PartySelect` / toolbar width bug above.

#### Phase 1 — Auth Client, MCS Session Redirect & Shop Context (Ready for Review) — Iteration 2
- **Files added/changed:** `src/features/auth/AuthGate.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live: a one-shot `500` on `GET /companies` replaced the shell with "Simulated shop list failure" and a Retry button. While the refetch was in flight the button read "Retrying" and was disabled. After Retry the dashboard returned (receivables ₹5,573). The toolbar width and `PartySelect` fixes from Phase 0 Iteration 2 cover the other note.
- **Notes / deviations / blockers:** The failure was injected in the browser for this check and then removed. A real `401` still redirects to the auth UI and does not show Retry, because that request never settles.
- **Supervisor review:** **Approved (Iteration 2).** Verified `AuthGate.tsx` handles both `me.isError` and `companies.isError` with a clean `Retry` / disabled `Retrying` state while keeping `401` redirect flicker-free (`http.ts` unsettled promise), `ShopProvider` clears shop-scoped cache on switch, and `tsc --noEmit` + `vite build` pass. Clear to proceed to **Phase 2**.

#### Phase 2 — Master Data (Ready for Review)
- **Files added/changed:** `src/features/settings/CompanySettingsPage.tsx`, `src/features/units/UnitsPage.tsx`, `src/features/products/ProductsPages.tsx`, `src/features/parties/PartiesPages.tsx`, `src/features/staff/StaffPage.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live: products list rendered stock and HSN from the API; settings showed FY 2026-27 series with locked prefixes.
- **Notes / deviations / blockers:** Create/update/deactivate was not posted against the demo shop in this pass.
- **Supervisor review:** **Changes requested (Iteration 1).** (1) Fix render-phase `setState` in `ProductEditPage`, `PartyDrawer`, `StaffDrawer`, `UnitDrawer`, and reset `StaffDrawer`/`UnitDrawer` key on close so reopening "New" does not keep stale values. (2) Guard against empty `{}` `PATCH` in `StaffDrawer` & `PartyDrawer` (backend returns 400 `"No fields to update"`). (3) Products visual fidelity vs `ui-preview/products.html` & `product-edit.html`: add quick-filter tabs (`All / Physical / Services / Expiring`), row-level `Archive / Restore`, and on `ProductEditPage` right rail add Derived Pack Units table + inline `+ New pack unit` and Stock Lots mini-ledger. (4) Run live CRUD verification.

#### Phase 2 — Master Data (Ready for Review) — Iteration 2
- **Files added/changed:** `src/features/products/ProductsPages.tsx`, `src/features/parties/PartiesPages.tsx`, `src/features/staff/StaffPage.tsx`, `src/features/units/UnitsPage.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live at 1440px: product tabs sit on one row. Expiring returned Paracetamol 500mg. Its editor showed pack `STRIP10` (factor 10), the stock-lot rail (expired `PCM-OLD` plus later lots), and document behaviour. Created `Phase2 Check` / `P2CHK1204`, renamed it, archived it, restored it, and archived it again (it is inactive). Added pack `Phase2 carton` / `P2CTN` factor 12, then deactivated it. Created staff `Phase2 Clerk`, then deactivated them. Reopening New staff after typing and closing was blank. Saving staff and Anita Desai with no edits showed "No fields to update" and did not call the API.
- **Notes / deviations / blockers:** The product list API has no expiry query, so the Expiring tab filters `hasExpiredLot` / `hasExpiringSoonLot` on the first 100 physical products and says so if the catalog is larger. Drawers remount from a `key` (`closed` / `create` / record id) instead of calling `setState` during render.
- **Supervisor review:** **Approved (Iteration 2).** Verified `tsc --noEmit` + `vite build` pass, code audit confirms zero render-phase `setState` (`key`-remounted drawers and `ProductEditor`), clean empty-PATCH guards across `StaffDrawer`, `PartyDrawer`, `UnitDrawer`, and `ProductEditor`, and live CRUD checks completed. Visually verified at 1440px: `/products` quick-filter tabs + row-level `Archive`/`Restore`, and `/products/:id` Derived Pack Units + `+ New pack unit` + right-rail `Document behaviour`, `Stock lots` (expired row tint + badge), and `Catalog status` match `ui-preview/` cleanly. Clear to proceed to **Phase 3**.

#### Phase 3 — Opening Stock & Stock Explorer (Ready for Review)
- **Files added/changed:** `src/features/opening-stock/OpeningStockPages.tsx`, `src/features/stock/StockExplorerPage.tsx`, `src/api/opening-stock.ts`, `src/api/stock.ts`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Screens are wired; no new opening stock was posted.
- **Notes / deviations / blockers:** None beyond the missing post walkthrough.
- **Supervisor review:** **Changes requested (Iteration 1).** (1) `OpeningStockEditPage:97` hydrates draft product names from `listProducts(..., limit: 50)` which breaks if >50 physical products or if a line used a derived unit before products resolve — fetch missing product IDs via `getProduct` like POS does. (2) `OpeningStockEditPage:264` displays raw `row.unitCost` instead of `formatINR(row.unitCost)` in "Lots created". (3) Support `?tab=lots&expiryStatus=expired` query params in `StockExplorerPage` so Dashboard alert links deep-link cleanly. (4) Run live draft → post walkthrough.

#### Phase 3 — Opening Stock & Stock Explorer (Ready for Review) — Iteration 2
- **Files added/changed:** `src/features/opening-stock/OpeningStockPages.tsx`, `src/features/stock/StockExplorerPage.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live on `TEST M3RT Company` (Karnataka, 29): a new draft with `TEST M5RC C3 Expiry A` (4 pcs, cost 25, expiry 2026-12-20) was saved, reopened (product name, unit, and expiry field came back from the server), and posted as `OS/2026-27/0009`. "Lots created" shows `₹25.00`. The lot appears in `/stock?tab=lots` (source `OS/2026-27/0009`) and in the product's Stock lots list (as "Unbatched 4 PCS"). `/stock?tab=lots&expiryStatus=expiring_soon` opens By lot with that filter applied.
- **Notes / deviations / blockers:**
  - Iteration 1 fixes: (1) reopened drafts load each product by id with `getProduct` (the 50-row list is gone). The form still copied the document into state during render; Iteration 3 removes that. (2) "Lots created" cost uses `formatINR`. (3) `/stock` reads `tab=lots` and `expiryStatus` (`expired`, `expiring_soon`, `valid`), so dashboard links can use them.
  - Not tested live: a batch-tracked product. The test shop has no batch-tracked product, so the batch input on reopen is verified by code only.
  - Shop default: the client opens on the first shop in the list, which is Demo Medical Store 6660. I searched for a product there by mistake and got "No products", and I saved nothing in Demo. Supervisor: decide whether the client should remember the last shop.
- **Supervisor review:** Superseded by Iteration 3 below (which also removes render-phase `setState`). Confirmed shop persistence already works via `mretail.companyId`.

#### Phase 3 — Opening Stock & Stock Explorer (Ready for Review) — Iteration 3
- **Files added/changed:** `src/features/opening-stock/OpeningStockPages.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). The client on `http://localhost:5173/opening-stocks` stopped at "Failed to fetch" because nothing is listening on port 4000, so posted `OS/2026-27/0009` was not reopened in the browser. No new document was posted.
- **Notes / deviations / blockers:** The page waits for the opening-stock document and a `getProduct` call per line, then mounts the editor with that data as its initial state. Nothing is written into state during render. The editor's key is the document id plus status, so posting remounts the read-only lots view from the server response. A failed product fetch shows the error instead of leaving the row on "Loading product…". Batch-tracked reopen is still verified by code only. The last shop is already remembered (`mretail.companyId`); the client falls back to the first shop only when nothing valid is stored.
- **Supervisor review:** **Approved (Iteration 3).** Verified `tsc --noEmit` + `vite build` pass and live-tested against port 4000 on Demo Medical Store: (1) `/stock?tab=lots&expiryStatus=expired` opens By lot pre-filtered to `Expired` and shows `Paracetamol 500mg` (`OS/2026-27/0001`). (2) Clicking into `OS/2026-27/0001` cleanly hydrates all 5 lines via `useQueries(getProduct)` with zero render-phase `setState`, preserves derived pack unit `STRIP10` (`20 × 10 = 200` base qty) with full unit family (`PCS`, `P2CTN`, `STRIP10`), renders batch/expiry inputs for tracked items (`PCM-A`, `PCM-OLD`, `SYR-1`) and `—` for untracked items, and formats all "Lots created" costs via `formatINR` (`₹55.00`, `₹1.20`, `₹1.50`, `₹40.00`, `₹45.00`). Non-blocking micro-notes (can fold in anytime): add `disabled={post.isPending}` on the `Post` button, clear `setError(null)` on save/post, invalidate `["opening", companyId]` + `["stock", companyId]` + `["lots", companyId]` on post, and render `<ErrorBanner>` on `ByLot` error. Clear to proceed to **Phase 4**.

#### Phase 4 — Purchases, Payments & Debit Notes (Ready for Review)
- **Files added/changed:** `src/features/purchases/PurchasePages.tsx`, `src/api/purchases.ts`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live dashboard already showed posted purchase, payment, and debit-note rows.
- **Notes / deviations / blockers:** Expiry-before-bill-date is highlighted before save. No new bill was posted.
- **Supervisor review:** **Changes requested (Iteration 1).** **Critical bugs:** (1) `DebitNoteEditPage:492` never hydrates `docDate`, `note`, or `lines` when opening an existing draft (`/debit-notes/:id`), leaving draft editing blank; posted debit note also lacks line-item detail. (2) `PurchaseBillEditPage:132, 344` reloads drafts with hardcoded `supplier.stateCode: null` (breaks inter-state IGST preview), guesses `trackBatch`/`trackExpiry` from `Boolean(line.batchNo/expiryDate)` (hides inputs when blank!), and sets `product.unitId = line.unitId` (breaks derived-unit dropdown family) — fetch real `getSupplier` + `getProduct` records. (3) Purchase lines table has no HSN input column (required for HSN override). (4) `postedDue()` (`PurchasePages.tsx:329`) ignores posted Debit Notes when calculating remaining due. (5) `PurchaseBillsPage` is missing `?supplierId=` filter. (6) `PaymentsPage:413` renders a detached floating bottom bar instead of placing the posted-bill selector inside a single clean modal.

#### Phase 4 — Purchases, Payments & Debit Notes (Ready for Review) — Iteration 2
- **Files added/changed:** `src/features/purchases/PurchasePages.tsx`, `src/features/settlement.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live on the current shop: reopened `PB/2026-27/0006` shows HSN `3004`, unit family `PCS` / `P2CTN` / `STRIP10`, batch `M3RT-PB`, expiry `2028-06-30`, and due `₹27.00` (₹42 − ₹10 payment − ₹5 debit note). Posted `DN/2026-27/0004` shows a price-cut line (qty 0, taxable ₹5.00, GST 5%, line total ₹5.25). A new debit-note draft against that bill saved a ₹1 price cut, reloaded with the note, mode, and amount, then was deleted. An empty purchase draft for Karnataka Hygiene Distributors reloaded as IGST and was deleted. `/payments` Record payment is one modal; choosing `PB/2026-27/0006` fills remaining due and amount `₹27.00`. Supplier filter on `/purchases` narrowed the list to `PB/2026-27/0002` (Pune Pharma Agency). Nothing new was posted.
- **Notes / deviations / blockers:** The bill editor and debit-note editor wait for `getSupplier` / `getProduct` / the purchase bill, then mount with that data as initial state. Nothing is written into state during render. Remaining due prefers the supplier ledger bill `due` (payments + posted debit notes + credit applied) and falls back to the same subtraction. Record payment stays disabled while that due is still loading, and when due is 0. The payment modal resets its amount when the chosen bill changes.
- **Supervisor review:** **Approved (Iteration 2).** Verified `tsc --noEmit` + `vite build` pass and audited `PurchasePages.tsx` + `settlement.tsx` line-by-line + visually verified the new single `Record payment` modal on `/payments`. All 6 Iteration 1 blockers are cleanly fixed: (1) `DebitNoteEditPage` hydrates existing drafts via `note` + `bill` + `noteLines()` and `DebitNotePosted` renders full line-item breakdown; (2) `PurchaseBillEditPage` fetches real `getSupplier` + `useQueries(getProduct)` with zero render-phase `setState`, preserving `supplier.stateCode` (IGST), real `trackBatch`/`trackExpiry`, and base-unit family; (3) HSN column added & validated; (4) remaining `due` accounts for posted Debit Notes (preferring ledger `due`, falling back to subtraction) and shows posted Debit Notes card; (5) `?supplierId=` filter added with `PartySelect` + clear; (6) `PaymentsPage` uses a single clean modal (`leading` + `resetKey` + `beforeSubmit`) and `SettlementModal` no longer calls `setState` during render. Non-blocking micro-notes: add `disabled={post.isPending}` on `Post bill` and clear `setError(null)` on save/post success. Clear to proceed to **Phase 5**.

#### Phase 5 — Sales POS, Invoices, Receipts & Credit Notes (Ready for Review)
- **Files added/changed:** `src/features/sales/PosPage.tsx`, `src/features/sales/SalesPages.tsx`, `src/api/sales.ts`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live: `/pos` opened on Demo Medical Store with the cash customer in the list, retail/wholesale and GST toggles, and the quick shelf.
- **Notes / deviations / blockers:** Walk-in post, lot pick, and FIFO re-save were not executed against the API.
- **Supervisor review:** **Changes requested (Iteration 1).** **Critical bugs:** (1) `PosPage:230, 380` `Post & print` posts the server draft WITHOUT saving unsaved local edits (track `dirty` and auto-save before posting, pausing if FIFO split occurred), and `Ctrl+Enter` listener (`PosPage:241`) has no dependency array and skips `cashBlocked || staffInactive` guards. (2) `PosPage:107` `gstOverridden` evaluates `line.gstPercent !== line.gstPercent` (always `false` when `lotId` is set), silently wiping GST overrides on draft re-save. (3) Add `Delete draft` action on POS drafts, reset `credit` to `"0"` on customer switch, auto-switch `taxMode` on Retail↔Wholesale until explicitly toggled by user (not locked on draft load), and guard overpayment / display balance-on-credit for named customers. (4) POS UI gaps vs `ui-preview/pos.html`: add right-aligned `Line Total` column, clickable Lot switcher pill on batch lines, expired-lot highlight on `docDate` change, empty-state row copy, and enrich Quick Shelf tiles with price + sellable stock (include services too). (5) `CreditNoteEditPage:248` never hydrates existing draft `/credit-notes/:id` (opens blank) and posted view lacks line breakdown. (6) `SaleInvoiceDetailPage:95` `due` omits posted Credit Notes. (7) `ReceiptsPage:175` detached invoice selector below table — move inside modal.

#### Phase 5 — Sales POS, Invoices, Receipts & Credit Notes (Ready for Review) — Iteration 2
- **Files added/changed:** `src/features/sales/PosPage.tsx`, `src/features/sales/SalesPages.tsx`, `src/features/settlement.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live on Demo Medical Store: `/pos` empty-state copy, quick shelf tiles with GST % and sellable qty (services included; zero-stock physical tiles disabled), lot picker with expired `PCM-OLD` disabled, clickable `PCM-A` lot pill, right-aligned line total ₹10.00, and "Expired for this date" after the invoice date moved past the lot expiry. Wholesale switched the tax mode to GST exclusive. A Basmati draft saved with GST overridden from 5% to 12% reloaded on `/sales/:id/edit` still at 12%, then was deleted. Walk-in `Post & print` stayed disabled with no receipt. `INV/2026-27/0017` detail Due is ₹15.00 (total ₹100, posted `CN/2026-27/0005` ₹5). That posted credit note shows its price-cut line. A ₹1 price-cut credit-note draft against the same invoice reloaded with the date, note, mode, and amount, then was deleted. `/receipts` Record receipt is one modal; choosing `INV/2026-27/0017` filled remaining due and amount ₹15.00, then the modal was closed. Nothing new was posted.
- **Notes / deviations / blockers:** Products have no selling price, so shelf tiles show GST % and sellable qty, or "Service", rather than a rupee price. The cash party is labeled "Cash". Post saves unsaved edits first and stops without posting when a FIFO split changes the line count; that split was not produced live. Named customers show "Balance on credit". Bengaluru Clinic previewed as IGST. The apply-credit field only renders when unapplied credit is above zero, so the customer-switch reset was not typed against a live balance. The credit-note and sale editors wait for the document, then mount with that data as initial state.
- **Supervisor review:** **Approved (Iteration 2).** Verified `tsc --noEmit` + `vite build` pass, audited `PosPage.tsx` + `SalesPages.tsx` + `settlement.tsx`, and visually verified `/pos` at 1440px (zero overflow `scrollWidth: 1440`, single-row controls, `"Cash"` label without duplication, rich quick-shelf tiles with GST % + sellable qty / Service + disabled 0-stock tiles, empty-state copy, right-aligned `Total` column, clickable lot pill, expired-lot highlight). All 7 Iteration 1 blockers are resolved: dirty auto-save before post with FIFO-split pause, guarded `Ctrl+Enter` with clean deps, preserved GST overrides on reload, `Delete` draft button, customer-switch credit reset, smart `taxTouched` on loaded drafts, named-customer `Balance on credit` + overpayment block, `CreditNoteEditPage` draft hydration & `CreditNotePosted` line breakdown, `SaleInvoiceDetailPage` due subtracting posted Credit Notes, and single-modal `ReceiptsPage`. Non-blocking micro-notes (fold in during Phase 8 polish or anytime): (1) In `PosPage.tsx:270-283`, if `Save & post` creates a brand-new draft (`!id`) and `postSaleInvoice` then fails (e.g. validation/expiry/resave error), navigate to `/sales/${saved.id}/edit` (or retain `saved.id`) so a retry updates that draft instead of creating a duplicate; (2) guard `F8` with `if (readOnly) return;`; (3) gate `SaleInvoiceDetailPage:120` `Record receipt` button on `dueKnown` while ledger/credit-notes load. Clear to proceed to **Phase 6**.

#### Phase 6 — Balances & Party Ledgers (Ready for Review)
- **Files added/changed:** `src/features/parties/PartiesPages.tsx`, `src/api/balances.ts`, `src/features/settlement.tsx`
- **Checks run:** `npx tsc --noEmit` (pass). Live dashboard receivables ₹5,573 and payables ₹1,773 match `GET /dashboard`.
- **Notes / deviations / blockers:** Receive on the dashboard opens the first posted invoice that still has a due.
- **Supervisor review:** **Changes requested (Iteration 1).** (1) `PartiesPages:49` balance lookup only fetches `limit: 50, offset: 0` so page 2+ shows `"—"` — fetch balances matching current filter/search or by visible party IDs. (2) `CustomerDetailPage:287` passes literal `"invoice"` as receipt modal label instead of the actual `docNo` and omits `receiptTotal` / `creditNoteTotal` / `creditApplied` columns. (3) Fix render-phase `setState` in `SettlementModal:88`.

#### Phase 6 — Balances & Party Ledgers (Ready for Review) — Iteration 2
- **Files added/changed:** `src/features/parties/PartiesPages.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live on Demo Medical Store: every customer and supplier row shows a rupee balance, including ₹0.00. Searching the Bengaluru Clinic GSTIN (which the balance list does not search) still shows ₹448.00. `TEST M3RT Cust27` invoices show receipts, credit notes, and applied credit: `INV/2026-27/0017` is ₹100 − ₹80 − ₹5 = due ₹15, and the net balance is ₹165. Record receipt opens as "Record receipt · INV/2026-27/0017" with amount ₹15.00, then was closed. `TEST M3RT Sup27` shows `PB/2026-27/0006` as ₹42 − ₹10 payments − ₹5 debit note = due ₹27, matching the net balance. Record payment opens as "Record payment · PB/2026-27/0006" and was closed. Nothing was posted.
- **Notes / deviations / blockers:** Balance cells are filled from the parties on the current page. The list is read in pages of 100 under the same search, and any row the list does not return (a GSTIN-only match, or a page past the old 50-row cap) is loaded by its own id. This shop has 9 customers and 7 suppliers, so a second list page was not available. `SettlementModal` already resets date, mode, amount, and note in an effect when it opens or the document changes, so nothing is written during render. Supplier bills show the same breakdown as customer invoices: payments, debit notes, and applied credit.
- **Supervisor review:** **Approved (Iteration 2).** Verified `tsc --noEmit` + `vite build` pass and audited `PartiesPages.tsx` + `balances.ts` + `settlement.tsx`. All 3 Iteration 1 items are cleanly fixed: (1) `balancesForIds` resolves every visible row on the current page (paginating balance list by 100 + per-ID fallback for GSTIN-only matches / inactive parties / page 2+) with error banner and `₹0.00` handling; (2) `CustomerDetailPage` header `Record receipt` passes `sale.docNo` instead of literal `"invoice"`, and both `CustomerDetailPage` and `SupplierDetailPage` display the full settlement breakdown (`Receipts`/`Payments`, `Credit notes`/`Debit notes`, `Applied`, `Due`); (3) `SettlementModal` uses `useEffect` with zero render-phase `setState`. Non-blocking micro-note: render `<ErrorBanner>` on `ledger.isError` in `SupplierDetailPage` (matching `CustomerDetailPage`). Clear to proceed to **Phase 7**.

#### Phase 7 — Browser Print Templates (Ready for Review)
- **Files added/changed:** `src/features/print/PrintPage.tsx`, `src/api/prints.ts`, `src/index.css` print rules
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Print preview was not opened in the browser.
- **Notes / deviations / blockers:** Route is `/print/:kind/:id` for the six print endpoints.
- **Supervisor review:** **Changes requested (Iteration 1).** Add `GST %` and `Discount` columns to tax document lines (`PrintPage.tsx:100`), apply `tabular-nums` to all print amounts/totals, and visually verify print preview (`@media print`) on at least one Tax Invoice and one Receipt.

#### Phase 7 — Browser Print Templates (Ready for Review) — Iteration 2
- **Files added/changed:** `src/features/print/PrintPage.tsx`, `src/index.css`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Print media on `INV/2026-27/0017`: white page, Back and Print hidden, line columns include Discount ₹0.00 and GST % 18, taxable ₹84.75, CGST ₹7.63, SGST ₹7.62, grand total ₹100.00. Amount cells compute as `tabular-nums`. Print media on `RCT/2026-27/0008`: white page, no app chrome, amount ₹80.00 against `INV/2026-27/0017` (₹100.00), also `tabular-nums`.
- **Notes / deviations / blockers:** Tax-document lines now show Discount and GST % beside the existing rate, taxable, CGST/SGST or IGST, and line total. The printed page background is white, and the on-screen paper shadow is dropped in print. This invoice line has no discount, so that column is ₹0.00. Nothing was posted.
- **Supervisor review:** **Approved (Iteration 2).** Verified `tsc --noEmit` + `vite build` pass, audited `PrintPage.tsx` + `prints.ts` + `index.css`, and visually confirmed `@media print` on a live Tax Invoice (`INV/2026-27/0017` / `SaleInvoice`): pure white sheet with zero app chrome (`Back`/`Print` hidden, `print:shadow-none`), full GST table columns (`Item`, `HSN`, `Qty`, `Rate`, `Discount`, `Taxable`, `GST %`, `CGST`/`SGST` or `IGST`, `Total`), and `tabular-nums` across all line amounts, totals, and voucher figures. Clear to proceed to **Phase 8** (Dashboard & Final Polish — final phase!).

#### Phase 8 — Dashboard & Final Polish (Ready for Review)
- **Files added/changed:** `src/features/dashboard/DashboardPage.tsx`, `src/App.tsx`, command palette in `src/components/layout/shell.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live `/` showed Today KPIs, 14-day chart through 04 Dec 2026 (IST), recent documents, lot alerts, and top receivables.
- **Notes / deviations / blockers:** Dev server is `http://localhost:5173`. Responsive pass at 1440 / 1280 / 768 was not completed; the embedded browser was a narrow viewport, so the sidebar stayed behind the menu button.
- **Supervisor review:** **Changes requested (Iteration 1).** Visual aesthetic (alabaster `#F7F7F4`, stone sidebar, hairline borders, Deep Pine `#0F4C3A`) matches the approved prototype well! Polish needed: (1) Add Y-axis ticks/gridlines and X-axis date labels to the 14-day SVG chart (`DashboardPage.tsx:221`). (2) Highlight negative `Net GST position` (ITC carry-forward) in emerald and show CGST/SGST/IGST breakdown. (3) Handle loading/no-due-invoice feedback inside `CustomerReceipt` modal instead of silently rendering `null`. (4) Deep-link lot alert items to `/stock?tab=lots&expiryStatus=...`. (5) Complete live E2E write/post walkthrough + 1440/1280/768 responsive verification before final sign-off.

#### Phase 8 — Dashboard & Final Polish (Ready for Review) — Iteration 2
- **Files added/changed:** `src/features/dashboard/DashboardPage.tsx`, `src/features/sales/PosPage.tsx`, `src/features/sales/SalesPages.tsx`, `src/features/parties/PartiesPages.tsx`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass). Live on Demo Medical Store at 1440, 1280, and 768: no horizontal overflow. The 14-day chart shows gridlines, Y ticks `₹0 / ₹2.5k / ₹5k / ₹7.5k`, and dates `23 Nov` through `05 Dec`. This month's Net GST is `₹842.34` with `CGST ₹421.27 · SGST ₹421.23 · IGST -₹0.16`. The expired Paracetamol lot opens `/stock?tab=lots&expiryStatus=expired` and lists `PCM-OLD`. Receive on `TEST M3RT Cust27` shows "Loading open invoices", then "Record receipt · TEST M3RT Cust27 · INV/2026-27/0017" for ₹15.00, and was closed. The command palette opens from the sidebar button. At 768 the sidebar stays behind the menu. Nothing was posted.
- **Notes / deviations / blockers:** A negative net liability renders as emerald "ITC carry-forward". This shop's today and month positions are not negative, so that colour was not on screen. A failed post of a brand-new POS draft now opens that draft for retry, F8 does nothing on a posted invoice, and Record receipt on a sale waits until the ledger and credit notes have loaded. The supplier ledger shows an error banner when its balance request fails. The dashboard already lists 1 sale draft; it was left as it is.
- **Supervisor review:** **Approved (Iteration 2) — Final Sign-Off (Phases 0–8 Complete).** Verified `tsc --noEmit` + `vite build` pass (0 errors), audited `DashboardPage.tsx` + all folded-in Phase 5/6 follow-ups (`PosPage.tsx` `createdId` redirect on failed post + `F8` read-only guard, `SalesPages.tsx` `dueLoading` guard), and live-verified `/` on Demo Medical Store: (1) 14-day SVG chart renders gridlines, nice Y-axis ticks (`₹0 / ₹2.5k / ₹5k / ₹7.5k`), X-axis date labels (`23 Nov`–`05 Dec`), and hover tooltips; (2) `Net GST position` displays CGST/SGST/IGST breakdown (`₹842.34` on This month) and emerald `ITC carry-forward` styling when negative; (3) `CustomerReceipt` handles loading/error/empty states cleanly inside a modal before opening `RecordReceiptModal`; (4) lot alert items deep-link to `/stock?tab=lots&expiryStatus=expired`; (5) zero horizontal overflow confirmed at `1440px` (`1434`), `1280px` (`1274`), and `768px` (`762`). All 9 phases (0–8) are approved and ready for handoff!

---

### Phase 9 — v1.1 Client Updates: Lot MRP, Service Price, Bill-Level Discount & POS Staff Placement

> **Backend Readiness:** Complete & tested (`backend/docs/v1.1-mrp-and-service-price-api-plan.md`, migration `008_mrp_service_price_bill_discount.sql`, 81/81 automated tests passing + manual API round verified). Read **Section 5 & Section 6** of `backend/docs/v1.1-mrp-and-service-price-api-plan.md` before coding.

**Goal:** Wire all v1.1 backend features cleanly across types, tax preview math, Products, Opening Stock, Purchase Bills, Stock Explorer, POS / Sale Detail, and Print Templates — plus relocate the POS Staff selector to the right-side action card.

**Scope & Exact Tasks:**

1. **API Types & Endpoints (`src/api/types.ts`, `products.ts`, `opening-stock.ts`, `purchases.ts`, `stock.ts`, `sales.ts`, `prints.ts`):**
   - `Product` / `ProductPayload`: add `servicePrice: number | null` (request optional, service-only) and `nextLotMrp: number | null` (response, per base unit).
   - `OpeningStockLine`, `OpeningStockLot`, `OpeningStockLineInput`: add `mrp: number | null` (optional on input; per line unit on `lines[]`, per base unit on `lots[]`).
   - `PurchaseBill` / `PurchaseBillPayload`: add `discountAmount: number` (optional on input, default `0`). `PurchaseLine` / `PurchaseLineInput`: add `mrp: number | null` (per line unit), `billDiscountShare: number` (response). `PurchaseLot`: add `mrp: number | null` (per base unit).
   - `LotStock` (`GET /stock/lots`): add `mrp: number | null` (per base unit).
   - `SaleInvoice` / `SaleInvoicePayload`: add `discountAmount: number` (optional on input, default `0`). `SaleLine`: add `mrp: number | null` (per line unit), `billDiscountShare: number`.
   - `PrintDocument`: add `discountAmount: number`. `PrintLine`: add `mrp: number | null` (per line unit), `billDiscountShare: number`.

2. **Tax & Bill-Discount Preview Math (`src/lib/gst.ts`):**
   - Extend `previewTax(lines, taxMode, supply, billDiscount = 0)` to mirror `backend/src/common/bill-discount.ts` **exact cumulative running-total allocation**:
     - `lineNet = roundHalfAway(qty * rate - discountAmount, 2)`
     - `billNet = roundHalfAway(SUM(lineNet), 2)`
     - For each line: `billDiscountShare = (billNet === 0 || billDiscount <= 0 || lineNet === 0) ? 0 : roundHalfAway(billDiscount * cumNet / billNet, 2) - roundHalfAway(billDiscount * prevCumNet / billNet, 2)`
     - `gross = roundHalfAway(lineNet - billDiscountShare, 2)` → then compute `taxable`, `tax`, `cgst`, `sgst`, `igst`, `lineTotal` identically for `exclusive` and `inclusive`.
   - Return `billDiscountShare` on each `TaxLineResult`, plus `subtotalAfterLineDiscount` (`billNet`) and `billDiscountOver: billDiscount > billNet` on `TaxPreview`.

3. **Products (`src/features/products/ProductsPages.tsx`):**
   - In Create & Edit Product modals: when `type === "service"`, show optional **Service price (₹)** input (`servicePrice`, nullable non-negative 2 decimals; **must stay editable even when `usedOnDocs === true`**). Hide and omit / send `null` when `type === "physical"`.
   - In Products list & detail: show default service price for services (when set) and `Next MRP` (per base unit) for physical products (when set).

4. **Opening Stock (`src/features/opening-stock/OpeningStockPages.tsx`):**
   - Add optional **MRP (₹ / line unit)** input column on draft lines (empty → `null`).
   - Show inline validation hint if `mrp` is entered and `unitCost > mrp`.
   - Display `MRP` on Opening Stock detail lines (per line unit) and posted lots (per base unit).

5. **Purchase Bills (`src/features/purchases/PurchasePages.tsx`):**
   - Add optional **MRP (₹ / line unit)** input column per line on draft create/edit (empty → `null`).
   - Add **Bill discount** input (₹ amount, with optional `% / ₹` helper toggle that converts % of subtotal after line discounts into ₹ before sending `discountAmount`) in the bill summary panel; include in dirty-tracking & draft save payload.
   - Show inline error when `billDiscount > preview.subtotalAfterLineDiscount`.
   - Show live GST-aware MRP warning on any line where `mrp !== null && preview.lines[i].lineTotal > roundHalfAway(qty * mrp, 2)` (must react immediately to `GST inclusive` ↔ `GST exclusive`, rate, line discount, and bill discount changes).
   - On Purchase Bill detail: show `MRP` and `Bill disc.` share per line, `Bill discount` in header totals, and `MRP` on generated lots.

6. **Stock Explorer (`src/features/stock/StockExplorerPage.tsx`):**
   - Display **MRP** column (per base unit, `—` when `null`, `tabular-nums`) in the Stock Lots table.

7. **POS / Sale Creation (`src/features/sales/PosPage.tsx`) & Sale Detail (`src/features/sales/SalesPages.tsx`):**
   - **Move Staff selection into the right-side card:**
     - Remove the Staff `<Select>` from the top-left toolbar (keep `retail/wholesale`, `GST inclusive/exclusive`, and `Customer` there).
     - Place the Staff `<Select>` inside the right-side `<aside>` checkout card directly above the sticky footer action buttons (`Delete` / `Save draft` / `Save & post`), with a clean compact `Staff` label (keeping the inactive-staff warning clear if a saved draft references an inactive staff member).
   - **Service default rate:** when adding a `service` product via search or Quick Shelf, pre-fill `line.rate` from `product.servicePrice` (formatted to 2 decimals or string if non-null; keep editable!).
   - **Show MRP throughout POS:**
     - Quick Shelf tiles: show `₹servicePrice` for services (when set) and `MRP ₹nextLotMrp` for physical products (when set).
     - `LotPicker` modal: display `MRP ₹X` per base unit on every lot row (when `lot.mrp !== null`).
     - Cart / line rows: track base-unit `unitMrp` (from `lot.mrp` for batch-tracked lots, `product.nextLotMrp` for Auto-FIFO products, or `line.mrp / line.factor` when hydrating an existing draft) and show **line-unit MRP** (`roundHalfAway(unitMrp * factor, 2)`) right in the row so the operator sees the selling-price reference while typing `Rate`.
     - Live GST-aware MRP warning on any physical line where `unitMrp !== null && preview.lines[i].lineTotal > roundHalfAway(qty * factor * unitMrp, 2)` — automatically updates when toggling `GST inclusive` ↔ `GST exclusive`, switching units (`PCS` ↔ `STRIP10`), or changing rate / line discount / bill discount.
   - **Bill-Level Discount in right-side POS card:**
     - Add **Bill discount** input (₹ amount, with optional `% / ₹` toggle converting to ₹) in the right-side summary card above `Taxable` / `GST` / `Round-off` / `Grand total`, wired to `draftKey` and `payload.discountAmount`.
     - Show inline warning if `billDiscount > preview.subtotalAfterLineDiscount`.
   - **Error handling:** surface backend `400` MRP / bill-discount errors and `409 Conflict` low-MRP post errors verbatim in `<ErrorBanner>` and keep the invoice open as a draft so the operator can adjust rates and save again.
   - **Sale Detail (`SalesPages.tsx`):** display `MRP` and `Bill disc.` share per line and header `Bill discount` in the summary block.

8. **Print Templates (`src/features/print/PrintPage.tsx`):**
   - Add **MRP** column on `sale_invoice`, `purchase_bill`, `credit_note`, and `debit_note` print tables (`—` when `null`, `tabular-nums`).
   - Show **Bill discount** row in the totals summary on `sale_invoice` and `purchase_bill` prints whenever `doc.discountAmount > 0`, and reflect line-level + bill-discount share clearly so printed numbers reconcile with `Taxable`, `GST`, and `Grand Total`.

**Verification before marking Phase 9 ready for review:**
- `npx tsc --noEmit` and `npm run build` pass with 0 errors.
- Live browser check on Demo Medical Store covering:
  1. Service product create/edit with `servicePrice` (including on a `usedOnDocs` service) + POS pre-fill.
  2. Opening Stock & Purchase Bill draft with `mrp` and bill-level `discountAmount`, verifying GST-inclusive vs GST-exclusive live MRP warning & server totals match `previewTax` to the paisa.
  3. POS screen: Staff selector sits cleanly in the right-side card near `Save draft` / `Save & post`; Quick Shelf, Lot Picker, and cart rows display MRP; bill-level discount updates Grand Total & exact-cash button; zero horizontal overflow at `1440px`, `1280px`, and `768px`.
  4. Print preview (`@media print`) on a posted invoice/bill showing `MRP` column and `Bill discount` row cleanly.

#### Phase 9 — v1.1 Client Updates (Iteration 1)
- **Status:** Ready for Review
- **Files touched:** `src/api/types.ts`, `src/api/products.ts`, `src/api/opening-stock.ts`, `src/api/purchases.ts`, `src/api/sales.ts`, `src/lib/gst.ts`, `src/lib/format.ts`, `src/features/products/ProductsPages.tsx`, `src/features/opening-stock/OpeningStockPages.tsx`, `src/features/purchases/PurchasePages.tsx`, `src/features/stock/StockExplorerPage.tsx`, `src/features/sales/PosPage.tsx`, `src/features/sales/SalesPages.tsx`, `src/features/print/PrintPage.tsx`
- **What changed:** Client types and allowlisted bodies now carry `servicePrice`, `nextLotMrp`, line/lot `mrp`, header `discountAmount`, and `billDiscountShare`. `previewTax` allocates a bill discount with the same cumulative running-total rounding as the API and still matches the old line totals when the discount is 0. Service price is editable on a service that is already used on documents and is omitted as null for physical products. Opening stock, purchase bills, stock lots, POS, sale detail, and print show MRP. Purchase and POS take a bill discount in rupees or as a percent of the subtotal after line discounts. POS staff sits in the right-hand card above Save draft / Save & post.
- **Deviations:** Lot Picker and Quick Shelf do not invent an MRP when the API returns null. Every current lot on Demo Medical Store has `mrp: null`, so the picker and shelf had nothing numeric to show. `products.nextLotMrp` is already the raw lot MRP (the API no longer rounds it to 2 decimals). No in-stock lot had an MRP, so the 4-decimal pack preview was not observed live.
- **Verification:** `npx tsc --noEmit` and `npm run build` passed (0 errors). On Demo Medical Store: Health Checkup (`usedOnDocs`) saved service price ₹250, reloaded it, and POS pre-filled rate ₹250.00; the price was then cleared back to null. Opening-stock draft saved MRP ₹10 against cost ₹8 (the “Cost is above MRP” hint showed at cost ₹12) and was deleted. Purchase draft for Pune Pharma / Basmati, rate ₹100, MRP ₹94, bill discount ₹10: GST exclusive warned and previewed taxable ₹90.00, GST ₹4.50, round-off ₹0.50, grand ₹95.00; GST inclusive cleared the warning and previewed taxable ₹85.71, GST ₹4.29, grand ₹90.00. The saved draft matched the server to the paisa (taxable 85.71, CGST 2.15, SGST 2.14, share 10, MRP 94, grand 90) and was deleted. POS bill discount ₹10 moved the inclusive ₹250 service from ₹250.00 to ₹240.00 / taxable ₹203.39. Staff is in the right card above the save buttons. Horizontal overflow was 0 at 1440, 1280, and 768. Print of posted INV/2026-27/0017 shows the MRP column as — and hides Back/Print under `@media print`. That invoice has no bill discount, and no new document was posted, so the Bill discount print row was not seen on paper. A live 400/409 was not provoked.
- **Blockers:** None for the API contract. The Bill discount print row still needs a posted invoice or bill whose `discountAmount` is above 0.
- **Supervisor review:** **Changes requested (Iteration 1).** Verified `npx tsc --noEmit` and `npm run build` pass (0 errors), audited all 14 touched files, and live-checked `/pos` (Staff selector sits cleanly in the right-side checkout card above Save draft / Save & post, bill discount ₹/% toggle works, and `previewTax` matches `backend/src/common/bill-discount.ts`). Three targeted fixes needed before final approval:
  1. **`409 Conflict` (low-MRP fallback at post) triggers the wrong modal (`src/features/sales/PosPage.tsx:317`):** Backend's `MRP_RESAVE` (`409`) message also contains `"save the draft again"`, so `err.messages.some((m) => m.includes("save the draft again"))` catches `409` and opens the generic `Lots changed` resave modal instead of showing the `409` MRP message in `<ErrorBanner>`. Restrict the `setResave(true)` branch to `err.status === 400` so `409 Conflict` always renders verbatim in `<ErrorBanner>`.
  2. **Negative bill-level discount & float subtraction (`src/features/sales/PosPage.tsx:168`, `src/features/purchases/PurchasePages.tsx:191`, `src/lib/gst.ts:143`):** `previewTax` clamps `Math.max(0, billDiscount)` to `0`, so entering a negative bill discount (in `₹` or `%`) shows no inline error, leaves `postBlocked` false, and sends a negative `discountAmount` to the API. Show an inline error (`"Bill discount cannot be negative"`) and block save/post whenever the parsed bill discount is `< 0` or `NaN`. Also wrap the `share` subtraction in `src/lib/gst.ts:143` with `roundHalfAway(..., 2)` to eliminate IEEE-754 float tails like `33.330000000000005`.
  3. **Service row chip in POS & Lot MRP parity (`src/features/sales/PosPage.tsx:433-440`, `src/features/products/ProductsPages.tsx:209,538`):** In POS cart rows, `type === "service"` currently displays `Auto-FIFO · base 1`; render `<Badge chip tone="info">Service</Badge>` and omit `base` qty for services. Also display `MRP` (`formatRate(lot.mrp)`) in `LotsDrawer` and `LotRailRow` inside `ProductsPages.tsx` to match `StockExplorerPage`.

#### Phase 9 — v1.1 Client Updates (Iteration 2)
- **Status:** Ready for Review
- **Files touched:** `src/lib/gst.ts`, `src/features/sales/PosPage.tsx`, `src/features/purchases/PurchasePages.tsx`, `src/features/products/ProductsPages.tsx`
- **What changed:** A `409` no longer opens the “Lots changed” modal; that modal stays on a `400` whose message asks to save the draft again, and a `409` goes to the error banner. A negative or non-numeric bill discount shows “Bill discount cannot be negative” and blocks save and post on both POS and purchase bills. Each bill-discount share is rounded to 2 decimals after the running-total subtraction. A service cart line is labelled Service and does not show a base quantity. Product lot drawer and the product stock-lot rail show MRP.
- **Verification:** `npx tsc --noEmit` and `npm run build` passed. On Demo Medical Store, Health Checkup in the POS cart reads Service with no base quantity. Bill discount `-5` and `abc` disable Save draft and Save & post and show the negative-discount warning. A new purchase with bill discount `-1` disables Save draft and shows the same warning; nothing was saved. Paracetamol’s lots drawer columns are Batch, Qty, MRP, Expiry, Source, and the product rail shows `MRP —` on lots that have no MRP. A live `409` was not provoked.
- **Blockers:** None.
- **Supervisor review:** **Approved (Iteration 2) — Phase 9 (v1.1) Complete.** Verified `npx tsc --noEmit` and `npm run build` pass (0 errors) and audited all 4 updated files (`gst.ts`, `PosPage.tsx`, `PurchasePages.tsx`, `ProductsPages.tsx`). All 3 Iteration 1 items are cleanly resolved: (1) `PosPage.tsx:320` restricts the generic `Lots changed` modal to `err.status === 400`, so `409 Conflict` low-MRP post errors always display verbatim in `<ErrorBanner>`; (2) negative and non-numeric bill discounts show an inline warning and block Save draft / Post on both POS and Purchase Bills, and `gst.ts:143` wraps running-total subtraction in `roundHalfAway(..., 2)`; (3) POS service rows display the `Service` info chip without a `base` qty, and `ProductsPages.tsx` `LotsDrawer` + `LotRailRow` now display `MRP` consistently with `StockExplorerPage`. v1.1 (Backend + Client) is signed off!

---

### Phase 10 — v1.1.1 Client Updates: Card Mode & Optional Card / UPI / Bank Payment Details

> **Backend Readiness:** Complete & tested (`backend/docs/v1.1.1-card-upi-payment-details-api-plan.md`, migration `009_card_upi_payment_details.sql`, 85/85 automated tests passing + 15/15 manual API checks passing). Read **Section 5 & Section 6** of `backend/docs/v1.1.1-card-upi-payment-details-api-plan.md` before coding.

**Goal:** Add `"card"` as a payment mode alongside `"cash"`, `"upi"`, and `"bank"` across Sales/POS and Purchases, capture optional PCI-safe payment metadata (`referenceNo`, `upiId`, `cardLast4`, `cardNetwork`), and render those details cleanly across lists, details, party ledgers, and voucher prints.

**Scope & Exact Tasks:**

1. **Types & API Clients (`src/api/types.ts`, `src/api/sales.ts`, `src/api/purchases.ts`, `src/api/balances.ts`, `src/api/prints.ts`):**
   - Expand `PayMode` to `"cash" | "upi" | "card" | "bank"`.
   - Add `CardNetwork = "visa" | "mastercard" | "rupay" | "amex" | "other"` and `PaymentDetails = { referenceNo: string | null; upiId: string | null; cardLast4: string | null; cardNetwork: CardNetwork | null }`.
   - Extend `Receipt`, `Payment`, inline `SaleInvoice["receipts"][number]`, inline `PurchaseBill["payments"][number]`, `CustomerBalance["receipts"][number]`, `SupplierBalance["payments"][number]`, and `PrintVoucher` with `PaymentDetails`.
   - Extend create/update payloads (`ReceiptInput`, `PaymentInput`, inline `SaleReceiptInput`, `SettlementInput`) to accept optional `referenceNo?: string | null`, `upiId?: string | null`, `cardLast4?: string | null`, `cardNetwork?: CardNetwork | null`.

2. **Shared Helper (`src/lib/payment-details.ts`):**
   - `CARD_NETWORKS`: `[{ value: "visa", label: "Visa" }, { value: "mastercard", label: "Mastercard" }, { value: "rupay", label: "RuPay" }, { value: "amex", label: "Amex" }, { value: "other", label: "Other" }]`.
   - `validatePaymentDetails(mode, fields)`: returns a plain-English error string or `null` (optional fields; when non-empty, `cardLast4` must match `/^[0-9]{4}$/`, `upiId` must match `/^[^\s@]+@[^\s@]+$/` and length `<= 100`, `referenceNo` length `<= 100`).
   - `paymentDetailsPayload(mode, fields)`: emits **only** fields compatible with `mode` (nothing for `cash`; `referenceNo` + `upiId` for `upi`; `referenceNo` + `cardLast4` + `cardNetwork` for `card`; `referenceNo` for `bank`), omitting blank/empty strings (or sending `null` when explicitly clearing on edit). Never send full card numbers, CVV, or expiry.
   - `formatPaymentSummary(row)`: concise display helper e.g. `"Card · •••• 4242 (Visa) · Ref RRN123456"`, `"UPI · ravi@okhdfcbank · UTR 4321…"`, `"Bank · Ref NEFT99"`, `"Cash"` (omitting any `null` parts gracefully).

3. **Record Receipt & Record Payment Modals (`src/features/settlement.tsx`):**
   - Add `<option value="card">Card</option>` to Mode `<Select>` (`Cash`, `UPI`, `Card`, `Bank`).
   - Render optional mode-specific detail inputs cleanly when `mode !== "cash"`:
     - **`upi`:** `Reference / UTR (optional)` (`referenceNo`), `UPI ID (optional)` (`upiId`, placeholder `name@bank`).
     - **`card`:** `Card last 4 digits (optional)` (`cardLast4`, `maxLength={4}`, `inputMode="numeric"` — digits only), `Card network (optional)` (`cardNetwork` `<Select>`), `RRN / Auth code (optional)` (`referenceNo`).
     - **`bank`:** `Reference / UTR / Cheque no. (optional)` (`referenceNo`).
   - Reset detail fields cleanly on modal open/`resetKey`, validate via `validatePaymentDetails()` before submitting, and send only compatible fields via `paymentDetailsPayload()`.

4. **POS Split Receipts (`src/features/sales/PosPage.tsx`):**
   - Add `"card"` slot alongside `"cash"`, `"upi"`, `"bank"` in `receipts` state (`cash`, `upi`, `card`, `bank`).
   - Hydrate saved draft receipts cleanly into the 4 mode slots (including `referenceNo`, `upiId`, `cardLast4`, `cardNetwork` — note backend returns inline rows in no guaranteed order, so match by `mode`, and keep `draftKey` tracking detail fields so edits mark the draft dirty!).
   - Keep the POS right-side checkout card **uncluttered**: only expand the compact optional detail inputs under `upi`, `card`, or `bank` when that row has `Number(row.amount) > 0` (or has an existing saved detail), keeping cash-only checkout just as fast!
   - Validate all active receipt rows (`Number(row.amount) > 0`) via `validatePaymentDetails()` before saving/posting and include `paymentDetailsPayload()` in the payload.

5. **Purchase Bill Draft Payments (`src/features/purchases/PurchasePages.tsx`):**
   - Add `<option value="card">Card</option>` to draft payment mode `<Select>` (`Cash`, `UPI`, `Card`, `Bank`).
   - Show compact optional mode-specific detail inputs below each non-cash draft payment row (`upi`: UTR + UPI ID; `card`: Last 4 + Network + RRN/Auth; `bank`: Ref/UTR), hydrate saved draft payment details, validate before saving, and include `paymentDetailsPayload()`.
   - In the posted Purchase Bill **Payments** table (`PurchasePages.tsx:405`), display the payment details summary (`formatPaymentSummary`) alongside `mode`!

6. **Receipts List, Payments List, Sale Detail & Party Ledgers (`SalesPages.tsx`, `PurchasePages.tsx`, `PartiesPages.tsx`):**
   - `ReceiptsPage` (`SalesPages.tsx:180`) and `PaymentsPage` (`PurchasePages.tsx:491`): show `formatPaymentSummary(row)` in the `Mode` column (or a compact `Details` subtitle under `Mode` with `font-mono-code` for last-4/UTR).
   - `SaleInvoiceDetailPage` (`SalesPages.tsx`): if posted receipts exist on `invoice.data.receipts`, display receipts (or keep consistent with Purchase Bill detail) showing mode + payment details.
   - `CustomerDetailPage` & `SupplierDetailPage` (`PartiesPages.tsx:239, 279`): pass `formatPaymentSummary(row)` into `SimpleDocs` `extra` so ledgers show UTR / UPI ID / Card last-4 & network.

7. **Voucher Prints (`src/features/print/PrintPage.tsx`):**
   - Update `VoucherPrint` (`receipt` and `payment`) to display the mode + optional payment details cleanly (e.g., `Card · •••• 4242 (Visa)` and `Ref: RRN123456`, or `UPI · ravi@okhdfcbank · Ref: UTR…`) when present, keeping `@media print` pure black-on-white with `tabular-nums`.

**Verification before marking Phase 10 ready for review:**
- `npx tsc --noEmit` and `npm run build` pass with 0 errors.
- Live browser check on Demo Medical Store covering:
  1. POS right-side card shows `cash`, `upi`, `card`, `bank`; entering an amount on `card` reveals optional `Last 4`, `Network`, and `RRN/Auth`; entering an amount on `upi` reveals `UTR` and `UPI ID`; entering an invalid `cardLast4` (`12`) or `upiId` (`bad`) is caught client-side before sending; saving & reloading a draft with split `card` + `upi` details preserves every field (then delete the test draft).
  2. Purchase Bill draft with an inline `card` payment (`last4`, `network`, `referenceNo`) saves, reloads cleanly with all fields, and deletes cleanly.
  3. Record Receipt / Record Payment modals show `Card` option and mode-conditional optional detail inputs (validating `cardLast4` / `upiId`).
  4. Zero horizontal overflow on `/pos` and `/purchases/new` at `1440px`, `1280px`, and `768px`, and `/print/receipts/:id` renders cleanly under `@media print`.

#### Phase 10 — v1.1.1 Client Updates (Iteration 1)
- **Status:** Ready for Review
- **Files touched:** `src/api/types.ts`, `src/api/sales.ts`, `src/api/purchases.ts`, `src/lib/payment-details.ts`, `src/features/payment-fields.tsx`, `src/features/settlement.tsx`, `src/features/sales/PosPage.tsx`, `src/features/sales/SalesPages.tsx`, `src/features/purchases/PurchasePages.tsx`, `src/features/parties/PartiesPages.tsx`, `src/features/print/PrintPage.tsx`
- **What changed:** Payment mode now includes card. Optional reference, UPI ID, card last 4, and card network are accepted only for the modes that allow them, and blank values are left off the payload. POS has a card row beside cash, UPI, and bank, and shows the extra fields only when that row has an amount or a saved detail. Purchase drafts, record receipt, and record payment do the same. Lists, the sale invoice, party ledgers, and voucher print show a short summary such as `Card · •••• 4242 (Visa) · Ref RRN123456`.
- **Verification:** `npx tsc --noEmit` and `npm run build` passed. On Demo Medical Store, a card amount on POS revealed last 4, network, and RRN, and a UPI amount revealed UTR and UPI ID. Last 4 `12` and UPI ID `bad` blocked Save draft and Save & post. A draft with UPI ₹5 / `UTR4321` / `ravi@okhdfcbank` and card ₹10 / `4242` / Visa / `RRN123456` reloaded with every field, then was deleted. A purchase draft for Karnataka Hygiene Distributors with a card payment `1111` / RuPay / `AUTH9` reloaded with those fields, then was deleted. Record receipt offers Card and disables Save and post when last 4 is `12`; nothing was posted. Horizontal overflow was 0 on `/pos` and `/purchases/new` at 1440, 1280, and 768. Print of posted `RCT/2026-27/0008` shows `Cash` and hides the screen chrome under `@media print`.
- **Blockers:** None. No card or UPI receipt was posted, so a voucher with last-4 or UTR text was not seen on paper.
- **Supervisor review:** **Approved (Iteration 1) — Phase 10 (v1.1.1) Complete.** Verified `npx tsc --noEmit` and `npm run build` pass (0 errors) and audited all 11 touched files (`types.ts`, `sales.ts`, `purchases.ts`, `payment-details.ts`, `payment-fields.tsx`, `settlement.tsx`, `PosPage.tsx`, `SalesPages.tsx`, `PurchasePages.tsx`, `PartiesPages.tsx`, `PrintPage.tsx`). Clean, modular implementation: `payment-details.ts` validates PCI-safe fields and strips incompatible fields per mode; `PosPage.tsx` adds the `card` slot alongside `cash`/`upi`/`bank`, expands optional details only when active, hydrates and tracks them in `draftKey`; `SettlementModal`, `PurchasePages.tsx`, `SalesPages.tsx`, `PartiesPages.tsx`, and `VoucherPrint` all handle `card` mode and render `formatPaymentSummary` consistently. Clear to proceed to **Phase 11** (v1.2 Reports & Exports).

---

### Phase 11 — v1.2 Client Updates: Reports (Sales, Purchase, Stock Valuation, Expiry) + Excel & PDF Export

> **Backend Readiness:** Complete & tested (`backend/docs/v1.2-reports-api-plan.md`, 91/91 automated tests passing + manual checks R1–R18 verified including Hindi Devanagari + `₹` in PDFs and `summary.unappliedCreditTotal`). Read **Section 2, Section 6 & Section 7** of `backend/docs/v1.2-reports-api-plan.md` before coding.

**Goal:** Add a dedicated **Reports** workspace in the client (`/reports` with tabs or routes for **Sales**, **Purchases**, **Stock Valuation**, and **Expiry**) with full filtering, KPI summary strips, paginated tables, and 1-click **Export Excel (`.xlsx`)** and **Export PDF (`.pdf`)** downloads.

**Scope & Exact Tasks:**

1. **Binary Download Helper (`src/api/http.ts`) & Reports API Client (`src/api/reports.ts`, `src/api/types.ts`):**
   - In `src/api/http.ts`, add `apiDownload(path: string, fallbackName: string): Promise<string>` using `API_BASE`, `credentials: "include"`, reusing the exact `401` redirect and `429` `RateLimitError` handling, parsing JSON error bodies into `ApiError` on `!response.ok`, extracting the filename from `Content-Disposition` (exposed via CORS), triggering a browser blob download, and revoking the object URL.
   - Add strongly typed report interfaces in `src/api/types.ts` matching Section 2 & Section 7 of `backend/docs/v1.2-reports-api-plan.md` (`ReportResponse<S, R>`, `SalesReportRow`, `SalesReportSummary`, `PurchaseReportRow`, `PurchaseReportSummary`, `StockReportRow`, `StockReportSummary`, `ExpiryReportRow`, `ExpiryReportSummary`), including `unappliedCreditTotal: number | null` on `SalesReportSummary` and `PurchaseReportSummary`, and party display names on `meta.filters`.
   - Create `src/api/reports.ts` exposing `getSalesReport`, `getPurchaseReport`, `getStockReport`, `getExpiryReport`, and `downloadReport(companyId, report, format, params)` (stripping `limit` / `offset` before calling `/reports/:report/export?format=xlsx|pdf`).

2. **Navigation & Routing (`src/components/layout/nav.ts`, `src/App.tsx`):**
   - Add **Reports** to the sidebar navigation (e.g., under a `Reports` nav item with `BarChart3` / `FileSpreadsheet` icon linking to `/reports`, automatically included in the command palette `COMMANDS`).
   - Register `/reports` (and optional `/reports/:tab` or `?tab=sales|purchases|stock|expiry`) in `src/App.tsx`.

3. **Reports Workspace (`src/features/reports/ReportsPage.tsx`):**
   - Clean tab bar switching between **Sales**, **Purchases**, **Stock Valuation**, and **Expiry** (preserve active tab in URL query param `?tab=` so links/refresh work cleanly).
   - Shared **Export bar** in header/toolbar with two crisp buttons: **Export Excel** (`.xlsx`) and **Export PDF** (`.pdf`), showing loading state while downloading, disabling with a clear inline warning if `total > 10000` (matching the server's 10,000-row export cap), and displaying any `400` server error verbatim in `<ErrorBanner>`.
   - **Sales Report tab:**
     - **Filters:** `From date` & `To date` (default 1st of current IST month to `todayISO()`, plus quick presets: `This month`, `Last 30 days`, `This FY`), `Sale type` (`All / Retail / Wholesale`), `Supply` (`All / Intra-state / Inter-state`), `Payment status` (`All / Paid / Due`), `Customer` picker, `Staff` picker. Reset to offset `0` on any filter change.
     - **KPI Summary strip** (reads `summary` across all matching rows, never just the current page): `Invoices` (with retail/wholesale split), `Taxable`, `Total GST` (CGST/SGST/IGST subtitle), `Grand Total`, `Paid + Credit Notes`, `Document Due`, and — **whenever `summary.unappliedCreditTotal !== null` (customer filtered)** — an additional KPI card **`Unapplied credit (all dates)`** right next to `Document Due` (matching Section 7 guidance!).
     - **Table columns (`tabular-nums`):** `Date`, `Invoice` (links to `/sales/:id`), `Customer` (+ GSTIN muted subtitle), `Staff`, `Type` (`retail`/`wholesale` + `intra`/`inter`), `Bill Disc.`, `Taxable`, `GST` (`CGST/SGST` or `IGST`), `Grand Total`, `Paid`, `Cr. Notes`, `Due`.
   - **Purchases Report tab:**
     - **Filters:** `From date` & `To date` (with same quick presets), `Supply` (`All / Intra / Inter`), `Payment status` (`All / Paid / Due`), `Supplier` picker.
     - **KPI Summary strip:** `Bills`, `Taxable`, `Total ITC (GST)`, `Grand Total`, `Paid + Debit Notes`, `Document Due`, and — **whenever `summary.unappliedCreditTotal !== null` (supplier filtered)** — **`Unapplied credit (all dates)`** right next to `Document Due`.
     - **Table columns (`tabular-nums`):** `Date`, `Bill` (links to `/purchases/:id`), `Supplier` (+ GSTIN subtitle), `Supply`, `Bill Disc.`, `Taxable`, `GST`, `Grand Total`, `Paid`, `Dr. Notes`, `Due`.
   - **Stock Valuation Report tab:**
     - **Filters:** `Expired as of` date input (explicitly labelled **"Expired as of"** per Section 7 — since quantities are current stock and `asOfDate` only classifies expired vs sellable!), `Stock status` (`In stock` default / `Zero stock` / `All`), `GST %` (`All` / slabs), `Status` (`Active` default / `Inactive` / `All`), `Search` (debounced name / SKU / HSN).
     - **KPI Summary strip:** `Products` (in-stock / zero-stock counts), `Total Qty`, `Stock Value (Cost)`, `Sellable Value (Cost)`, `Expired Value (Cost)` (highlight in muted red if `> 0`).
     - **Table columns (`tabular-nums`):** `Product / SKU` (links to `/products/:id`), `HSN`, `GST %`, `Lots`, `On Hand`, `Sellable`, `Expired`, `Avg Cost`, `Value (Cost)`, `Next MRP` (`formatRate`).
   - **Expiry Report tab:**
     - **Filters:** `As of date`, `Status` (`At risk (default)` / `Expired` / `Expiring soon` / `Valid` / `All`), `Within days` (presets `7 / 30 / 60 / 90` + custom integer `1..365`), `Search` (debounced product / SKU / batch).
     - **KPI Summary strip:** `Lots`, `Expired Lots` (with `Expired Value at Cost` in red if `> 0`), `Expiring Soon Lots` (with `Expiring Soon Value at Cost` in amber if `> 0`), `Total Value at Cost`.
     - **Table columns (`tabular-nums`):** `Product / SKU`, `Batch`, `Expiry Date`, `Days` (badge: red `"Expired Xd ago"` when `< 0`, amber `"Today"` when `0` or `"Xd"` when `expiring_soon`, green/neutral when `valid`), `Qty`, `Unit Cost`, `MRP` (`formatRate`), `Value (Cost)`, `Source` (links to `/purchases/:id` or `/opening-stocks/:id`).
   - Pagination (`limit` `25/50/100`) on all 4 tabs using the existing `<Pagination>` component.

**Verification before marking Phase 11 ready for review:**
- `npx tsc --noEmit` and `npm run build` pass with 0 errors.
- Live browser check on Demo Medical Store covering:
  1. All 4 tabs (`/reports?tab=sales`, `purchases`, `stock`, `expiry`) load cleanly, display KPI summaries + rows, and handle filter changes + pagination cleanly.
  2. Filtering Purchases or Sales by a party shows the `Unapplied credit (all dates)` KPI card cleanly; clearing the party hides it.
  3. Clicking **Export Excel** and **Export PDF** downloads valid `.xlsx` and `.pdf` files using the `Content-Disposition` filename (and invalid date range `fromDate > toDate` surfaces the 400 error in `<ErrorBanner>`).
  4. Zero horizontal overflow at `1440px`, `1280px`, and `768px`.

#### Phase 11 — v1.2 Client Updates (Iteration 1)
- **Status:** Ready for Review
- **Files touched:** `src/api/http.ts`, `src/api/types.ts`, `src/api/reports.ts`, `src/components/layout/nav.ts`, `src/App.tsx`, `src/components/ui/ui.tsx`, `src/features/reports/ReportsPage.tsx`
- **What changed:** Reports is in the sidebar and the command palette, at `/reports?tab=sales|purchases|stock|expiry`. Each tab has its own filters, KPI strip from `summary`, and a 25/50/100 page size. A customer or supplier filter shows **Unapplied credit (all dates)** and Clear hides it. Export Excel and Export PDF download the file named in `Content-Disposition`, and a date range with `fromDate` after `toDate` shows the server 400 in the error banner. A tab stays mounted after it is opened, so switching away does not wipe its filters.
- **Verification:** `npx tsc --noEmit` and `npm run build` passed (`dist/assets/index-D_HhTIg1.js`). On Demo Medical Store, Sales this month showed 16 invoices (taxable ₹5,690.34, document due ₹4,365.00) and This FY kept 1 Apr 2026 after a trip to Purchases. Filtering Sales by Ravi Traders showed Unapplied credit ₹0.00 beside document due ₹760.00; Clear hid the card. Purchases this month showed 4 bills; filtering Pune Pharma Agency showed Unapplied credit ₹0.00 on an empty result, and Clear hid it. Stock valuation, labelled Expired as of, showed 4 in-stock products and ₹24.00 expired value; GST 12% narrowed it to Cough Syrup and Paracetamol, and the page size changed to 50. Expiry at risk showed Paracetamol lot PCM-OLD as “Expired 40d ago”, value ₹24.00, linked to OS/2026-27/0001. Export Excel saved `sales-2026-12-01-to-2026-12-10.xlsx` (PK header, 8,737 bytes) and Export PDF saved `sales-2026-12-01-to-2026-12-10.pdf` (`%PDF-1.3`, 20,955 bytes). From date 20 Dec 2026 against to date 10 Dec 2026 showed `fromDate cannot be after toDate`. Horizontal overflow was 0 at 1440, 1280, and 768. Nothing was posted.
- **Blockers:** None. Every report on this shop has fewer than 25 rows, so Next stays disabled and the footer reads one page (sales FY 19, purchases 4, stock 4, expiry 1). The 10,000-row export warning was not provoked.
- **Supervisor review:** **Changes Requested (Iteration 1).** Build/typecheck pass (`npx tsc --noEmit && npm run build`) and the API client (`http.ts` `apiDownload`, `reports.ts`, `types.ts`), nav/routing, pagination, KPI cards (`Unapplied credit (all dates)`), and table columns all match the v1.2 spec accurately. Please fix 4 small UI/state issues in `src/features/reports/ReportsPage.tsx` before approval:
  1. **Missing vertical spacing inside tab wrappers (`ReportsPage.tsx:70-73`):** Each `<div hidden={tab !== "..."}>` wraps a fragment (`<ErrorBanner>`, filter `<Card>`, KPI grid, table `<Card>`) without `className="space-y-4"`, so `PageBody`'s `space-y-4` no longer applies between those sections and they touch with 0px gap. Add `className="space-y-4"` to each tab wrapper `<div>`.
  2. **Stale party/staff filters across shop switch:** If a user filters Sales/Purchases by customer/supplier/staff and switches shops via the sidebar switcher, the old shop's `customerId`/`supplierId`/`staffId` remains in state. Key the mounted tab panels (or inner workspace) on `companyId` (or reset state on `companyId` change) so switching shops cleanly resets filters/offsets.
  3. **Stale `exportError` after filter change (`useReportExport`, `ReportsPage.tsx:79-102`):** Once an export fails (e.g. `fromDate > toDate`), `exportError` stays displayed even after the user fixes the filters and the query succeeds. Clear `exportError` when `paramsKey` changes (`useEffect(() => setExportError(null), [paramsKey])`).
  4. **Unnecessary `/reports/sales` fetch on direct non-sales URL (`ReportsPage.tsx:40`):** `useState<TabId[]>(["sales"])` always mounts `SalesReport` first even when opening `/reports?tab=stock` or `/reports?tab=expiry`. Initialize with `useState<TabId[]>(() => [tab])`.

#### Phase 11 — v1.2 Client Updates (Iteration 2)
- **Status:** Ready for Review
- **Files touched:** `src/features/reports/ReportsPage.tsx`
- **What changed:** Each tab wrapper has `space-y-4`, so the filter card, KPI strip, and table are 16px apart. The report panels remount when `companyId` changes, which clears a customer, supplier, or staff filter from the previous shop. A failed export message clears when the filters change. Opening `/reports?tab=stock` mounts Stock first and does not request Sales.
- **Verification:** `npx tsc --noEmit` and `npm run build` passed (`dist/assets/index-B8DzIkWR.js`). On Demo Medical Store, a direct load of `/reports?tab=stock` requested only `/reports/stock` and showed 16px between the filter card, the KPI strip, and the table. Export Excel with from date 20 Dec 2026 and to date 10 Dec 2026 showed `fromDate cannot be after toDate`; This month cleared that message and brought the invoices back. Sales filtered by Ravi Traders and Phase2 Clerk, then switched to Sharma Medical Store, requested `/reports/sales` with no `customerId` or `staffId`, and the customer and staff controls were empty. The switcher was returned to Demo Medical Store. Nothing was posted.
- **Blockers:** None.
- **Supervisor review:** **Approved (Iteration 2) — Phase 11 (v1.2 Reports & Exports) Complete.** Verified `npx tsc --noEmit` and `npm run build` pass (0 errors) and confirmed all 4 Iteration 1 items are cleanly fixed in `src/features/reports/ReportsPage.tsx` (`space-y-4` on tab wrappers, `key={companyId}` remount on shop switch, clearing `exportError` on `paramsKey` change, and lazy `visited` initialization from `tab`). All v1.2 backend + client deliverables are signed off.

---

### Phase 12 — v1.3 Client Updates: Separate Service Invoice Series, Business Logo & Sales Payment-Mode Breakdown

> **Backend Readiness:** **Complete & tested** (`backend/docs/v1.3-series-logo-sales-payments-api-plan.md`, migration `010_service_series_and_company_logo.sql` applied on dev, API version `1.3.0`, 97/97 automated e2e tests passing + V1–V14 manual checks verified). **Read Section 7 of `backend/docs/v1.3-series-logo-sales-payments-api-plan.md` before coding** — it contains the final verified contract details.

**Goal:** Wire the three v1.3 client features cleanly:
1. Company-level toggle for separate physical vs service sale invoice series + `service_sale_invoice` series configuration + POS mixed-invoice guard.
2. Business-level PNG/JPEG logo uploader in Company Settings + authenticated logo display on Sale Invoices, Credit Notes, and Receipt prints.
3. Payment-mode breakdown (**"Payments against these invoices"**: `Cash`, `UPI`, `Card`, `Bank`, `Credit applied`, `Total paid`) section at the bottom of the Sales Report.

**Scope & Exact Tasks:**

1. **Types & API Clients (`src/api/types.ts`, `src/api/companies.ts`, `src/api/http.ts`):**
   - Extend `Company` with `separateServiceSeries: boolean`, `hasLogo: boolean`, `logoUpdatedAt: string | null`.
   - Extend `CompanyInput` with optional `separateServiceSeries?: boolean`.
   - Extend `DocType` with `"service_sale_invoice"`.
   - Extend `PrintDocument["company"]` (shared with `PrintVoucher["company"]`) with `hasLogo: boolean`, `logoUpdatedAt: string | null`.
   - Add `SalesPaymentModeRow` & `SalesPaymentBreakdown` types and optional `paymentBreakdown?: SalesPaymentBreakdown` on `ReportResponse` (present on `GET /reports/sales`).
   - In `src/api/companies.ts` (reusing `401` / `429` / `ApiError` handling from `src/api/http.ts`):
     - `uploadCompanyLogo(companyId: string, file: File): Promise<Company>` — `PUT /companies/:companyId/logo` sending the `File` itself as the request body (NOT FormData) with `Content-Type: file.type` and `credentials: "include"`.
     - `deleteCompanyLogo(companyId: string): Promise<Company>` — `DELETE /companies/:companyId/logo`.
     - `fetchCompanyLogoBlob(companyId: string, logoUpdatedAt: string | null): Promise<Blob | null>` — `GET /companies/:companyId/logo?v=<logoUpdatedAt>` with `credentials: "include"` (returns `null` on `404`). Create a tiny shared hook `useCompanyLogoUrl(companyId, hasLogo, logoUpdatedAt)` that fetches the blob via React Query / effect, returns an object URL (`URL.createObjectURL(blob)`), and revokes it cleanly on change/unmount. *(Do NOT rely on a plain `<img src={apiUrl}>` because production cross-origin image requests may omit the session cookie.)*

2. **Company Settings (`src/features/settings/CompanySettingsPage.tsx`, `src/components/forms/CompanyFields.tsx`):**
   - **Business Logo card** (Owner-only):
     - Shows current logo preview via `useCompanyLogoUrl(companyId, company.hasLogo, company.logoUpdatedAt)` when `company.hasLogo` is true, or a clean placeholder when none.
     - File picker (`accept="image/png,image/jpeg"`) with clear hint: *"PNG or JPEG, up to 512 KB and 2048 × 2048 px. Shown on sale invoices, credit notes, receipts, and PDF reports."* Validate type (`image/png` | `image/jpeg`) and size (`<= 512 KB`) client-side before uploading, show loading state, toast on success, inline `<ErrorBanner>` for any 400 (including pixel-limit errors), and a **Remove logo** button when `company.hasLogo` is true.
     - Invalidate `["companies"]` on upload/delete so shop context refreshes everywhere immediately.
   - **Separate Service Series setting:**
     - Add a clear `<Switch>` toggle in Shop Profile (or Document Number Series card): **"Use separate invoice series for services"** (`separateServiceSeries`) with concise help text (*"When on, service bills use the Service invoice series and physical goods + services cannot be mixed on the same invoice."*).
     - If saving `separateServiceSeries: true` returns `409` (prefix clash with `SRV`), surface the server error message verbatim in `<ErrorBanner>` so the owner knows to change the `Service invoice` prefix in Document Number Series first.
     - Update `DOC_NAMES` in `CompanySettingsPage.tsx` with `service_sale_invoice: "Service invoice"`.
     - Display `service_sale_invoice` in Document Number Series (all 8 doc types are returned by `GET /document-series`; when `company.separateServiceSeries` is `false`, add a subtle muted subtitle *"Used only when separate service series is enabled"* so it's clear and discoverable).

3. **POS Mixed-Invoice Guard (`src/features/sales/PosPage.tsx`):**
   - When `company.separateServiceSeries` is `true`:
     - Compute `hasPhysical` and `hasService` over `lines` (`const mixedBlocked = company.separateServiceSeries && hasPhysical && hasService`).
     - When `mixedBlocked` is `true` (e.g., opening a pre-existing mixed draft created before the setting was turned on): show a clear inline `<ErrorBanner>` (*"Separate service series is on — put physical products and services on separate invoices."*) and disable **Save draft** and **Save & post**.
     - When the cart already has physical items (or service items) and `company.separateServiceSeries` is `true`, if the cashier picks an opposite-type item from search or quick shelf, show an immediate warning/toast instead of silently adding a blocked line.
     - Show a subtle badge near the POS header/summary indicating which series will be used (`Goods series` vs `Service series`) when `company.separateServiceSeries` is `true` and lines are non-empty.

4. **Logo on Printed Documents (`src/features/print/PrintPage.tsx`):**
   - Use `useCompanyLogoUrl(companyId, showLogo, doc.company.logoUpdatedAt)` where `showLogo` is `doc.company.hasLogo && (doc.kind === "sale_invoice" || doc.kind === "credit_note" || doc.kind === "receipt")`.
   - On **`TaxPrint`** (`sale_invoice`, `credit_note`) and **`VoucherPrint`** (`receipt`): when the logo URL is loaded, render `<img src={logoUrl} alt={doc.company.legalName} className="max-h-14 max-w-[160px] object-contain" />` cleanly aligned in the print header (e.g., flex header with company name/address/GSTIN on the left and logo on the right, pure crisp `@media print`).
   - Do not request `/logo` when `!doc.company.hasLogo` (zero 404 console errors).

5. **Payment Mode Breakdown at Bottom of Sales Report (`src/features/reports/ReportsPage.tsx`):**
   - Below the Sales Report table `<Card>` (when `query.data?.paymentBreakdown` is present), render a crisp **"Payments against these invoices"** `<Card>` (matching the Excel/PDF export heading):
     - Shows `Cash`, `UPI`, `Card`, `Bank` (with receipt counts and `tabular-nums` amounts), `Credit applied` (count & amount, shown when `creditAppliedAmount > 0` or muted row), and a bold **`Total paid`** row (`formatINR(paymentBreakdown.totalSettled)`), reconciling directly with the KPI strip's `Paid` figure.
     - Concise subtitle: *"Posted receipts on the matching invoices above (regardless of receipt date) plus applied credit."*

**Verification before marking Phase 12 ready for review:**
- `npx tsc --noEmit` and `npm run build` pass with 0 errors.
- Live browser check on Demo Medical Store (and/or `TEST V13 Shop`) covering:
  1. Company Settings: upload a PNG logo → preview renders via authenticated blob URL → appears cleanly on `/print/sale-invoices/:id`, `/print/receipts/:id`, and `/print/credit-notes/:id` under `@media print` → remove logo → preview clears and prints render with zero 404s.
  2. Company Settings: toggle `Use separate invoice series for services` on → `Service invoice` series (`SRV`) visible/configurable → POS blocks mixing physical + service items with a clear message and shows series badge → toggle back off cleanly.
  3. Reports → Sales: bottom **"Payments against these invoices"** card shows Cash / UPI / Card / Bank / Credit applied + Total paid matching the KPI strip across filters (and Excel/PDF exports include it).
  4. Zero horizontal overflow at `1440px`, `1280px`, and `768px`.

#### Phase 12 — v1.3 Client Updates (Iteration 1)
- **Status:** Ready for Review
- **Files touched:** `src/api/http.ts`, `src/api/types.ts`, `src/api/companies.ts`, `src/lib/company-logo.ts`, `src/features/settings/CompanySettingsPage.tsx`, `src/features/sales/PosPage.tsx`, `src/features/print/PrintPage.tsx`, `src/features/reports/ReportsPage.tsx`
- **What changed:** Company settings has an owner-only logo card and a separate-service-series switch. The logo is uploaded as the file body and shown through an authenticated blob URL on sale invoices, credit notes, and receipts. With the series on, POS refuses a mixed cart, blocks save and post on an existing mixed draft, and shows a Goods series or Service series badge. The sales report ends with Payments against these invoices, and Total paid matches the Paid figure.
- **Verification:** `npx tsc --noEmit` and `npm run build` passed (`dist/assets/index-BsPK7z7H.js`). On Demo Medical Store, an 80×40 PNG previewed from a `blob:` URL and appeared on INV/2026-27/0019, RCT/2026-27/0008, and CN/2026-27/0005. Under print media the sale logo stayed 40px tall and the print chrome was hidden. Purchase bill PB/2026-27/0006 did not request `/logo`. After Remove logo, the preview read No logo and a reload of INV/2026-27/0019 made no `/logo` request and reported no failed resources. Service invoice showed prefix SRV and the muted “used only when enabled” line while the switch was off. Turning the switch on cleared that line with no 409. POS with Paracetamol showed Goods series and refused Health Checkup with “Separate service series is on — put physical products and services on separate invoices.” A mixed draft saved while the switch was off, then reopened with the switch on, showed that banner and disabled Save draft and Post & print. That draft was deleted (a later GET returned 404) and the switch was turned off. Sales this month showed Cash 4 / ₹1,270.00, UPI 1 / ₹100.00, Card 0 / ₹0.00, Bank 1 / ₹136.00, Credit applied 2 / ₹230.00, Total paid ₹1,736.00, matching Paid ₹1,736.00 (`paidTotal` 1736). From date 10 Dec 2026 changed the card and the Paid KPI to ₹0.00; restoring 1 Dec 2026 brought ₹1,736.00 back. Excel was a PK file of 8,998 bytes with the heading in `xl/sharedStrings.xml`. PDF was `%PDF-1.3`, 22,627 bytes, and its decoded text included “Payments against these invoices” and “Total paid 1,736.00”. Horizontal overflow was 0 at 1440, 1280, and 768 on Reports, Company Settings, POS, and the sale print. Nothing was posted. The logo is removed and the series switch is off.
- **Blockers:** None. The SRV prefix clash 409 was not provoked: on this shop the next service invoice is SRV/2026-27/0001 and the prefix is not locked. TEST V13 Clash Shop was not used.
- **Supervisor review:** **Approved (Iteration 1) — Phase 12 (v1.3 Client Updates) Complete.** Verified `npx tsc --noEmit` and `npm run build` pass (0 errors) and audited all 8 touched files (`http.ts`, `types.ts`, `companies.ts`, `company-logo.ts`, `CompanySettingsPage.tsx`, `PosPage.tsx`, `PrintPage.tsx`, `ReportsPage.tsx`). Clean, faithful implementation of the v1.3 contract: `apiBlob` + `useCompanyLogoUrl` handle authenticated blob URLs with proper object-URL cleanup and zero 404s; `CompanySettingsPage` adds the owner-only `Business logo` uploader/remover, `Use separate invoice series for services` toggle (surfacing 409 clashes cleanly), and `Service invoice` (`SRV`) series row; `PosPage` blocks mixed carts on pick, save, and post while showing the active series badge; `PrintPage` renders the logo on sale invoices, credit notes, and receipts; `ReportsPage` displays **"Payments against these invoices"** reconciling with `Paid`. All v1.3 backend + client deliverables are signed off.

---

### Phase 13 — v1.4 Client Part 1: Billing API, Subscription Page, Offers/Coupons, Razorpay Checkout & Invoice PDFs

> **Backend Readiness:** **Complete & tested** (`backend/docs/v1.4-paywall-billing-api-plan.md` §11, migration `011_billing_paywall.sql` applied on dev, API version `1.4.1`, 111/111 automated e2e tests + B1–B16 & A1–A16 manual checks passed). **Read Section 11 of `backend/docs/v1.4-paywall-billing-api-plan.md` before coding** — it is the source of truth for response shapes and checkout/polling semantics.
> **Split note:** v1.4 client work is split into **Phase 13** (Billing API + `/billing` page + Razorpay Checkout + Invoice PDFs) and **Phase 14** (global billing banner + read-only paywall mode across all screens + `402 SUBSCRIPTION_REQUIRED` recovery). Finish and verify Phase 13 first before starting Phase 14.

**Goal:** Give every business a clean `/billing` screen showing current subscription/trial validity, annual plan pricing with automatic seasonal discounts, live coupon validation, Razorpay Checkout (plus 100%-off instant activation and webhook polling fallback), and downloadable GST Tax Invoice PDFs.

**Scope & Exact Tasks:**

1. **Types & Billing API Client (`src/api/types.ts`, `src/api/billing.ts`):**
   - Extend `Company` in `src/api/types.ts` with `billing: CompanyBilling`:
     ```ts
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
     ```
   - Add billing types matching the verified backend contract (`billing-store.ts`, `quote.ts`, `billing.service.ts`):
     - `AppliedOffer`: `{ id, kind: "seasonal" | "coupon", name, code: string | null, discountType: "percent" | "flat", discountPercent: number | null, discountAmountPaise: number | null, maxDiscountPaise: number | null }`
     - `BillingQuote`: `{ planId, planCode, planName, planPriceId, intervalUnit: "day" | "month" | "year", intervalCount: number, baseAmountPaise: number, seasonalOffer: AppliedOffer | null, seasonalDiscountPaise: number, couponOffer: AppliedOffer | null, couponDiscountPaise: number, taxableAmountPaise: number, taxPercent: number, supplyType: "intra" | "inter", cgstPaise: number, sgstPaise: number, igstPaise: number, totalTaxPaise: number, totalAmountPaise: number, notice: string | null, amounts: { base: number; seasonalDiscount: number; couponDiscount: number; taxable: number; cgst: number; sgst: number; igst: number; totalTax: number; total: number } }`
     - `BillingPlan`: `{ id, code, name, description, amountPaise: number, taxPercent: number, intervalUnit: "day" | "month" | "year", intervalCount: number }`
     - `BillingOrder`: `{ id, companyId, status: "created" | "paid" | "failed" | "refunded" | "cancelled", paymentMethod: "razorpay" | "manual" | "free_coupon", planId, planCode, planName, currency: "INR", baseAmountPaise: number, seasonalOfferId: string | null, seasonalOfferName: string | null, seasonalDiscountPaise: number, couponOfferId: string | null, couponCode: string | null, couponDiscountPaise: number, taxableAmountPaise: number, taxPercent: number, supplyType: "intra" | "inter", cgstPaise: number, sgstPaise: number, igstPaise: number, totalAmountPaise: number, durationDays: number | null, invoiceNo: string | null, invoiceDate: string | null, periodStartsAt: string | null, periodEndsAt: string | null, razorpayOrderId: string | null, razorpayPaymentId: string | null, manualReference: string, note: string, paidAt: string | null, createdAt: string }`
     - `BillingStatusResponse`: `{ billing: CompanyBilling; plan: BillingPlan; quote: BillingQuote; onlinePaymentEnabled: boolean; orders: BillingOrder[] }`
     - `BillingCheckoutResponse`:
       - `{ mode: "free_activated"; order: BillingOrder; billing: CompanyBilling }`
       - `| { mode: "razorpay"; orderId: string; razorpayOrderId: string; keyId: string; amountPaise: number; currency: "INR"; prefill: { name: string; email: string; contact: string }; companyName: string; description: string }`
     - `BillingVerifyInput`: `{ orderId: string; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }`
   - Create `src/api/billing.ts`:
     - `getBillingStatus(companyId: string): Promise<BillingStatusResponse>` (`GET /companies/:companyId/billing/status`)
     - `quoteBilling(companyId: string, couponCode?: string): Promise<BillingQuote>` (`POST /companies/:companyId/billing/quote`, sending `{ couponCode }` when non-empty else `{}`)
     - `checkoutBilling(companyId: string, couponCode?: string): Promise<BillingCheckoutResponse>` (`POST /companies/:companyId/billing/checkout`)
     - `verifyBilling(companyId: string, input: BillingVerifyInput): Promise<{ order: BillingOrder; billing: CompanyBilling }>` (`POST /companies/:companyId/billing/verify`)
     - `downloadBillingInvoice(companyId: string, orderId: string, invoiceNo: string): Promise<string>` — uses existing `apiDownload(\`/companies/${companyId}/billing/orders/${orderId}/invoice.pdf\`, \`mRetail-Invoice-${invoiceNo.replaceAll("/", "-")}.pdf\`)`.

2. **Lazy Razorpay Checkout Loader (`src/lib/razorpay.ts`):**
   - Load `https://checkout.razorpay.com/v1/checkout.js` lazily ONLY when the owner clicks Pay on `/billing` (do NOT add a `<script>` tag to `index.html`, so non-billing pages stay 100% self-contained).
   - Memoize the loading promise, handle script load failure cleanly (clear the cached promise on error so retry works), and provide minimal TypeScript declarations for `window.Razorpay`.

3. **Navigation & Route (`src/components/layout/nav.ts`, `src/App.tsx`):**
   - Add `{ to: "/billing", label: "Billing", icon: ReceiptText }` (or `BadgeIndianRupee` / `Receipt` from `lucide-react`) under `"Shop & Team"` in `NAV` (so it also appears in `Ctrl+K` Command Palette).
   - Register `<Route path="billing" element={<BillingPage />} />` inside `OperationsShell` in `src/App.tsx`.

4. **Billing Page (`src/features/billing/BillingPage.tsx`):**
   - Key state cleanly on `companyId` (switching shops resets any entered coupon, quote error, and polling timer cleanly!).
   - **Section A — Current Subscription Card:**
     - Status badge: `Trialing` (amber/blue), `Active` (green), `Grace period` (amber when `inGracePeriod`), `Expired` (red), or `No subscription` (red/neutral when `status === "none"`).
     - Shows plan name, validity window (`startsAt` → `endsAt`, formatted cleanly in IST date), and `daysRemaining` (e.g., `"14 days left"` / `"Expires on 04 Jan 2027"`).
     - When `billing.status === "active"` or `"trialing"`, include a short reassuring note: *"Renewing early adds 1 full year to your current end date — you keep every remaining day."*
   - **Section B — Subscribe / Renew Card (Owner-only action; non-owners see plan info read-only with Pay & coupon hidden):**
     - Displays `plan.name` (`mRetail Annual`), `plan.description`, base price (`₹12,000.00 / year + 18% GST`).
     - **Coupon input row** (Owner-only): uppercase text input + **Apply** button + **Remove** button when a coupon is applied.
       - Calls `POST /billing/quote` with trimmed uppercase `couponCode`.
       - Surfaces any `400` server error verbatim inline (e.g. invalid/expired/already-used coupon) without wiping the base quote.
       - When `quote.notice` is non-null (e.g., seasonal offer saves more than the entered coupon), show a clear info callout displaying `quote.notice` verbatim.
     - **Live Price Breakdown table (`tabular-nums`, using `quote.amounts` + `formatINR`):**
       - Base price (`quote.amounts.base`)
       - Seasonal discount row (when `quote.seasonalDiscountPaise > 0`, showing `quote.seasonalOffer?.name` and `- ₹...`)
       - Coupon discount row (when `quote.couponDiscountPaise > 0`, showing `quote.couponOffer?.code` and `- ₹...`)
       - Taxable amount (`quote.amounts.taxable`)
       - GST row(s): if `quote.supplyType === "intra"` show `CGST (9%)` + `SGST (9%)`; if `"inter"` show `IGST (18%)` (using `quote.taxPercent / 2` and `quote.taxPercent`).
       - Bold **Total payable** (`quote.amounts.total`).
     - **Primary CTA button** (Owner-only):
       - Label: `"Activate free"` when `quote.totalAmountPaise === 0`; otherwise `"Renew now"` (if `billing.status === "active"`) or `"Subscribe now"` (if `trialing`/`expired`/`none`).
       - If `!data.onlinePaymentEnabled && quote.totalAmountPaise > 0`: disable Pay button and show a muted inline note (*"Online payments are currently unavailable. Please contact support to activate this business."*). Note: 100%-off coupons (`totalAmountPaise === 0`) MUST remain clickable even when `onlinePaymentEnabled === false`!
       - **Checkout flow on click:**
         1. Call `POST /billing/checkout` with applied `couponCode` (if any).
         2. If `result.mode === "free_activated"`: toast success, clear applied coupon, invalidate `["companies"]` and `["billing", companyId]`.
         3. If `result.mode === "razorpay"`: load `checkout.js` via `src/lib/razorpay.ts`, open `new window.Razorpay({ key: result.keyId, order_id: result.razorpayOrderId, amount: result.amountPaise, currency: result.currency, name: result.companyName || "mRetail", description: result.description, prefill: result.prefill, handler, modal: { ondismiss } })`.
            - **`handler(response)`:** immediately call `POST /billing/verify` with `{ orderId: result.orderId, razorpayOrderId: response.razorpay_order_id, razorpayPaymentId: response.razorpay_payment_id, razorpaySignature: response.razorpay_signature }`; on success toast *"Subscription activated"*, invalidate `["companies"]` and `["billing", companyId]`; on error show `<ErrorBanner>` and offer polling check.
            - **Webhook polling fallback (modal dismissed / UPI redirect without handler):** when `ondismiss` fires after opening Checkout (without `handler` having completed), start a clean cancellable poll (`GET /billing/status` every 3 seconds, up to 20 attempts / 60 seconds) showing an inline status banner (*"Checking payment status…"* / *"Payment received, activating…"*) with a **Stop checking** button. Stop immediately if the order transitions to `"paid"` (toast success + invalidate `["companies"]` & `["billing", companyId]`), or on unmount / shop switch.
   - **Section C — Orders & Invoices Table:**
     - Columns (`tabular-nums`): `Date`, `Invoice No`, `Plan & Period`, `Method` (`Razorpay` / `Manual` / `Free coupon`), `Status` badge (`paid`, `created`, `failed`, `refunded`, `cancelled`), `Total` (`formatINR(order.totalAmountPaise / 100)`), and **Invoice PDF** action.
     - Show **Download PDF** button ONLY when `order.invoiceNo !== null` (₹0 / comp / unpaid orders have no invoice PDF and show `—`). Clicking calls `downloadBillingInvoice(...)` with per-row loading state and `<ErrorBanner>` on failure.
     - Show empty state when `orders.length === 0`.

**Verification before marking Phase 13 ready for review:**
- `npx tsc --noEmit` and `npm run build` pass with 0 errors.
- Live browser check on dev covering:
  1. Navigate to `/billing` from sidebar and via `Ctrl+K` Command Palette; verify current subscription card (`status`, dates, `daysRemaining`), plan price (`₹12,000.00`), GST breakdown (intra vs inter), and orders list render accurately.
  2. Test coupon input with an invalid code → verbatim `400` error shown inline without clearing base quote.
  3. On a shop with a paid order that has `invoiceNo` (or test order), verify **Download PDF** downloads a valid `.pdf` file (`%PDF-`) and ₹0 / comp orders show `—` instead of a broken button.
  4. Switching shops on `/billing` resets coupon input/errors and loads the new shop's billing status cleanly.
  5. Zero horizontal overflow at `1440px`, `1280px`, and `768px`.

#### Phase 13 — v1.4 Client Part 1 (Iteration 1)
- **Status:** Ready for Review
- **Files touched:** `src/api/types.ts`, `src/api/billing.ts`, `src/lib/razorpay.ts`, `src/components/layout/nav.ts`, `src/App.tsx`, `src/features/billing/BillingPage.tsx`
- **What changed:** Billing is in Shop & Team and the command palette, at `/billing`. The page shows the current subscription, the annual plan with a live GST breakdown, an owner-only coupon field, and the orders table. Razorpay Checkout loads only when Pay is clicked. A 100% coupon can activate without online payment. Invoice PDFs download through the existing credentialed download helper. Switching shops remounts the page, so a coupon and any payment poll do not carry over.
- **Verification:** `npx tsc --noEmit` and `npm run build` passed (`dist/assets/index-p0QFBpiG.js`). On Demo Medical Store, Billing opened from the sidebar and from the command palette. The card showed Trialing, mRetail Annual, 21 Dec 2026 → 04 Jan 2027, 12 days left, and Expires on 04 Jan 2027. The plan price was ₹12,000.00 / year + 18% GST, with IGST (18%) ₹2,160.00 and Total payable ₹14,160.00. Applying `NOTAREALCODE` showed `Invalid coupon code` and left the base quote and total unchanged. Switching to Sharma Medical Store cleared that coupon and error and loaded Sharma’s trialing status. TEST V14 State19 Shop showed Active, Renew now, CGST (9%) ₹1,080.00 and SGST (9%) ₹1,080.00, and invoice MRB/2026-27/0001. Download PDF saved `mRetail-Invoice-MRB-2026-27-0001.pdf` (`%PDF-`, 20,091 bytes). TEST V14 None Shop 2 listed three paid invoices with Download PDF, and two ₹0.00 manual orders showed `—` with no download button. Horizontal overflow on `/billing` was 0 at 1440, 1280, and 768. The switcher was returned to Demo Medical Store. No checkout was started and nothing was posted.
- **Blockers:** None. Demo Medical Store has no billing orders, so the invoice download and the ₹0 dash were checked on the existing TEST V14 shops. Razorpay Checkout was not opened, because that creates a payment order.
- **Supervisor review:** **Approved (Iteration 1) — Phase 13 (v1.4 Client Part 1) Complete.** Verified `npx tsc --noEmit` and `npm run build` pass (0 errors) and audited all 6 touched files (`types.ts`, `billing.ts`, `razorpay.ts`, `nav.ts`, `App.tsx`, `BillingPage.tsx`). Clean, faithful implementation of the v1.4 billing contract: `/billing` added to sidebar & command palette; `key={companyId}` cleanly resets coupon state and active payment polls on shop switch; `SubscriptionCard`, `PlanCard` (owner-only coupon/pay, verbatim 400 errors, `quote.notice`, intra/inter GST split, 100%-off instant activation even when online payment is disabled), lazy `loadRazorpay()` script loader with retryable error cleanup, `/billing/verify` + 60s cancellable webhook polling fallback, and authenticated Invoice PDF download hidden on ₹0/comp orders all work cleanly. Ready to proceed to **Phase 14**.

---

### Phase 14 — v1.4 Client Part 2: Global Billing Banner, Read-Only Paywall Mode & `402` Recovery


> **Prerequisite:** Phase 13 approved.
> **Goal:** Surface subscription/trial status across the app via a non-intrusive top banner, enforce clean read-only UI whenever `company.billing.readOnly === true` (keeping all reads, prints, exports, `/billing`, and Company Settings profile save working), and recover gracefully from mid-session `402 SUBSCRIPTION_REQUIRED` responses.

**Scope & Exact Tasks:**

1. **Global `402 SUBSCRIPTION_REQUIRED` Event Bus (`src/api/http.ts`, `src/lib/billing-bus.ts`):**
   - Extend `ApiError` in `src/api/http.ts` with optional `code?: string` parsed from `(body as { code?: unknown }).code`.
   - When `api()` (or `apiSend` / `apiDownload` / `apiBlob`) receives HTTP `402` with `code === "SUBSCRIPTION_REQUIRED"`:
     - Emit a `"subscription-required"` event on a tiny `src/lib/billing-bus.ts` listener bus (mirroring `src/lib/toast-bus.ts`), passing the server error message.
     - Still throw `ApiError(402, ...)` so calling mutation error handlers stop cleanly.
   - Subscribe once inside `OperationsShell` / `AuthGate` (so both `OperationsShell` and `PosShell` are covered!):
     - On `"subscription-required"`: invalidate `["companies"]` and `["billing"]`, show a warning toast with the server message, and navigate to `/billing` (if not already on `/billing`). Deduplicate rapid bursts (e.g. ignore duplicate triggers within 2 seconds).

2. **Global Billing Status Banner & Shop Switcher Indicator (`src/components/layout/shell.tsx`, `src/components/billing/BillingBanner.tsx`):**
   - Create a compact, crisp `BillingBanner` component reading `company.billing` and `company.role` from `useShop()`:
     - Hide completely when `billing.status === "active"` and `billing.daysRemaining > 15` and `!billing.readOnly`.
     - **Trialing (`billing.status === "trialing"`):** calm amber/slate info strip — *"Free trial — {daysRemaining} {day/days} left (ends {date})"* + **Subscribe** link to `/billing` (owner) or **View billing** (non-owner).
     - **Renewal reminder (`billing.status === "active" && billing.daysRemaining <= 15`):** amber strip — *"Subscription expires in {daysRemaining} {day/days} ({date})"* + **Renew now** link to `/billing`.
     - **Grace period (`billing.inGracePeriod`):** warm amber strip — *"Subscription ended — grace period active. Renew now to avoid read-only mode."* + **Renew now** link.
     - **Read-only (`billing.readOnly`):** distinct muted-red banner — *"Read-only mode — {status === 'none' ? 'this business has no active subscription' : 'your subscription has ended'}. Viewing, printing, and exports remain available."* + **Subscribe now** button to `/billing` (hidden only when already on `/billing` so it isn't redundant).
   - Mount `<BillingBanner />` at the top of both **`OperationsShell`** (above `<Outlet />`, `no-print`) and **`PosShell`** (so cashiers on `/pos` also see trial/expiry/read-only state immediately!).
   - In **`ShopSwitcher`** (`shell.tsx`), show a tiny muted pill (`Trial` / `Read-only`) next to shops that are `trialing` or `readOnly` so multi-shop owners can see status at a glance.
   - *(Note: `New shop` button in `ShopSwitcher` MUST stay enabled even if the currently selected shop is read-only — `POST /companies` is not scoped to the expired shop!)*

3. **Graceful Read-Only Mode Across Feature Pages (`const readOnly = company.billing.readOnly`):**
   - Add a tiny helper hook or property (`const { company } = useShop(); const billingReadOnly = company.billing.readOnly;`) and disable write actions cleanly while keeping **100% of viewing, filtering, printing, and Excel/PDF exports enabled**:
     - **POS (`src/features/sales/PosPage.tsx`):** combine `const readOnly = posted || company.billing.readOnly;` (keep **Print** / navigation working; disable Save draft, Save & post, Delete, and editing controls).
     - **Sales (`src/features/sales/SalesPages.tsx`):** on `SaleInvoicesListPage` disable **New sale** link/button; on `SaleInvoiceDetailPage` keep **Print** enabled and disable **Add receipt**, **Create credit note**, **Edit**, **Post**, **Delete**; on `ReceiptsPage` disable **New receipt** / **Post** / **Delete**; on `CreditNotesPage` & `CreditNoteEditPage` disable create/save/post/delete while keeping Print enabled.
     - **Purchases (`src/features/purchases/PurchasePages.tsx`):** on `PurchaseBillsListPage` & `PurchaseBillEditPage`, `PaymentsPage`, `DebitNotesPage` & `DebitNoteEditPage`, disable create/save/post/delete/add-payment while keeping view & Print enabled.
     - **Opening Stock (`src/features/opening-stock/OpeningStockPages.tsx`):** disable create/save/post/delete while keeping view enabled.
     - **Products (`src/features/products/ProductsPages.tsx`):** disable **New product**, **Save**, and active toggle while keeping search/view enabled.
     - **Units (`src/features/units/UnitsPage.tsx`), Staff (`src/features/staff/StaffPage.tsx`), Customers & Suppliers (`src/features/parties/PartiesPages.tsx`):** disable create/edit/toggle mutations while keeping list/detail/ledger views enabled.
     - **Company Settings (`src/features/settings/CompanySettingsPage.tsx`):**
       - **KEEP Shop Profile form (`PATCH /companies/:id`) ENABLED** even when `billingReadOnly` is `true`! (The backend explicitly marks `PATCH /companies/:companyId` with `@BypassSubscription()` so owners can fix their GSTIN/address before generating a subscription GST invoice.)
       - Disable **Business logo upload/remove** (`PUT`/`DELETE /logo`) and **Document Number Series prefix edits** (`PATCH /document-series/:docType`) when `billingReadOnly` is `true`.
     - **Dashboard (`src/features/dashboard/DashboardPage.tsx`) & Reports (`src/features/reports/ReportsPage.tsx`) & Stock (`src/features/stock/StockExplorerPage.tsx`):**
       - Keep **all** Dashboard cards, Stock Explorer, Reports tabs, Export Excel, and Export PDF 100% enabled! Only disable any quick-create CTA button on Dashboard (e.g. "New sale" / "New purchase") if present.

**Verification before marking Phase 14 ready for review:**
- `npx tsc --noEmit` and `npm run build` pass with 0 errors.
- Live browser check covering:
  1. Active/trialing shop: verify `<BillingBanner />` shows the exact trial / renewal state (or stays hidden on active shop with `> 15` days left), and all normal write buttons remain enabled.
  2. Read-only (`expired` or `none`) shop:
     - Red read-only banner appears on Dashboard, POS, and list pages with **Subscribe now** linking to `/billing`.
     - Create / Save / Post / Delete buttons are disabled across Products, Sales, POS, Purchases, Opening Stock, Parties, Units, Staff, Logo, and Document Series.
     - Viewing all lists/details, `/reports` + **Export Excel** + **Export PDF**, `/print/...`, `/billing`, and **Company Settings → Save profile** (`PATCH /companies/:id`) remain enabled and working.
  3. Zero horizontal overflow at `1440px`, `1280px`, and `768px`.

#### Phase 14 — v1.4 Client Part 2 (Iteration 1)
- **Status:** Ready for Review
- **Files touched:** `src/api/http.ts`, `src/lib/billing-bus.ts`, `src/features/auth/AuthGate.tsx`, `src/components/billing/BillingBanner.tsx`, `src/components/layout/shell.tsx`, `src/features/sales/PosPage.tsx`, `src/features/sales/SalesPages.tsx`, `src/features/purchases/PurchasePages.tsx`, `src/features/opening-stock/OpeningStockPages.tsx`, `src/features/products/ProductsPages.tsx`, `src/features/units/UnitsPage.tsx`, `src/features/staff/StaffPage.tsx`, `src/features/parties/PartiesPages.tsx`, `src/features/settings/CompanySettingsPage.tsx`, `src/features/dashboard/DashboardPage.tsx`
- **What changed:** A `402` with `code: "SUBSCRIPTION_REQUIRED"` now emits the server message, then still throws. `AuthGate` listens once for both shells, invalidates `["companies"]` and `["billing"]`, shows a warning toast, and opens `/billing` unless that page is already open. Duplicate events within 2 seconds are ignored. `BillingBanner` sits above the outlet in OperationsShell and PosShell. The shop switcher shows `Trial` or `Read-only`, and New shop stays available. When `company.billing.readOnly` is true, create/save/post/delete and the other write controls are disabled, while lists, details, print, reports, exports, `/billing`, and Save shop stay available. POS keeps the Draft/Posted badge separate from the billing lock, and the POS shell is a column so the banner does not push the page past the viewport.
- **Verification:** `npx tsc --noEmit` and `npm run build` passed (`dist/assets/index-KnOyUrsI.css`, `dist/assets/index-BG1HU7Tr.js`). On Demo Medical Store the banner read “Free trial — 12 days left (ends 04 Jan 2027)” with Subscribe to `/billing`, and the normal write actions stayed enabled, including dashboard New sale, POS Save draft, Add product, New sale, New bill, New entry, Add customer, Add pack unit, Add staff, Record receipt, Record payment, New credit note, logo, and the service-series switch. TEST V14 None Shop (active, 363 days left) hid the banner and kept New sale as a link. No shop was read-only at the start of this check, so TEST P14 ReadOnly (`73076ba3-f919-4c36-b591-2ee5aac14210`, GSTIN `27AAP14READ01Z1`, status `none`) was created through New shop and left in the account. On that shop the red banner read “Read-only mode — this business has no active subscription. Viewing, printing, and exports remain available.” with Subscribe now to `/billing` on Dashboard, POS, and the list pages, and the Subscribe now link was hidden on `/billing` itself. New sale became a non-link, POS showed `Draft · Unsaved` with Save draft, Save & post, and the date field disabled, Add product became a non-link, and the other listed write controls were disabled. Save shop still saved a phone change (`Shop profile saved`) and the phone was then cleared again. Reports Export Excel and Export PDF stayed enabled and downloaded `sales-2026-12-01-to-2026-12-23.xlsx` (7,672 bytes) and `sales-2026-12-01-to-2026-12-23.pdf` (`%PDF-`, 18,133 bytes). `/print/sale-invoices/...` stayed on the print route. A live `createProduct` returned 402 `SUBSCRIPTION_REQUIRED` with “This business has no subscription, so it is read-only. Subscribe to create or edit records.”, opened `/billing`, showed the toast, and left the product count at 0. The switcher showed Trial on trialing shops, no pill on the active TEST V14 shops, and Read-only on TEST P14 ReadOnly, with New shop still available. Horizontal overflow was 0 at 1440, 1280, and 768 on the dashboard, POS, products, and settings. After switching back, Company Settings showed Demo Medical Store 6660 and `27AADCD4821M1ZI`, and Demo invoice INV/2026-27/0019 printed with Back and Print. The session was left on Demo Medical Store. No Demo document was posted and checkout was not started.
- **Blockers:** None. No shop was in renewal (`daysRemaining <= 15`) or grace, so those two banner states were not shown live. TEST P14 ReadOnly has no posted invoice, so the real print sheet was opened on Demo after returning to that shop.
- **Supervisor review:** **Approved (Iteration 1) — Phase 14 (v1.4 Client Part 2) Complete.** Verified `npx tsc --noEmit` and `npm run build` pass (0 errors) and audited all 16 touched files (`http.ts`, `billing-bus.ts`, `AuthGate.tsx`, `BillingBanner.tsx`, `shell.tsx`, `DashboardPage.tsx`, `PosPage.tsx`, `SalesPages.tsx`, `PurchasePages.tsx`, `OpeningStockPages.tsx`, `ProductsPages.tsx`, `PartiesPages.tsx`, `UnitsPage.tsx`, `StaffPage.tsx`, `CompanySettingsPage.tsx`). Clean, thorough implementation: `402 SUBSCRIPTION_REQUIRED` emits on `billing-bus` across `api`/`apiBlob`/`apiDownload`, and `<SubscriptionRecovery />` inside `AuthGate` deduplicates bursts, invalidates `["companies"]` & `["billing"]`, toasts, and navigates to `/billing`; `<BillingBanner />` covers all 5 billing states across both `OperationsShell` and `PosShell` (with `PosShell` flex-column sizing so the banner never overflows `100vh`), plus `Trial`/`Read-only` pills in `ShopSwitcher` while keeping `New shop` enabled; every feature page disables writes cleanly when `company.billing.readOnly` is true while preserving reads, prints, report Excel/PDF exports, `/billing`, and `CompanySettingsPage` profile saves (`PATCH /companies/:id`). All v1.4 + v1.4.1 backend and client deliverables are signed off.

---

### Phase 15 — Clear Ledger: consumer app color refresh

> **Status:** Approved (Iteration 3) · Phase 15 complete.
> **Scope:** One light theme for the existing React app. This phase supersedes the **screen colors and focus treatments only** in `01-ui-ux-guidelines.md` and `client/ui-preview/`. Leave those references intact. No landing page work.

**Design intent.** An owner at the counter should be able to read the amount, find the next action and tell whether a bill is already posted at a glance. Keep the familiar white ledger and light sidebar. Shift cream/stone to a soft blue-grey paper, use deep petrol blue for actions and selections, and reserve green for successful outcomes. On POS, the total stays near-black, the posting button is blue, and only a completed sale earns a green `Posted` badge.

The existing white-on-forest button is already legible (9.93:1). The weak points are small table headings (3.92:1 on `#FAF9F6`), placeholders (3.25:1 on white) and field outlines (1.43:1 on white). Fix those first. The new hue is a proposal to test with owners, not an assumption about color preferences by age.

#### 15.1 Palette contract — `client/src/index.css`

Use `:root` as the single palette source. Expose the roles used by utilities through the existing Tailwind v4 `@theme inline` mappings, including semantic colors. Use the same variables in raw CSS and SVG. Do not add a theme provider, preference, toggle or dependency.

- **Paper:** `--canvas #F5F7F9`, `--sidebar #E8EFF3`, `--surface #FFFFFF`, `--surface-subtle #F0F4F7` (headers, toolbars, row hover and footers).
- **Structure:** `--border #D9E1E7` for cards and row rules; `--border-strong #B9C7D1` for stronger separators. New `--control-border #778797` for editable fields and control edges needed to identify an action. Do not draw a dark grid around every cell.
- **Text:** `--ink #182530` for names, entered values, totals and balances; `--ink-secondary #435363` for labels, column headings and navigation; `--ink-muted #586878` for hints, codes, dates, placeholders and axis labels. No opacity reduction on these text roles.
- **Action:** `--brand #14577D`, `--brand-hover #0E425F`, `--brand-tint #E4F1F8`, `--brand-border #A4C9DE`. Use white on solid brand. Pale borders are decorative; use solid brand for a meaningful selection mark or focus outline.
- **Status** (foreground / `-bg` / `-border`): retain `--posted` `#136F48 / #EAF6F0 / #C3DFD3`, `--danger` `#B42318 / #FEF3F2 / #F6C8C4` and `--info` `#2E4A7D / #EEF2F9 / #D4DFEE`. Deepen `--draft` to `#824B0E / #FEF5E7 / #F0D3A8` for small due amounts and warnings. Map `--neutral` / `-bg` / `-border` to ink-secondary / surface-subtle / border.
- **Chart only:** `--chart-sales #123955`, `--chart-receipts #778FA1`. On white these bars remain distinct by lightness even in grayscale (3.57:1 between series).

#### 15.2 Apply by role, not by hex

1. **Shared controls first** (`index.css`, `components/ui/ui.tsx`, `Toast.tsx`, `features/widgets.tsx`). Update `.field-input` including hover, focus, disabled and read-only, segmented controls, switch tracks, scrollbar, badges, toasts, tables, pagination and skeletons. Replace the old green focus shadow and warm literals. Inputs: white with control-border, ink-secondary border on hover. Secondary buttons stay white; destructive actions keep red text. Use neutral fills and legible text for unavailable actions instead of fading the whole control. Keep locked values readable and preserve lock cues, disabled behavior and selected switch position.
2. **Keyboard and selection.** Give focused fields and `:focus-visible` links/buttons a solid 2px brand outline with 2px separation, visible against both white and filled controls. Use an inset equivalent where clipping would hide it. Preserve focus on validation errors. Use brand-tint plus a 3px inset brand leading edge for the current sidebar item, selected shop and arrow-highlighted picker result (`components/layout/shell.tsx`, `features/pickers.tsx`). Keep hover neutral and distinguishable from selection. For segmented choices use a white active segment with a solid brand inset rule. No changes to box dimensions.
3. **Sales, purchases and stock.** Keep `Save draft` secondary and the enabled `Save & post` / `Post & print` primary. Never tint the entire settlement dock or use green for an unposted action. Keep `Draft`/due/expiring soon amber, `Posted`/settled/healthy green, expired/blocked/error red and IGST/service informational. Preserve explicit labels, the `Nearest` cue and expired-lot strike-through. In `ProductsPages.tsx`, distinguish the two expiry dots without hue alone (e.g. red square vs amber circle in the same footprint, retaining titles and accessible names).
4. **Dashboard and billing.** In `DashboardPage.tsx` use chart tokens for both SVG bars and matching legend swatches, including the final day. Keep Sales left, Receipts right, the tooltip values and existing geometry. Use muted axes and border gridlines. Keep KPI values in ink except existing semantic exceptions such as ITC carry-forward. In `BillingBanner.tsx` use neutral for trial, amber for renewal/grace and danger for read-only; keep underlined actions and all visibility rules in both shells.
5. **Finish the screen sweep.** Search all `client/src` for hardcoded hex, RGB(A), SVG fills/strokes and opacity overrides, including page-local tables, links styled as buttons, reports, billing, onboarding, settings, drawers and modals. Map by meaning: e.g. `#C3DFD3` belongs to both the old brand and Posted; `#D8D7D0` on a button is not a row divider. No old warm chrome or local palette copies. Do not recolor logos, `PrintPage.tsx`, `@media print`, PDFs, exports, third-party checkout or the backend admin console.

**Guardrails:** Keep fonts, sizes, spacing, icon scale, density, motion, right-aligned tabular figures, monospace codes and responsive layout unchanged. No new panels, copy rewrites, gradients, dark rail, colored KPI tiles or global filters. No changes to routes, shortcuts, posting, calculations, permissions, billing logic or API contracts.

#### 15.3 Verification and review

- **Before editing**, capture `/`, `/products` and a populated `/pos` at 1280px using demo data. Repeat with the same shop, data, zoom and viewport afterwards. Include a keyboard-focused field, a selected result and a blocked or read-only state in the review evidence. Use existing data or unsaved lines; do not post, pay or change shop records for this check.
- **Measure rendered colors**, including opacity and hover backgrounds. Require at least 4.5:1 for normal text (including hints, placeholders and status labels), 3:1 for essential control boundaries, focus/selection indicators and chart marks against adjacent backgrounds. Expected checks: heading on subtle **7.15:1**, placeholder on white **5.73:1**, field edge on white **3.69:1**, white on primary **7.81:1**. Check grayscale: current row, keyboard focus, expiry states and chart series must still be identifiable.
- **Live checks:** At 1440, 1280 and 768px verify the three screens above have no page-level horizontal overflow, clipped focus, shifted sticky headers or hidden POS footer. Preserve intentional table scrolling. Try `Ctrl+K`, `F2`, arrows, `Esc`, `Tab` and `F8` without posting. Spot-check a product form, stock drawer, purchases, sales, reports, trial/read-only billing and an existing A4 invoice in print preview. Report unavailable states explicitly.
- **Handoff:** Run `npx tsc --noEmit` and `npm run build` from `client/`. Append the Section 5 handoff here with changed files, checks, measured contrast, paired screenshots or links and deviations. Leave supervisor review pending and stop for UI/UX review.

**Owner demo (UI/UX reviewer):** Show both versions on the same counter display, varying which goes first. Ask owners to point out the amount due, identify a draft versus a posted sale, find an expired lot and show where they would post without clicking. Note hesitation, misreads and which screen feels easier to read before asking about color preference. If small text remains difficult, flag typography separately for discussion.

#### Phase 15 — Clear Ledger: consumer app color refresh (Ready for Review)
- **Files added/changed:** `src/index.css`, `src/components/ui/ui.tsx`, `src/components/ui/Toast.tsx`, `src/features/widgets.tsx`, `src/components/billing/BillingBanner.tsx`, `src/components/layout/shell.tsx`, `src/features/pickers.tsx`, `src/features/dashboard/DashboardPage.tsx`, `src/features/sales/PosPage.tsx`, `src/features/sales/SalesPages.tsx`, `src/features/purchases/PurchasePages.tsx`, `src/features/opening-stock/OpeningStockPages.tsx`, `src/features/products/ProductsPages.tsx`, `src/features/parties/PartiesPages.tsx`, `src/features/units/UnitsPage.tsx`, `src/features/staff/StaffPage.tsx`, `src/features/settings/CompanySettingsPage.tsx`, `src/features/reports/ReportsPage.tsx`, `src/features/billing/BillingPage.tsx`, `src/features/stock/StockExplorerPage.tsx`, `src/features/auth/AuthGate.tsx`, `src/features/settlement.tsx`, `docs-client/phase-15-captures/`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass; `dist/assets/index-BXwiiEnt.css` 47.68 kB, `dist/assets/index-B50uj7vY.js` 551.39 kB). Live checks on Demo Medical Store 6660 and TEST P14 ReadOnly. No document was posted, no payment or checkout was started, and no shop record was changed.
- **Measured contrast:** heading `#435363` on `#F0F4F7` **7.15:1**; placeholder `#586878` on white **5.73:1**; field edge `#778797` on white **3.69:1**; white on primary `#14577D` **7.81:1**; posted **5.58:1**; draft **6.56:1**; danger **6.05:1**; trial banner **7.15:1**; chart sales on white **12.05:1**; chart receipts on white **3.37:1**; chart series **3.57:1**; brand selection edge on sidebar **6.72:1**. Rendered canvas `#F5F7F9`, ink `#182530`, brand `#14577D`. Locked product and posted-purchase fields stayed readable at `#435363` on `#F0F4F7` with opacity 1. Disabled read-only actions used `#F0F4F7` / `#435363` with opacity 1.
- **Paired screenshots (1280px, Demo):** before [`phase15-before-dashboard-1280.png`](phase-15-captures/phase15-before-dashboard-1280.png), [`phase15-before-products-1280.png`](phase-15-captures/phase15-before-products-1280.png), [`phase15-before-pos-1280.png`](phase-15-captures/phase15-before-pos-1280.png); after [`phase15-after-dashboard-1280.png`](phase-15-captures/phase15-after-dashboard-1280.png), [`phase15-after-products-1280.png`](phase-15-captures/phase15-after-products-1280.png), [`phase15-after-pos-1280.png`](phase-15-captures/phase15-after-pos-1280.png). Evidence: focused POS search [`phase15-after-pos-focus-1280.png`](phase-15-captures/phase15-after-pos-focus-1280.png), selected Paracetamol result [`phase15-after-pos-picker-1280.png`](phase-15-captures/phase15-after-pos-picker-1280.png), read-only products [`phase15-after-readonly-products-1280.png`](phase-15-captures/phase15-after-readonly-products-1280.png), read-only billing [`phase15-after-readonly-billing-1280.png`](phase-15-captures/phase15-after-readonly-billing-1280.png), lots drawer [`phase15-after-lots-drawer-1280.png`](phase-15-captures/phase15-after-lots-drawer-1280.png).
- **Live checks:** Page-level overflow was 0 on `/`, `/products`, and `/pos` at 1440, 1280, and 768. The products table kept its intentional internal scroll at 768. POS footer stayed visible. `Ctrl+K`, `F2`, arrows, `Esc`, `Tab`, and `F8` worked without posting; `F8` filled exact cash on an unsaved line. Spot-checked Paracetamol form, Paracetamol lots drawer (expired `#B42318` / `#FEF3F2`, valid `#136F48` / `#EAF6F0`), purchase list and posted PB/2026-27/0006, sale list with Draft `#824B0E` / `#FEF5E7` and Posted badges, reports Sales tab with white active segment and brand inset rule, Demo trial billing, TEST P14 read-only banner/disabled writes/`/billing`, and print preview of INV/2026-27/0019. Print preview kept `#E7E6E1` and `#ddd`. Grayscale: current sidebar item stayed identifiable by the 3px brand inset edge, focused POS search kept a visible outline, expired mark stayed a square, chart legend series stayed distinct by lightness. Session left on Demo Medical Store.
- **Notes / deviations / blockers:** Computed focus outline measured 1.6px with 1.6px offset at dpr 1; CSS specifies 2px / 2px. Demo currently has one expired lot and no expiring-soon lot, so the amber circle mark and `expiring soon` badge were not shown live. No shop was in renewal or grace, so those amber banners were not shown live. In grayscale, brand-tint vs sidebar is 1.01:1 and expired vs soon hues are 1.08:1; identity depends on the inset brand edge and the square/circle shapes. `01-ui-ux-guidelines.md`, `client/ui-preview/`, logos, `PrintPage.tsx`, `@media print`, PDFs, exports, Razorpay, and the admin console were left unchanged.
- **Supervisor review:** **Changes requested (Iteration 1).** Clear Ledger colors approved. TypeScript and the in-memory Vite production build passed. POS had no page-level horizontal overflow and the posting footer remained visible at 1440, 1280 and 768px. Final sign-off requires the four fixes below.

#### Phase 15 — Iteration 2: required fixes for Grok 4.7

1. **High — Keep keyboard selection visible (`src/features/pickers.tsx`).** On Demo POS at 1280px, search `o` and press `ArrowUp` from the first of eight results. The last result becomes selected, but the list stays at `scrollTop = 0`: the selected row starts at y=549px, below the list’s bottom at y=440px. `Enter` can pick an unseen item. Fix this pre-existing issue in both `ProductSearch` and `PartySelect`. Keep the active row fully visible on arrow movement, wraparound and search reset without stealing input focus. Verify both directions with a scrollable result set, including the stacked POS at 768px. `Enter` must select the highlighted row and `Esc` must dismiss the list.
2. **Medium — Prevent clipped focus rings (`src/index.css`, `src/components/layout/shell.tsx`, `src/features/pickers.tsx`).** The unlayered global `:focus-visible` overrides Tailwind’s inset offset. A focused full-width option computed **+1.6px** instead of a negative offset. Fix the cascade so sidebar links and picker options use a 2px inset outline while ordinary controls retain the 2px outer outline and gap. Verify all four edges on the first and last visible rows. The offset direction, not fractional pixel rounding, is the defect.
3. **Medium — Make disabled switches recognizable (`src/components/ui/ui.tsx`, `Switch`).** Only the cursor distinguishes a locked switch from an editable one. Use a neutral disabled track and a visible non-hover cue while keeping labels readable, thumb position, `aria-checked` and native `disabled` intact. Compare enabled and disabled switches in both on/off states, including a locked product or read-only settings.
4. **Minor — Use amber for both POS draft states (`src/features/sales/PosPage.tsx`).** `Draft · Unsaved` currently uses the neutral tone. Use `draft` for both unsaved and saved drafts; reserve `posted` for posted invoices. Preserve the labels and keep the billing lock independent.

**Resubmit for review:** Keep the approved palette and business logic unchanged. Run `npx tsc --noEmit` and `npm run build` from `client/`. Append an Iteration 2 handoff here with checks, screenshots of the wrapped selection, inset focus, disabled switch and unsaved badge, and any unverified states. Use existing records or unsaved demo data; do not post, pay or change shop records. Leave supervisor sign-off pending.

#### Phase 15 — Iteration 2: required fixes (Ready for Review)
- **Files added/changed:** `src/features/pickers.tsx`, `src/index.css`, `src/components/layout/shell.tsx`, `src/components/ui/ui.tsx`, `src/features/sales/PosPage.tsx`, `docs-client/phase-15-captures/`
- **Checks run:** `npx tsc --noEmit` (pass), `npm run build` (pass; `dist/assets/index-Dt3qHjv6.css` 47.97 kB, `dist/assets/index-BUQtNEtK.js` 551.89 kB). Live checks on Demo Medical Store 6660 and TEST P14 ReadOnly. No document was posted, no payment or checkout was started, and no shop record was changed. The existing Demo sale draft for Anita Desai (`₹240.00`) was opened only to read the `Draft saved` badge and was left unsaved.
- **Keyboard selection:** `ProductSearch` and `PartySelect` now scroll the active row into view on arrow movement, wraparound and search reset, without moving focus off the input. Demo POS at 1280px, search `o`: 8 overflowing results; `ArrowUp` wrapped to `TEST M3RT Prod8` with `scrollTop` 160.8 and the row fully visible; `ArrowDown` wrapped back to `Cough Syrup 100ml`. Changing the query to `e` reset to the first of 8 overflowing results (`Basmati Rice`) at `scrollTop` 0.8, still fully visible, with the search input focused. `Enter` on `Paracetamol 500mg` opened the lot picker; `Esc` dismissed the list and no line was added. Reports `PartySelect`: 9 overflowing customers; `ArrowUp` wrapped to `TEST M3RT Cust29` visible at `scrollTop` 64; `ArrowDown` wrapped back to `Anita Desai`; `Enter` selected `Bengaluru Clinic`; `Esc` dismissed. Changing that query to `TEST` reset to the first of 5 results (`TEST M0JDO C27`) at `scrollTop` 0 with the input focused. Stacked POS at 768px kept overflow 0 and the footer visible, and wraparound in both directions kept the selected row visible with the input focused.
- **Inset focus:** Unlayered `.focus-inset:focus-visible` now sets `outline-offset: -2px` for sidebar links and picker options. Ordinary controls keep the global 2px outer outline and gap. Computed values at dpr 1: sidebar Overview and last visible Units `-1.6px`; first and last fully visible POS options `-1.6px`; POS search input and `Ctrl K` `+1.6px`. First and last visible sidebar links and picker options stayed inside their containers on all four edges. CSS still specifies 2px / ±2px; the offset direction is the Iteration 2 check.
- **Disabled switches:** Disabled tracks are neutral (`bg-ink-secondary` when on, `bg-border-strong` when off) with a `ring-1 ring-border-strong` and a bordered thumb. Labels stay `text-ink`. Native `disabled`, `aria-checked` and thumb position are unchanged. Basmati Rice locked-off Track batch / Track expiry: track `#B9C7D1`, disabled, labels readable. New-product enabled-off switches: track `#778797`. Demo catalog enabled-on switch: brand `#14577D`. TEST P14 ReadOnly series switch: disabled off, label readable.
- **POS draft badges:** `Draft · Unsaved` and `Draft saved` both use the amber `draft` tone. Measured `#824B0E` on `#FEF5E7` with `#F0D3A8` border. Labels are unchanged. `posted` remains reserved for posted invoices. The billing lock is independent of the badge tone.
- **Screenshots:** wrapped POS selection [`phase15-i2-wrapped-selection-1280.png`](phase-15-captures/phase15-i2-wrapped-selection-1280.png); inset focus on Overview [`phase15-i2-inset-focus-sidebar-1280.png`](phase-15-captures/phase15-i2-inset-focus-sidebar-1280.png), Reports [`phase15-i2-inset-focus-sidebar-last-1280.png`](phase-15-captures/phase15-i2-inset-focus-sidebar-last-1280.png), first POS option [`phase15-i2-inset-focus-picker-1280.png`](phase-15-captures/phase15-i2-inset-focus-picker-1280.png), last visible POS option [`phase15-i2-inset-focus-picker-last-1280.png`](phase-15-captures/phase15-i2-inset-focus-picker-last-1280.png); disabled locked-off switches [`phase15-i2-disabled-switch-1280.png`](phase-15-captures/phase15-i2-disabled-switch-1280.png), enabled-off switches [`phase15-i2-enabled-off-switch-1280.png`](phase-15-captures/phase15-i2-enabled-off-switch-1280.png), read-only series switch [`phase15-i2-readonly-switch-1280.png`](phase-15-captures/phase15-i2-readonly-switch-1280.png); unsaved badge [`phase15-i2-unsaved-badge-768.png`](phase-15-captures/phase15-i2-unsaved-badge-768.png); saved draft badge [`phase15-i2-draft-saved-badge-768.png`](phase-15-captures/phase15-i2-draft-saved-badge-768.png). The 1280px POS captures crop the right-hand badge, so the badge evidence is at 768px.
- **Notes / deviations / blockers:** A disabled-on switch was not available live: Paracetamol tracking-on stays editable because turning tracking off is allowed, TEST P14 ReadOnly has no products, and the TEST P14 series switch is off. The approved Clear Ledger palette, `01-ui-ux-guidelines.md`, `client/ui-preview/`, logos, print styles, PDFs, exports, Razorpay and the admin console were left unchanged. Session left on Demo Medical Store.
- **Supervisor review:** **Changes requested (Iteration 2).** Desktop keyboard wraparound, inset focus, disabled colors, draft badges, TypeScript and production bundling passed. Two high-priority issues remain:
  1. **Stacked POS picker:** At 768×800, search `o` and press `ArrowUp`. The list scrolls, but its parent pane ends at y=225px. The selected eighth result spans y=388–440px and has 0% visible area. Verify actual on-screen visibility through all clipping ancestors, in both directions, while preserving input focus and footer access.
  2. **Switch alignment:** On a 36px track the unanchored thumb occupies x=20–36px when off (Basmati Rice) and x=34–50px when on (Paracetamol), extending 14px beyond the track. Anchor the thumb explicitly and verify equal end insets for enabled and locked states.

#### Phase 15 — Iteration 3: final fixes and UI/UX sign-off
- **Files changed:** `src/features/pickers.tsx`, `src/features/sales/PosPage.tsx`, `src/components/ui/ui.tsx`, `src/features/products/ProductsPages.tsx`.
- **POS picker:** POS opts into a floating list aligned to the search field so the scrollable product pane cannot clip it. The list follows the field on scroll and resize, flips above when necessary and closes if the field scrolls out of the pane. Other screens retain their inline dropdown placement.
- **Live verification:** Demo POS at 768×800, search `o`. `ArrowUp` to the eighth result and `ArrowDown` back to the first both measured **100% visible** via `IntersectionObserver`, with the correct pointer target and input focus retained. `Enter` opened the Cough Syrup lot picker; `Esc` dismissed it. The open list stayed aligned at 1280×800 and 1440×900; no page-level horizontal overflow. Verified list dismissal with `Esc`. No invoice was saved or posted and no shop records changed.
- **Switches:** Anchored the thumb at the left and separated the two lot-tracking controls by 20px. Verified on Basmati Rice and Paracetamol, then rendered the actual switch in an isolated browser fixture for all four enabled/disabled × on/off combinations. On the 36px track, off spans x=2–18px and on spans x=18–34px in both modes. The disabled-on case used the fixture only.
- **Checks:** `npx tsc --noEmit` and `npm run build` passed. Vite reported its existing >500 kB chunk warning. No editor diagnostics on the changed source files.
- **Supervisor review:** **Approved (Iteration 3) — Phase 15 complete.** Both remaining findings resolved. Landing page work remains separate.
