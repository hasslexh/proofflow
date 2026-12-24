# ProofFlow — Shopify App Store Listing Copy

Copy and paste these fields directly when submitting your app in the Shopify App Store review dashboard.

---

## Basic Listing Info
- **App Name:** `ProofFlow: Order Proof Approval`
- **Subtitle (short tagline):** `Stop costly custom-order errors. Share proofs & auto-tag orders.`
- **App Icon (1200×1200):** `assets/proofflow_icon.png`
- **Privacy Policy URL:** `https://hasslexh.github.io/proofflow/privacy.html`
- **Support Email:** `hassle_xh@163.com`
- **Primary Category:** `Orders and shipping` → `Order management`
- **Secondary Category:** `Store design` → `Product customization`

## Search Keywords (for ASO inside Shopify App Store)
`proof approval`, `artwork approval`, `custom order`, `design proof`, `engraving`, `print on demand`, `order tagging`, `revision history`

## Full App Description (English)
```text
Sell personalized, engraved, embroidered, or print-on-demand products? Stop chasing buyers over messy email threads before you hit print.

ProofFlow gives every custom order a clean, branded proof approval link. Buyers inspect your mockup, check spelling/layout, sign off electronically, or request revisions — with every version logged in an audit trail.

Key Features:
• One-click Proof Portal: Share a clean approval link with your buyer — no customer login required.
• Auto Order Tagging: Automatically tags Shopify orders as proof-pending, proof-revision, or proof-approved so your fulfillment team knows what is safe to produce.
• Electronic Sign-Off & Revision History: Protect your store from costly reprints and chargebacks with timestamped customer approvals.
• Version Tracking (v1, v2, v3): Upload updated mockups cleanly in one thread instead of digging through emails.
• Fast & Lightweight: Zero impact on your storefront theme speed.

Built for custom apparel shops, gift engravers, jewelry makers, print studios, and B2B wholesale brands.
```

## Pricing Plans
- **Free:** `$0/month` — Up to 10 proofs/month, approval links, order tagging.
- **Starter:** `$9/month` — Up to 100 proofs/month, revision history, priority email support.
- **Pro:** `$24/month` — Unlimited proofs, white-label portal (no "Powered by ProofFlow" footer), full audit trail.

## Pre-Submission Checklist
- [ ] Pay one-time **$19 USD** Shopify developer registration fee in Dev Dashboard.
- [ ] Deploy `server/` backend (Render / Railway / Fly.io) with HTTPS URL.
- [ ] Add backend URL as `VITE_API_URL` when rebuilding frontend (or serve frontend from the same domain).
- [ ] Register GDPR webhooks (`customers/data_request`, `customers/redact`, `shop/redact`, `app/uninstalled`).
- [ ] Test install + create proof + buyer approve + `proof-approved` tag sync + uninstall on `proofflow-dev.myshopify.com`.
- [ ] Upload 3–5 desktop screenshots (Merchant Dashboard + Buyer Approval Page + Order Tag in Shopify).
