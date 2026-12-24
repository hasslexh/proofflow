# ProofFlow Backend Deployment Guide (Render / Railway)

Your frontend is already live on GitHub Pages:
- Frontend: `https://hasslexh.github.io/proofflow/`
- Privacy Policy: `https://hasslexh.github.io/proofflow/privacy.html`

## Deploy the Node.js Backend (`server/`) in 3 Minutes
1. Create a free account on **Render.com** or **Railway.app**.
2. Connect your GitHub repo: `https://github.com/hasslexh/proofflow`.
3. Set **Root Directory** to `server`, **Build Command** to `npm install`, **Start Command** to `npm start`.
4. Add these Environment Variables (copy your `Client Secret` from Shopify Dev Dashboard → Settings — **never commit it to Git**):
   ```env
   SHOPIFY_API_KEY=29023fa23485fa89e832e1023bc92fd1
   SHOPIFY_API_SECRET=<your_client_secret>
   SHOPIFY_SCOPES=read_orders,write_orders
   APP_URL=https://hasslexh.github.io/proofflow
   SERVER_URL=https://<your-deployed-backend-url>
   API_VERSION=2026-10
   BILLING_TEST_MODE=true
   ```
5. Verify health endpoint: `https://<your-deployed-backend-url>/health` returns `{"ok":true}`.

## Register Mandatory Webhooks in Shopify
Point these topics to your deployed backend URL:
- `app/uninstalled` → `https://<backend>/webhooks/app/uninstalled`
- `customers/data_request` → `https://<backend>/webhooks/customers/data_request`
- `customers/redact` → `https://<backend>/webhooks/customers/redact`
- `shop/redact` → `https://<backend>/webhooks/shop/redact`

## Connect Frontend to Backend
Rebuild frontend with:
```bash
VITE_API_URL=https://<your-deployed-backend-url> npm run build
```
and push `dist/` to the `gh-pages` branch.
