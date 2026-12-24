# ProofFlow — Shopify App Setup Guide

Custom-product design proof approval portal for Shopify merchants.

## Live Demo
- Preview & Merchant/Buyer Portal: `https://hasslexh.github.io/proofflow/`
- Privacy Policy URL: `https://hasslexh.github.io/proofflow/privacy.html`

## Next Steps to Connect to Shopify Dev Dashboard
1. In **Shopify Dev Dashboard** (`dev.shopify.com/dashboard/257216804`):
   - Click **创建商店 (Create store)** → create a free Development Store.
   - Click **创建应用 (Create app)** → name it `ProofFlow`.
2. In this directory, run Shopify CLI:
   ```bash
   npx @shopify/cli app dev
   ```
   Sign in with your Shopify Partner account when prompted, link the `ProofFlow` app and your Development Store, and Shopify will tunnel the app straight into your Shopify Admin!

## Recommended App Store Listing
- **App Name:** ProofFlow: Order Proof Approval
- **Tagline:** Stop costly custom-order mistakes. Share proofs & auto-tag approved orders.
- **Scopes:** `read_orders`, `write_orders`
- **Pricing:** Free (10 proofs/mo) • Starter $9/mo (100 proofs/mo) • Pro $24/mo (Unlimited)
