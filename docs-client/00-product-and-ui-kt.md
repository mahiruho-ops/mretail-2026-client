# mRetail (v1.4.1) — Complete Product, Feature & UI Knowledge Transfer (KT)

> **Audience:** UI/UX & Frontend Design Expert (Landing Page + App Color/Theme Makeover)  
> **Current Shipped Version:** `v1.4.1` (Backend & Client fully built, tested, and signed off)  
> **Related Docs:**  
> - Current UI/UX tokens & interaction rules: `client/docs-client/01-ui-ux-guidelines.md`  
> - Build history & phase log (Phases 1–14): `client/docs-client/02-implementation-steps.md`  
> - Authoritative backend domain rules: `backend/docs/v1-requirements.md`

---

## 1. Product Overview & Positioning

**mRetail** (by Mahiruho / MCS) is a fast, GST-compliant **billing, POS, and lot-based inventory SaaS** built for Indian retail counters, wholesalers, pharmacies, and service + goods businesses.

### Who mRetail Is Built For (Target Personas for Landing Page)
- **Pharmacies & Medical Stores:** Batch & expiry tracking, MRP cap enforcement on both purchase and sale, near-expiry alerts, automatic nearest-expiry (FEFO) lot allocation, expired-lot blocking at POS.
- **Salons, Parlours, Clinics & Service + Retail Shops:** Sell both physical products and services (with default service prices), assign staff members per bill for commission/performance tracking, optional separate invoice series (`INV` for goods, `SRV` for services).
- **Retail Counters & General / Kirana / FMCG Stores:** Keyboard-first Sales POS (`F2` search, `F8` exact cash, `Ctrl+Enter` post), GST-inclusive retail pricing, split payments (Cash / UPI / Card / Bank), walk-in counter exchanges, derived pack units (`12-piece box` ↔ `piece`).
- **Wholesale & B2B Distributors:** GST-exclusive wholesale mode, intra-state (`CGST + SGST`) and inter-state (`IGST`) automatic tax split, customer & supplier credit ledgers, part-payments, credit/debit notes, and unapplied credit adjustment.
- **Multi-Shop Owners:** Manage multiple businesses (each with its own GSTIN, invoice series, logo, stock, and ledgers) under one Mahiruho sign-in with instant shop switching.

---

## 2. Complete Shipped Modules & Features (v1.0 → v1.4.1)

Everything below is **live and tested in production code** as of `v1.4.1`. Use this list freely for landing page feature sections, comparison highlights, and product screenshots.

### 2.1 Multi-Company & Shop Configuration
- **Multi-shop support:** One user can create and manage multiple businesses (each with its own GSTIN, state code, tax defaults, stock, parties, staff, and billing).
- **Onboarding:** First shop auto-seeds base units (`piece`, `kg`, `ltr`) and a built-in walk-in `Cash` customer.
- **GSTIN validation:** Live 15-character format, Mod-36 check digit, and state-code match validation on Company, Customers, and Suppliers.
- **Custom Document Number Series (`v1.0`, `v1.3`):** `PREFIX/FY/0001` format (1–3 char customizable prefixes per financial year, locked automatically after the first post to preserve GST compliance).
- **Optional Separate Service Invoice Series (`v1.3`):** Toggleable per shop — routes all-service sales to their own series (default `SRV/...`) and guards against mixing goods + services on one invoice.
- **Business Logo (`v1.3`):** Upload PNG/JPEG logo (≤ 512 KB, ≤ 2048×2048 px) in Company Settings; rendered cleanly on Sale Invoices, Credit Notes, Receipt prints, and PDF report exports.

### 2.2 Product Catalog, Units & Lot-Based Inventory
- **Physical Goods & Services:** Support both stock-tracked physical goods (HSN) and non-stock services (SAC, optional editable default `servicePrice`).
- **GST Slabs:** Full support for `0%`, `5%`, `12%`, `18%`, and `28%` GST slabs, with 4/6/8-digit HSN/SAC enforcement.
- **Base & Derived Pack Units:** Buy in boxes/cartons (`factor: 12`) and sell in single pieces (or vice versa) with automatic base-unit stock conversion (`qty × factor`).
- **Independent Batch & Expiry Tracking:** Toggle `trackBatch` and `trackExpiry` independently per physical product.
- **Lot-Level Inventory (Never Merged):** Every purchase line or opening-stock entry creates a distinct stock lot storing batch, expiry, quantity on hand, unit cost, MRP, HSN, and GST %.
- **MRP Cap Guard (`v1.1`):** Optional MRP (GST-inclusive, stored to 4 decimals per base unit). Enforces that purchase cost and sale line totals after discounts + GST never exceed printed MRP.
- **FEFO Allocation & Expiry Safety:** Auto-allocates non-batch goods by nearest expiry then oldest lot; batch-tracked items prompt a Lot Picker suggesting nearest expiry; **expired lots are automatically blocked from sale**.
- **Opening Stock:** Hand-enter initial stock lots (including pre-existing expired stock for honest audit) without needing a supplier bill.
- **Stock & Lots Explorer:** Inspect current inventory both **By Product** and **By Lot** with expiry status (`Expired`, `Expiring Soon`, `Valid`) and source document links.

### 2.3 Keyboard-First Sales POS & Billing
- **Dedicated Distraction-Free POS Shell (`/pos`):** Full-width counter layout with keyboard shortcuts (`F2` product search, `F8` exact cash, `Ctrl+Enter` post).
- **Retail & Wholesale Modes:** Retail defaults to GST-inclusive (auto-filling selling rate from lot MRP or service default price); Wholesale defaults to GST-exclusive. Switchable per invoice before posting.
- **Line & Bill Discounts (`v1.1`):** Per-line pre-tax discount plus bill-level discount (`₹` or `%`) apportioned accurately to the paisa across lines for exact GST computation.
- **Auto Intra-State vs Inter-State GST:** Compares shop state vs customer state to compute `CGST + SGST` or `IGST` automatically, with nearest-rupee round-off.
- **Split Payment Modes & Optional Details (`v1.1.1`):** Capture split payments across **Cash, UPI, Card, and Bank** right at the counter — with optional UPI ID, card last 4 digits & network (Visa/Mastercard/RuPay/Amex), and UTR/RRN/reference number (full card numbers/CVV are never collected).
- **Walk-in Cash & Counter Exchange:** Built-in Cash customer enforces full payment on walk-in sales and supports same-day counter exchanges using credit from a same-day credit note.
- **Staff Attribution (`v1.0`):** Optional staff member picker per sale invoice (snapshotted on post, filterable on Sales list & Sales Report).
- **Immutable Posted Ledger:** Drafts can be edited/deleted freely; posted invoices are locked forever (GST audit safe) and reversed cleanly via **Credit Notes** (goods return restoring stock, or qty-0 price/tax cut).
- **Receipts:** Collect part-payments or follow-up payments against open credit invoices.

### 2.4 Purchases, Supplier Payments & Debit Notes
- **Purchase Bills:** Record supplier purchases with GST-exclusive/inclusive toggle, line & bill discounts, batch/expiry/MRP capture, automatic lot creation on post, and expired-stock refusal (`expiryDate < docDate`).
- **Supplier Credit & Draft Payments:** Apply unapplied supplier credit and record split payments (Cash / UPI / Card / Bank) directly while posting a bill or later via standalone **Payments**.
- **Debit Notes:** Reverse purchase lines via Goods Return (reduces lot stock, never negative) or Price/Tax Cut (`qty = 0`), leaving unapplied supplier credit if the bill was already paid.

### 2.5 Customer & Supplier Ledgers + Overview Dashboard
- **Party Balances & Ledgers:** Live customer receivables and supplier payables (`Invoices/Bills − Receipts/Payments − Credit/Debit Notes`), showing unapplied credit and full document history per party.
- **Overview Dashboard (`/`):** Period switcher (`Today` / `7 Days` / `This Month`), 4 ledger KPIs (Sales Posted, Customer Receivables, Supplier Payables, Net GST Position / ITC Carry-Forward), 14-day Sales vs Receipts bar chart, Recent Posted Documents, Pending Drafts counts, Stock & Lot Expiry Alerts, and Top Receivables with inline quick-receive.

### 2.6 Reports & Exports (`v1.2`, `v1.3`)
- **4 Dedicated Reports (`/reports`):**
  1. **Sales Report:** Date range + quick presets (This Month, Last 30 Days, This FY), sale type, supply type, payment status, customer, staff filters; full KPI summary; **Payments Against These Invoices** mode breakdown (`Cash`, `UPI`, `Card`, `Bank`, `Credit Applied`, `Total Paid`) reconciling to the paisa (`v1.3`).
  2. **Purchases Report:** Date range, supply type, payment status, supplier filters, ITC totals, and party unapplied credit.
  3. **Stock Valuation Report:** Product-level on-hand, sellable vs expired quantities, average cost, sellable vs expired value at cost, and next MRP.
  4. **Expiry Report:** Lot-level `At Risk`, `Expired`, `Expiring Soon` (configurable 7/30/60/90/custom days), and `Valid` lots valued at cost.
- **One-Click Excel (`.xlsx`) & PDF (`.pdf`) Exports:** Up to 10,000 rows per export, with company logo on PDFs, Hindi/Devanagari & `₹` font support, and matching payment-mode summary tables on Sales exports.

### 2.7 GST-Compliant Browser Prints (`/print/:kind/:id`)
- Clean `@media print` A4 layouts for **Sale Invoices, Credit Notes, Purchase Bills, Debit Notes, Receipts, and Payments** showing company logo (on sales/credit notes/receipts), GSTIN, HSN/SAC, batch/expiry, taxable value, CGST/SGST or IGST split, round-off, grand total, and payment mode details.

### 2.8 Subscription, Free Trial, Offers & Paywall (`v1.4`, `v1.4.1`)
- **Simple Pricing:** **₹12,000 / year + 18% GST** (₹14,160 incl. GST) per business — prepaid 1-year term, **manual renewal (no auto-debit / recurring mandate surprise)**. Early renewal adds +1 full year onto the existing end date so zero days are lost.
- **Configurable Free Trial:** Runtime toggle (on/off, default **14 days**, configurable to 7/14/custom days), 1 free trial per user on their first business, no payment method required to start.
- **Seasonal Discounts & Coupon Codes:** Automatic seasonal offers in configured windows + coupon codes (`%` off with optional cap, flat `₹` off, global & per-business limits, first-purchase-only rules, optional stacking, and 100%-off instant free activation).
- **Payments & GST Invoices:** Self-serve **Razorpay Checkout** (UPI, Cards, NetBanking) with webhook backup + offline/manual activation by admin. Paid orders generate an instant downloadable **GST Tax Invoice PDF** (`MRB/FY/0001`, SAC `998314`, automatic CGST+SGST or IGST).
- **Fair Read-Only Mode on Expiry:** Expired businesses are **never locked out of their data** — viewing, printing historical GST bills, downloading reports (Excel/PDF), and updating company GSTIN remain open; only creating/editing/posting new records is paused until renewed.
- **Platform Admin Console (`v1.4.1`):** Separate backend-served console at `/mretail/api/admin/console` for platform admins to manage trials, offers/coupons, companies, manual activations, and orders. *(Completely separate from the consumer React app — do not add admin UI to `client/`.)*

### 2.9 Authentication & Security
- **Mahiruho Centralized SSO:** No local passwords; browser signs in via Mahiruho Auth UI (`VITE_AUTH_UI_URL?redirect=...`) using HTTP-only parent-domain cookies.
- **Landing Page CTA Wiring:** "Start Free Trial" / "Sign In" CTAs simply route into the app (or directly to Auth UI with `?redirect=<app-url>`).

---

## 3. Explicitly Outside Current Scope (Do NOT Promise on Landing Page)

To keep marketing claims 100% truthful, do **not** advertise these yet:
- E-invoicing (IRN) / E-way bill generation / GST Cess
- Barcode scanner hardware integration / thermal 80mm receipt printer templates (current prints are A4 browser prints)
- Multi-warehouse / inter-branch stock transfers
- Multi-user team logins & granular RBAC (currently `owner` login + non-login staff tagging on bills)
- Auto-debit recurring subscriptions
- Full double-entry accounting / P&L / Balance Sheet / GST-R1 JSON filing
- Cash-refund voucher document (returns create customer/supplier credit or same-day counter exchange)
- Native iOS / Android mobile apps (it is a responsive web app)

---

## 4. Consumer App Architecture & Visual Makeover Guide (for GPT 6.3 Astra)

### 4.1 Frontend Stack (`client/`)
- **React 19** + **TypeScript** + **Vite 7** + **Tailwind CSS v4** (`@tailwindcss/vite`)
- **React Router 7**, **TanStack Query 5**, **Lucide React** (`1.75px` stroke icons)
- **Typography:** `Inter` (UI sans) + `JetBrains Mono` (`.font-mono-code` for GSTIN, HSN/SAC, SKU, doc numbers, keyboard hints), `tabular-nums` for all numeric columns.

### 4.2 App Routes Map (`client/src/App.tsx`)
| Shell | Routes |
| :--- | :--- |
| **OperationsShell** (sticky `244px` left sidebar + `<BillingBanner />` + sticky `60px` `<PageHeader />`) | `/`, `/products`, `/products/new`, `/products/:id`, `/stock`, `/units`, `/customers`, `/customers/:id`, `/suppliers`, `/suppliers/:id`, `/staff`, `/opening-stocks`, `/opening-stocks/new`, `/opening-stocks/:id`, `/purchases`, `/purchases/new`, `/purchases/:id`, `/payments`, `/debit-notes`, `/debit-notes/new`, `/debit-notes/:id`, `/sales`, `/sales/:id`, `/receipts`, `/credit-notes`, `/credit-notes/new`, `/credit-notes/:id`, `/reports`, `/billing`, `/settings` |
| **PosShell** (full-screen split pane, no sidebar + `<BillingBanner />`) | `/pos`, `/sales/:id/edit` |
| **Print Route** (pure white A4 `@media print`) | `/print/:kind/:id` |

### 4.3 Color System & Makeover Map (Important!)
The current palette is **"Calm Financial Ledger"** (warm alabaster `#F7F7F4` canvas + deep forest green `#0F4C3A` brand).

When giving the app a color makeover:
1. **Primary Theme Tokens (`client/src/index.css`):**
   - `:root` defines `--canvas`, `--sidebar`, `--surface`, `--surface-subtle`, `--border`, `--border-strong`, `--ink`, `--ink-secondary`, `--ink-muted`, `--brand`, `--brand-hover`, `--brand-tint`, `--brand-border`, plus semantic `--posted*`, `--draft*`, `--danger*`, `--info*`, `--neutral*`.
   - `@theme inline` maps `--canvas`, `--sidebar`, `--surface`, `--surface-subtle`, `--border`, `--border-strong`, `--ink*`, and `--brand*` to Tailwind utilities (`bg-brand`, `text-brand`, `bg-canvas`, `bg-sidebar`, `bg-brand-tint`, etc.).
   - **Watch out inside `index.css` itself:** `.field-input:focus` (lines 106–110) currently hardcodes `#0f4c3a` and `rgba(15, 76, 58, 0.11)`, and `.field-input`, `.seg-track`, and scrollbar thumb use warm-stone hexes (`#d9d8d1`, `#efefe9`, `#d6d5ce`) — update those to variables when changing colors!
2. **Hardcoded Brand Hex Locations (only 3 files!):**
   - `client/src/index.css`
   - `client/src/components/ui/ui.tsx` (status badge tones + secondary button borders)
   - `client/src/features/dashboard/DashboardPage.tsx` (14-day Sales vs Receipts SVG bar chart fills)
3. **Hardcoded Neutral / Border / Status Hexes to Sweep if Changing Canvas Tone:**
   - If you change `--canvas` / `--sidebar` from warm stone (`#F7F7F4` / `#F1F1EC`) to cool slate or crisp neutral, grep `client/src` for warm-stone utility hexes like `#FAF9F6`, `#ECEBE5`, `#E2E1DB`, `#D8D7D0`, `#F0EFE9`, `#F7F7F4` (present in `shell.tsx`, `ui.tsx`, `ProductsPages.tsx`, `PosPage.tsx`, `PurchasePages.tsx`, `SalesPages.tsx`, `DashboardPage.tsx`, `BillingBanner.tsx`, `BillingPage.tsx`, `ReportsPage.tsx`) and replace them with CSS-variable-backed Tailwind utilities so future palette tweaks are single-file edits!
4. **Non-Negotiable Constraints to Preserve During Any Makeover:**
   - High legibility & WCAG AA contrast for 8–10 hour daily shop counter use.
   - Right-aligned `tabular-nums` on every money/qty/balance cell and `font-mono-code` on technical codes.
   - Crisp black-on-white `@media print` in `PrintPage.tsx` and `index.css` (never tint printed tax invoices!).
   - Zero layout regressions on POS split pane (`h-screen` / `h-full`), sticky left sidebar, and zero horizontal overflow at `1440px`, `1280px`, and `768px`.
   - Zero API payload or business-logic changes (keep all `client/src/api/*` contracts intact).
