# mRetail Landing Site (`landing/`) — Final Technical Brief for Astra

> **Target App:** Separate static app at workspace root `landing/` (alongside `backend/` and `client/`)  
> **Approved Preview Reference:** `client/ui-preview/landing.html` (carry forward into production `landing/` — all visual/design choices remain yours)  
> **Product Truth Reference:** `client/docs-client/00-product-and-ui-kt.md` (do not advertise anything in the "Outside Current Scope" list)

---

## 1. Hosting, Domains & Deployment (Vercel)

- **Hosting:** Separate **Vercel** project pointing **Root Directory** to `landing/`.
- **Production URLs:**
  - Landing site: `https://mretail.mchatbot.ai`
  - Consumer app: `https://app.mretail.mchatbot.ai`
- **Vercel config (`landing/vercel.json`):**
  ```json
  { "cleanUrls": true }
  ```
  So `/privacy`, `/terms`, `/refund`, and `/contact` resolve cleanly without `.html`.
- **Environment variables (`landing/.env.example`):**
  - `VITE_APP_URL` — default `https://app.mretail.mchatbot.ai` (used for all **Sign in** and **Start free trial** CTAs).
  - `VITE_PRICING_API_URL` — optional, e.g. `https://<api-host>/mretail/api/public/pricing` (used for live pricing hydration; empty falls back silently to static HTML).

---

## 2. Stack & Build Requirements

- **Stack:** **Vite + Static HTML + CSS (plain CSS or Tailwind CSS v4) + minimal vanilla JS** — no React or framework runtime.
- **Output:** Pure static files in `landing/dist/` via `npm run build` (`vite build`), using Vite multi-page build (`build.rollupOptions.input` in `landing/vite.config.ts`) for all HTML pages below.
- **SEO & Production Hygiene:**
  - **Remove `<meta name="robots" content="noindex, nofollow">`** from the preview when building production `landing/` pages.
  - Include proper `<title>`, `<meta name="description">`, canonical URL (`https://mretail.mchatbot.ai/...`), and OpenGraph (`og:title`, `og:description`, `og:type`, `og:url`) metadata.

---

## 3. Required Pages (Including Razorpay Live KYC Compliance)

Link all legal & contact pages clearly in the footer of every page (using clean paths `/privacy`, `/terms`, `/refund`, `/contact` or `.html` links compatible with Vite dev + Vercel `cleanUrls`):

1. **Home (`index.html`)** — production version of `client/ui-preview/landing.html`, wired to `VITE_APP_URL` and dynamic pricing.
2. **Privacy Policy (`privacy.html`)** — data collected via Mahiruho SSO, business/GST records, Razorpay payment processing (no full card/CVV stored), cookies, and contact for privacy requests.
3. **Terms & Conditions (`terms.html`)** — per-business annual/periodic subscription, user responsibility for GST accuracy, immutable posted documents, service terms under Indian law.
4. **Cancellation & Refund Policy (`refund.html`)** — accurately reflect our real billing model:
   - Prepaid term with **manual renewal (no auto-debit / no recurring mandate)**.
   - No cancellation trap; if a subscription is not renewed, the business automatically switches to **read-only mode** (owners retain full access to view data, print historical GST bills, and export Excel/PDF reports).
   - Clear refund request contact & timeline placeholders for Mahiruho to review/confirm.
5. **Contact (`contact.html`)** — legal entity name (`Mahiruho Consulting Services Pvt. Ltd.`), support email, phone, and registered office address with clearly marked placeholders where real values still need to be filled in.

---

## 4. Dynamic Pricing Contract (Live on Backend Now)

The backend endpoint **`GET /<BASE_PATH>/api/public/pricing`** is already built and live (`backend/src/billing/public-pricing.controller.ts`), public (no auth), CORS-enabled, and cached (`Cache-Control: public, max-age=300`).

### Exact JSON Response Shape
```json
{
  "currency": "INR",
  "trialEnabled": true,
  "trialDays": 14,
  "plans": [
    {
      "code": "annual_standard",
      "name": "mRetail Annual",
      "description": "Full access for 1 business for 1 year",
      "isDefault": true,
      "amountPaise": 1200000,
      "taxPercent": 18,
      "intervalUnit": "year",
      "intervalCount": 1
    }
  ]
}
```

### Required Client Behavior
1. **Static HTML Fallback First:** Bake the current plan (`₹12,000 / year + 18% GST`, `14-day free trial`) directly into `index.html` so SEO crawlers and slow connections see real pricing immediately with zero blank flash.
2. **Progressive Hydration from `VITE_PRICING_API_URL`:**
   - When `VITE_PRICING_API_URL` is configured, fetch it on page load (no credentials needed; handle network/HTTP errors silently by keeping the static fallback).
   - **Multi-plan ready:** Today `plans` has 1 item (`annual_standard`), and management plans to add a **monthly plan** (`intervalUnit: "month"`). Render the pricing section cleanly for **both 1 plan and 2+ plans**, updating prices (`amountPaise / 100`, formatted in `en-IN` with `₹`), `taxPercent`, interval label, and `isDefault` highlight automatically.
   - **Trial toggle aware:** Respect `trialEnabled` and `trialDays` from the response:
     - When `trialEnabled === true`, reflect `${trialDays}-day free trial` (e.g., if admin switches to 7 days, copy updates automatically).
     - When `trialEnabled === false`, hide/adjust trial mentions gracefully (e.g., CTA reads **"Get started"** instead of **"Start free trial"**).
3. **Offers — Static Only (Do NOT Fetch Dynamically):**
   - Do **not** call any offers/coupons API. Seasonal/promotional offers will be highlighted manually in the hero/page copy whenever a campaign runs.

---

## 5. Verification Before Handoff

- `npm run build` in `landing/` succeeds with 0 errors and outputs `index.html`, `privacy.html`, `terms.html`, `refund.html`, and `contact.html` inside `landing/dist/`.
- Verify dynamic pricing hydration against the live local/dev `GET /mretail/api/public/pricing` endpoint AND verify clean fallback when `VITE_PRICING_API_URL` is unset or unreachable.
- Verify all pages at `1440px`, `1280px`, and `390px` mobile with zero horizontal overflow, working mobile nav, working FAQ toggles, and all CTA links pointing to `VITE_APP_URL`.
- Leave `client/ui-preview/landing.html` untouched as the archive reference.
