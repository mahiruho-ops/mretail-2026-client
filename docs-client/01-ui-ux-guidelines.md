# mretail — UI / UX Design & Interaction Guidelines

> **Visual Reference (Approved Prototype):** `client/ui-preview/`  
> Reference screens: `index.html` (Dashboard), `products.html` (List Table + Pagination + Lot Drawer), `product-edit.html` (Editorial Form + Lock States), `pos.html` (Focused Sales POS + Print Preview).  
> **Rule for Coding Agent:** Treat `client/ui-preview/` as the exact visual baseline. Match its colors, spacing, typography, restraint, and information density. Do not introduce gradients, neon accents, oversized icon circles, glassmorphism, or decorative illustrations.

---

## 1. Design Philosophy — "Calm Financial Ledger"

`mretail` is an Indian GST retail & wholesale billing and lot-based inventory app used for 8–10 hours a day at a counter or back office.

1. **Zero AI-Slop Aesthetic:** No purple/indigo gradients, no glowing cards, no emoji UI chrome, no bouncy animations, no oversized colored circular icons on KPI tiles.
2. **Ledger Clarity First:** Crisp `1px` hairline borders, warm paper canvas, high-contrast ink text, right-aligned `tabular-nums` currency/quantities, monospace codes for GSTIN/HSN/SKU/Document Numbers.
3. **Domain Honesty:** Surface business rules *before* the user hits a 400 error (e.g., locked product fields when used on documents, expired lots visibly struck/disabled on POS, walk-in cash full-payment enforcement, deactivated staff refusal on draft post).
4. **Keyboard-First Counter Ergonomics:** Search (`/` on lists, `F2` on POS), Quick Jump (`Ctrl+K` / `Cmd+K`), Exact Cash (`F8` on POS), Post (`Ctrl+Enter` on POS), `Esc` closes modals/drawers.
5. **Immutable vs Draft Clarity:** Every document screen clearly distinguishes `Draft` (editable/deletable) from `Posted` (locked, official `docNo` assigned, reversed only via Credit Note or Debit Note).

---

## 2. Design Tokens (Lock These in Tailwind Config / CSS Variables)

### 2.1 Color Palette

| Token | Hex | Usage |
|---|---|---|
| `--canvas` | `#F7F7F4` | Page background (warm alabaster, low eye strain) |
| `--sidebar` | `#F1F1EC` | Left navigation rail background |
| `--surface` | `#FFFFFF` | Cards, tables, drawers, modals, inputs |
| `--surface-subtle` | `#FAF9F6` | Table headers, summary callouts, modal footers |
| `--border` | `#E5E4DE` | Standard `1px` card & section borders |
| `--border-strong` | `#D4D3CB` | Hover borders, secondary buttons, dividers |
| `--ink` | `#161816` | Primary text & active dark controls |
| `--ink-secondary` | `#535753` | Secondary copy, labels, table secondary cells |
| `--ink-muted` | `#828681` | Captions, metadata, placeholders, table headers |
| `--brand` | `#0F4C3A` | Primary CTA buttons, active focus ring, active accents |
| `--brand-hover` | `#0B3A2C` | Primary CTA hover state |
| `--brand-tint` | `#ECF5F1` | Selected radio cards, active lot pills, subtle brand fills |
| `--brand-border` | `#C3DFD3` | Border for `--brand-tint` surfaces |

### 2.2 Semantic Status Colors (Restrained, High-Contrast)

| Meaning | Text | Background | Border (when needed) |
|---|---|---|---|
| **Posted / Active / Paid / Healthy** | `#136F48` | `#EAF6F0` | `#C3DFD3` |
| **Draft / Pending / Expiring Soon / Due** | `#9A5B13` | `#FEF5E7` | `#F0D3A8` |
| **Expired / Blocked / Error / Overdue** | `#B42318` | `#FEF3F2` | `#F6C8C4` |
| **Inter-state (IGST) / Service / Info** | `#2E4A7D` | `#EEF2F9` | `#D4DFEE` |
| **Neutral / Archived / Untracked** | `#575B56` | `#F1F1EC` | `#E2E1DB` |

### 2.3 Typography & Formatting

- **UI Sans:** `Inter`, system sans fallback, `font-feature-settings: "cv02", "cv03", "cv04", "cv11"`.
- **Monospace:** `JetBrains Mono` (`font-mono-code`) strictly for:
  - Document numbers (`INV/2026-27/0148`, `PB/2026-27/0095`, `RCT/...`, `PAY/...`, `CN/...`, `DN/...`, `OS/...`)
  - GSTIN (`27AABCA8421K1Z5`), HSN/SAC (`04059020`, `996511`), SKU (`AML-GH-1L`), Batch numbers (`GH26-10C`), Keyboard hints (`F2`, `⌘K`).
- **Numeric Columns:** Always apply `font-variant-numeric: tabular-nums` and right-align money, qty, rates, tax %, and balances.
- **Indian Currency Formatting:** Always use `en-IN` grouping with `₹` prefix (e.g., `₹1,98,660.00`, `-₹0.35`).
- **Quantities:** Up to 3 decimals, strip trailing zeros (`2`, `1.5`, `0.250` → `0.25`).
- **Dates:** Display as `02 Dec 2026` (`DD MMM YYYY` in `en-IN`); send/store strictly as `YYYY-MM-DD`. **Always compute "today" in India time (`Asia/Kolkata` / IST), never browser UTC** (`new Date().toISOString().slice(0,10)` breaks between 00:00 and 05:30 IST). Pass `asOfDate=YYYY-MM-DD` whenever the user picks a non-today date.
- **Scale:**
  - Page H1: `16px` semibold, tracking `-0.02em`
  - Section H2: `14px` semibold, tracking `-0.01em`
  - KPI Primary Value: `23px–24px` semibold, tracking `-0.025em`, `tabular-nums`
  - Body / Table Cells: `13px` regular/medium
  - Table Column Headers: `11px` medium uppercase, tracking `0.04em`, color `#7A7E78`
  - Micro Meta / Sub-lines: `11.5px` color `#757973`

### 2.4 Elevation, Radius & Motion

- Cards: `rounded-xl` (`12px`), `1px solid #E5E4DE`, shadow `0 1px 2px rgba(22, 24, 22, 0.03)`.
- Inputs & Buttons: `rounded-lg` (`8px`), `1px solid #D9D8D1`; focus ring `border-color: #0F4C3A` + `0 0 0 3px rgba(15, 76, 58, 0.11)`.
- Pills & Badges: `rounded-full` for status pills (`Posted`, `Draft`, `Expired`), `rounded-md` (`6px`) for technical chips (`IGST`, `Batch`, `SKU`, `Auto-FIFO`).
- Motion: Fast, crisp CSS transitions (`120ms–220ms cubic-bezier(0.22, 1, 0.36, 1)`). No bounce/spring gimmicks.
- Icons: `lucide-react` uniform `1.75px` stroke width (`w-4 h-4` in nav/buttons, `w-3.5 h-3.5` in compact inline actions).

---

## 3. Application Shell Architecture

### 3.1 Shell A — Operations Shell (All Standard Screens)
- **Left Sidebar (`244px` fixed on desktop, collapsible slide drawer below `lg`):**
  - Top: `mretail` mark + active Financial Year pill (`FY 2026-27`) + `⌘K` command palette trigger.
  - **Shop Switcher Dropdown:** Lists companies from `GET /companies`, displays active shop's `GSTIN` and `State (Code)` underneath, plus a `+ Create New Shop` option. Switching shop updates active `companyId` in URL/store and invalidates TanStack Query cache for company-scoped queries.
  - Navigation groups:
    1. *Top:* `Overview` (`/`), `Sales POS` (`/pos`, badge `F2`)
    2. *Sales & Billing:* `Sale Invoices` (`/sales`), `Receipts` (`/receipts`), `Credit Notes` (`/credit-notes`), `Customers & Balances` (`/customers`)
    3. *Inventory & Purchases:* `Products` (`/products`), `Stock & Lots` (`/stock`), `Opening Stock` (`/opening-stocks`), `Purchase Bills` (`/purchases`), `Payments` (`/payments`), `Debit Notes` (`/debit-notes`), `Suppliers & Balances` (`/suppliers`)
    4. *Shop & Team:* `Staff` (`/staff`), `Units` (`/units`), `Company Settings` (`/settings`)
  - Bottom: Signed-in user info from `GET /me` (`fullName`, `email`, role badge `Owner`).
- **Sticky Page Header (`60px` height):**
  - Left: Page title (or breadcrumb `Parent / Current`), count badge / SKU pill / dirty indicator.
  - Right: `shrink-0 whitespace-nowrap` action buttons (never wrap button labels onto multiple lines at narrow widths).

### 3.2 Shell B — Focused POS Shell (`/pos` and `/sales/:id/edit`)
- **No left sidebar.** Maximizes horizontal space for invoice line items and settlement dock.
- **Slim Top Bar (`52px`):** `← Exit POS`, active Shop name + GSTIN/State chip, Document Status pill (`Draft · Unsaved` / `Draft Saved` / `Posted · INV/...`), Invoice Date input, subtle keyboard shortcut strip (`F2 Search · F8 Exact Cash · Ctrl+↵ Post`).
- **Split Two-Pane Body (`h-[calc(100vh-52px)]` on desktop, stacked on mobile):**
  - Left (`flex-1 min-w-0`): Transaction Control Strip + Product Search / Collapsible Quick Shelf + Scrollable Editable Lines Table.
  - Right (`w-[390px] xl:w-[416px] bg-white border-l`): Customer Context Card + Tax Breakdown + Credit/Counter Exchange Box + Split Payment Capture + Settlement Validation Banner + Pinned `Save Draft` / `Post & Print` Footer.

---

## 4. Reusable Component Patterns

1. **Dense Data Table + Server-Side Pagination:**
   - Single card container (`ledger-card rounded-xl overflow-hidden`).
   - Top toolbar (`bg-[#FAF9F6]/70 border-b`): Search input with `/` hotkey + inline filter dropdowns + `Reset` link (visible only when any filter is active).
   - Table header: sticky where appropriate, `11px` uppercase muted labels, right-aligned numeric headers.
   - Row hover: `hover:bg-[#FAF9F6]`, max 2 lines per cell (primary bold + muted mono sub-line).
   - Footer pagination bar: `Showing X–Y of N items` + page-size selector (`10`, `25`, `50`) + `Previous` / numbered page buttons / `Next` wired directly to API `limit` and `offset`.
   - Loading state: Clean row skeletons matching exact column widths (never a giant centered spinner over a blank screen).
   - Empty state: Distinct copy for "no records yet" (with primary CTA) vs "no filter matches" (with `Clear all filters` button).
2. **Editorial Two-Column Edit Form (`8 cols main + 4 cols sticky rail`):**
   - Grouped white section cards (`Identity`, `GST & Classification`, `Units`, `Lot Tracking`).
   - Locked fields show a crisp lock icon + plain-English micro-explanation (`Locked after document use`).
   - Sticky right rail displays live behavioral summary, related stock lots / ledger summary, and `Active / Inactive` lifecycle switch (explaining master records are deactivated, never deleted).
   - Dirty indicator badge in sticky top header when form has unsaved edits.
3. **Slide-Over Detail Drawer (`max-w-[540px]`):**
   - Used for quick inspection without losing table scroll/filters (e.g., inspecting Stock Lots of a product, inspecting a Customer's balance breakdown, quick-creating a Unit or Staff member).
4. **Modals (`max-w-md` to `max-w-lg`):**
   - Reserved for focused, short decisions: **Lot Picker**, **Record Receipt / Payment**, **Confirm Post** (for irreversible actions if desired), **Command Palette (`Ctrl+K`)**, and **Print Preview**.
5. **Toasts & Error Handling:**
   - Bottom-right non-blocking dark toasts (`#161816`) for success; warm amber for warnings; crisp red inline field errors + error banner for API `400`/`409`.
   - **`429 Too Many Requests`:** Show a calm, non-destructive rate-limit toast/banner (`Too many requests — please wait a few seconds before retrying`) and respect `Retry-After` if present.
   - **`401 Unauthorized`:** Immediately redirect to Mahiruho Auth UI with `?redirect=<encodeURIComponent(window.location.href)>` (no infinite loop; clear transient query state cleanly).

---

## 5. Screen-by-Screen UX Specifications (All v1 Screens)

### 5.1 Auth Gate & Shop Onboarding
- App boots by calling `GET /me` (`credentials: 'include'`).
- On `401`: redirect browser to `${VITE_AUTH_UI_URL}?redirect=${encodeURIComponent(window.location.href)}`.
- Once signed in, call `GET /companies`:
  - If `[]` (no shop yet): render a clean centered **Create Your First Shop** onboarding card (`Legal Name`, `GSTIN` with live check-character + state-code validation, `State`, `Address`, `Phone`, default `Retail Tax Mode` = Inclusive, `Wholesale Tax Mode` = Exclusive). Creating a shop auto-seeds `piece`, `kg`, `ltr`, and the `Cash` customer.
  - If `>= 1` shop: restore last selected `companyId` from `localStorage` (falling back to first shop) and enter the Operations Shell.

### 5.2 Overview Dashboard (`/`)
- Reference: `client/ui-preview/index.html`.
- Powered directly by `GET /companies/:cid/dashboard?period=today|7d|month&chartDays=14`.
- Period switcher (`Today` / `7 Days` / `This Month`), 4 KPI ledger cards:
  - **Sales Posted** (period total + Retail/Wholesale split + invoice count)
  - **Customer Receivables** (current total — explicitly sub-labeled *"As of now"*, not period-scoped + unapplied credit note)
  - **Supplier Payables** (current total — explicitly sub-labeled *"As of now"* + open bills count)
  - **Net GST Position** (period output minus input; **handle negative values cleanly** as emerald `"ITC Carry-Forward ₹X"` when input tax exceeds output tax!)
- 14-day Sales vs Receipts SVG bar chart (`series` is always zero-filled for exact `chartDays` length) with hover tooltip.
- **Recent Documents** panel powered directly by `recentDocuments` (10 most recent posted docs across all 6 types) + **Pending Drafts** counts strip from `draftCounts` (`saleInvoices`, `purchaseBills`, `openingStocks`, `creditNotes`, `debitNotes`, `receipts`, `payments`).
- Right-hand **Stock & Lot Attention** list (`lotAlerts.items` showing `expired` and `expiring_soon` counts & items) + **Top Receivables** list (`GET /customer-balances?nonZero=true&limit=5`) with inline **Receive** modal.

### 5.3 Products & Stock Lots (`/products`, `/products/new`, `/products/:id`, `/stock`)
- Reference: `client/ui-preview/products.html` and `client/ui-preview/product-edit.html`.
- Product List: Search (matches `name`, `sku`, and `hsn`), filters (`type`, `gstPercent`, `isActive`, `trackBatch`, `trackExpiry`), pagination, inline On-Hand / Sellable stock + expiry dots directly from product list fields (`qtyOnHand`, `sellableQty`, `lotCount`, `hasExpiredLot`, `hasExpiringSoonLot` — all `null` for `service`), slide-over **Stock Lots Inspector Drawer** (`GET /stock/lots?productId=...`, with clickable `sourceDocNo` linking to `/purchases/:sourceId` or `/opening-stocks/:sourceId`), and `Archive / Restore` (`PATCH isActive`).
- Product Create/Edit:
  - `type` (`physical` | `service`), `name`, `sku`, `unitId` (base unit only), `hsn` (live 4/6/8-digit check; label switches to `SAC Code` for services), `gstPercent` (5-button tactile slab selector `0/5/12/18/28`), independent switches `trackBatch` and `trackExpiry` (hidden & forced false for `service`).
  - Uses `usedOnDocs` directly from `GET /products/:id` (and POST/PATCH responses): when `true`, lock `type`, lock `unitId`, and lock turning `trackBatch`/`trackExpiry` from `false → true` (allow `true → false` with inline warning).
- Dedicated **Stock Explorer (`/stock`)**: Two clean tabs — **By Product** (`GET /stock`) and **By Lot** (`GET /stock/lots` with `inStock`, `sellableOn`, `expiryStatus=expired|expiring_soon|valid`, `expiringWithinDays`, `productId`, `search`). Each lot displays `expiryStatus` badge and clickable `sourceDocNo` link.

### 5.4 Units (`/units`)
- Grouped by base unit (`piece`, `kg`, `ltr`, Factor 1, read-only factor/parent) with nested derived pack units (`12 piece box`, `factor: 12`, `code: BOX12`).
- Create derived unit drawer/modal (`name`, `code`, `baseUnitId`, `factor > 0`).
- Edit allows updating `name`, `code`, `isActive` only (`baseUnitId` and `factor` are immutable — display read-only and never send them in `PATCH`).

### 5.5 Customers (`/customers`, `/customers/:id`) & Suppliers (`/suppliers`, `/suppliers/:id`)
- Shared party table pattern with search (`name`, `phone`, `gstin`), `Active / Inactive` filter, and Balance column (from `/customer-balances` or `/supplier-balances`).
- **Cash Customer Special Rules (Customers screen):**
  - Display subtle `Built-in Walk-in` badge on row with `isCash === true`.
  - Allow editing `name`, `phone`, `address` only. Hide/disable `gstin`, `stateCode`, `stateName`, and `isActive` toggle (cash customer stays active and intra-state).
- **GSTIN Validation (Customer, Supplier, Company):**
  - Live client-side 15-char format + Mod-36 check-character validation + first 2 digits must equal selected `stateCode` (use an Indian GST State Code dropdown `01–38`, e.g., `27 — Maharashtra`, `24 — Gujarat`).
- **Party Ledger Detail (`/customers/:id` & `/suppliers/:id`):**
  - Header summary: Net Balance, Unapplied Credit, Quick CTA (`Record Receipt` / `Record Payment`).
  - Document timeline tabs from `GET /customer-balances/:id` (`Sale Invoices` with `grandTotal`, `receiptTotal`, `creditNoteTotal`, `creditApplied`, `due`; `Receipts`; `Credit Notes`) — and symmetric view for Suppliers (`Purchase Bills`, `Payments`, `Debit Notes`).

### 5.6 Staff (`/staff`) — NEW
- Clean list table matching the catalog design:
  - Columns: `Staff Name`, `Phone`, `Status` (`Active` / `Inactive`), `Updated`, `Actions` (`Edit`, `View Sales`, `Deactivate / Reactivate`).
  - Search (`name` or `phone`), `Active / Inactive / All` filter, server pagination (`GET /staff`).
  - `View Sales` links directly to `/sales?staffId=<id>` so owners can instantly audit a staff member's invoices!
- Create / Edit slide-over drawer:
  - Fields: `name` (required, unique among active staff in shop — handle 409 conflict cleanly inline), `phone` (optional), `isActive` toggle.
  - Note shown on deactivate: *"Deactivated staff cannot be picked on new sales and will block posting existing drafts assigned to them, but remain recorded on already-posted invoices. Staff are never deleted."*

### 5.7 Opening Stock (`/opening-stocks`, `/opening-stocks/new`, `/opening-stocks/:id`)
- List of opening-stock documents (`Draft` / `Posted` filter, `docNo` or `Draft`, `docDate`, `note`).
- Editor: `docDate`, `note`, editable lines table (Physical products only; unit selector limited to product's base + derived units; `qty`, live `baseQty = qty × factor`; `unitCost` per entered unit; `hsn` defaulting from product; `gstPercent` defaulting from product; `batchNo` required iff `product.trackBatch`; `expiryDate` required iff `product.trackExpiry`).
- Draft actions: `Save Draft`, `Delete Draft`, `Post Opening Stock` (shows resulting created lots read-only once posted).

### 5.8 Purchase Bills, Payments & Debit Notes (`/purchases`, `/payments`, `/debit-notes`)
- **Purchase Bills List (`/purchases`):** Filters for `search` (docNo / supplier name), `status`, `supplierId`, `fromDate`, `toDate`. Displays `supplyType` and remaining `due` (when `due === null` on drafts, render `—` / `Draft`, never `Settled`!).
- **Purchase Bill Editor:** Supplier picker, `docDate`, `taxMode` (defaults to `exclusive`), `note`, lines table (Physical products only, unit, qty, rate, pre-tax discount, batch/expiry per product flags, HSN/GST overrides), live GST preview (Intra vs Inter based on Supplier state vs Shop state), **Apply Supplier Credit** box (capped by supplier `unappliedCredit`), inline **Draft Payments** rows (mode `cash | upi | bank`, amount, note — posted atomically with bill!), `Save Draft`, `Delete Draft`, `Post Bill`.
  - **Expired Stock Guard on Purchases:** Unlike Opening Stock (which accepts past expiry dates for existing shop stock), **Purchase Bills refuse lines where `expiryDate < docDate`** (at draft save, date change, and post). Validate inline and highlight offending rows cleanly!
- **Posted Purchase Bill View:** Read-only ledger view + created `lots` table + linked `payments` + action buttons: `Print Bill`, `Record Payment` (if due > 0), `Create Debit Note` (goods return or qty-0 price/tax cut against specific purchase lines).
- **Standalone Payments (`/payments`):** List with `status` filter; create modal picks a posted purchase bill with `due > 0`, displays remaining due, caps amount at `due`, saves & posts.
- **Debit Notes (`/debit-notes`):** Created against one posted Purchase Bill; each line picks a `purchaseLineId`, supports either **Goods Return** (`qty > 0`, capped at remaining qty on line AND remaining qty on lot; `amount` omitted/null) OR **Price / Tax Cut** (`qty = 0`, `amount > 0`, capped at remaining line value, no stock movement).

### 5.9 Sales POS, Sale Invoices, Receipts & Credit Notes (`/pos`, `/sales`, `/receipts`, `/credit-notes`)
- Reference: `client/ui-preview/pos.html`.
- **Control Strip (top of POS left pane):**
  - `Sale Type` (`Retail` | `Wholesale`) — auto-switches `taxMode` to shop default (`company.retailTaxMode` / `company.wholesaleTaxMode`), still manually toggleable via `GST Inclusive` | `GST Exclusive`.
  - `Customer` combobox — defaults to shop's `Cash` customer (`isCash: true`). Switching to a customer in another state immediately switches live tax display to `Inter-state · IGST`.
  - **Optional `Staff` Picker (NEW):** Compact dropdown/combobox right beside Customer (`Staff: None` or pick any **active** staff member from `GET /staff?isActive=true`). Can be set, changed, or cleared on draft only. If resuming a draft whose staff was deactivated since draft save, show a clear amber warning banner (`Selected staff member is inactive — pick another active staff member or clear before posting`) so the user fixes it smoothly before hitting post!
- **Product Search & Line Behavior:**
  - Physical batch-tracked product → opens **Lot Picker Modal** (`GET /stock/lots?productId=...&inStock=true&asOfDate=<docDate>`), suggests nearest non-expired lot, visibly strikes & disables expired lots (`expiryStatus === "expired"`).
  - Physical non-batch product → show `Auto-FIFO` chip; remember the backend performs authoritative lot allocation on draft save (`POST/PATCH /sale-invoices`) and returns split lines! Display the returned allocated lines clearly so the user reviews them before clicking **Post**.
  - If `POST /sale-invoices/:id/post` returns the backend re-save error (because another sale consumed an allocated lot and tax/total changed), show a clear action modal/banner with a 1-click **`Re-allocate & Save Draft`** button that re-saves the draft and displays the updated lots/totals!
  - Selling `rate` is entered by the user (never auto-copied from lot `unitCost`; show `unitCost` only as a muted reference hint).
  - `gstPercent` defaults from lot (goods) or product (service) and can be overridden per line (show subtle amber `Override` marker).
- **Right Settlement Dock:**
  - Live Taxable, Line Discounts, `CGST + SGST` or `IGST`, slab chips, Round-off, **Grand Total**.
  - **Credit / Counter Exchange Box:** Query `GET /customer-balances/:customerId?asOfDate=<docDate>`.
    - Named customer (`isCash === false`): show `Apply Customer Credit` when `unappliedCredit > 0`.
    - Cash customer (`isCash === true`): show `Counter Exchange Credit (Same-Day)` when `sameDayCreditAvailable > 0` (`sameDayCreditAvailable` is `null` for non-cash customers).
  - **Split Draft Receipts:** `Cash`, `UPI`, `Bank` rows with `Exact` fill buttons.
  - **Walk-in Cash Guard:** Disable `Post & Print` with explicit notice if `isCash && (receiptsTotal + creditToApply !== grandTotal)`.
- **Sale Invoices List (`/sales`):**
  - Filters: `search` (docNo / customer name), `status` (`All | Draft | Posted`), `saleType` (`Retail | Wholesale`), `customerId`, **`staffId`**, `fromDate`, `toDate`.
  - Columns: `Doc No / Draft`, `Date`, `Customer`, `Staff`, `Type` (`Retail`/`Wholesale`), `Tax` (`supplyType`: `CGST+SGST` / `IGST` / `—` on draft), `Status`, `Grand Total`, `Due` (render `Draft` / `—` when `due === null`, never `Settled`!), Actions (`Resume Draft` / `View` / `Print`).
- **Receipts (`/receipts`) & Credit Notes (`/credit-notes`):**
  - Symmetric to Payments and Debit Notes: Receipts settle one posted Sale Invoice (capped at `due`); Credit Notes reverse specific lines of one posted Sale Invoice (goods return `qty > 0` increases lot stock; price/tax cut `qty = 0` carries `amount > 0` without moving stock).

### 5.10 Company Settings & Document Number Series (`/settings`)
- **Shop Profile Card:** Edit `legalName`, `address`, `stateCode`/`stateName`, `gstin` (live Mod-36 + state match), `phone`, `retailTaxMode`, `wholesaleTaxMode` (`PATCH /companies/:cid`).
- **Document Number Series Card (`GET /companies/:cid/document-series?fy=YYYY-MM`):**
  - Displays all 7 document types (`sale_invoice`, `credit_note`, `receipt`, `purchase_bill`, `debit_note`, `payment`, `opening_stock`) with FY selector (defaults to current IST financial year), current `prefix`, `nextNumber`, and live `nextDocNo` preview (e.g., `INV/2026-27/0001`).
  - Prefix input strictly capped at **1–3 characters** (`[A-Za-z0-9-]`, auto-uppercased) to stay within India GST's 16-character invoice number limit (`PREFIX/2026-27/0001` = 16 chars max).
  - When `editable === false`: lock input read-only with inline lock explanation (`Locked — a document of this type has already posted in FY 2026-27`).
  - Before calling `PATCH /document-series/:docType`, show a crisp confirmation warning: *"Once a document posts with this prefix in FY 2026-27, the prefix cannot be changed."* Surface `409 Conflict` cleanly inline if another document type already uses that prefix in the same FY.

### 5.11 Browser Print Templates (`/print/:kind/:id` or Print Preview Modal)
- Powered by the 6 existing read endpoints:
  - `GET /sale-invoices/:id/print`
  - `GET /credit-notes/:id/print`
  - `GET /purchase-bills/:id/print`
  - `GET /debit-notes/:id/print`
  - `GET /receipts/:id/print`
  - `GET /payments/:id/print`
- Must use clean `@media print` CSS (no sidebar, no modals chrome, pure crisp black-on-white A4 layout).
- Document prints MUST show: Company legal name, address, state, **GSTIN**; Document No, Date, Tax Mode, Supply Type (`Intra-state` / `Inter-state`), **Staff Name** (when present on sale invoice), Source Doc No (for credit/debit notes); Party name, address, state, GSTIN; Line table with **HSN/SAC**, Batch/Expiry (when present), Qty + Unit Code, Rate, Discount, **Taxable Value**, GST %, **CGST / SGST or IGST**, Line Total; Totals block with Round-off and Grand Total; Authorized Signatory footer.
- Voucher prints (`receipt`, `payment`) show Company & Party details, Voucher No, Date, Mode (`Cash`/`UPI`/`Bank`), Amount, Reference Invoice/Bill No & Date, Note.

---

## 6. Non-Negotiable Quality Checklist (Supervisor Audit Criteria)

Before marking any screen complete, the coding agent must verify:
1. Matches `client/ui-preview/` visual tokens — no default Tailwind blue primary buttons, no purple gradients, no unaligned numbers.
2. Strict request payloads — **never** send extra/unknown keys in `POST` or `PATCH` bodies (backend rejects unknown fields with `400`).
3. Every `fetch` includes `credentials: 'include'`, handles `401` redirect and `429` rate-limit message cleanly.
4. No hardcoded company IDs; changing the active shop cleanly refetches all data.
5. `npx tsc --noEmit` and `npm run build` pass with zero errors.
