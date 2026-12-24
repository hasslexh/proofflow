import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 3000;

const {
  SHOPIFY_API_KEY = '',
  SHOPIFY_API_SECRET = '',
  SHOPIFY_SCOPES = 'read_orders,write_orders',
  APP_URL = 'https://hasslexh.github.io/proofflow',
  SERVER_URL = `http://localhost:${PORT}`,
  API_VERSION = '2026-10',
  BILLING_TEST_MODE = 'true',
} = process.env;

// Simple persistent JSON store for single-instance deployment (swap for Postgres/SQLite when scaling)
const DATA_FILE = path.join(process.cwd(), 'data.json');
function readStore() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return { shops: {}, proofs: {}, nonces: {} };
  }
}
function writeStore(store) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2));
}

// Keep raw body for mandatory Shopify Webhook HMAC verification
app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(cors());

// ---------- Security Helpers ----------
function verifyOAuthHmac(query) {
  const { hmac, ...rest } = query;
  if (!hmac || !SHOPIFY_API_SECRET) return false;
  const message = Object.keys(rest)
    .sort()
    .map((k) => `${k}=${Array.isArray(rest[k]) ? rest[k].join(',') : rest[k]}`)
    .join('&');
  const digest = crypto.createHmac('sha256', SHOPIFY_API_SECRET).update(message).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
}

function verifyWebhookHmac(req) {
  const headerHmac = req.get('X-Shopify-Hmac-Sha256') || '';
  if (!headerHmac || !SHOPIFY_API_SECRET || !req.rawBody) return false;
  const digest = crypto
    .createHmac('sha256', SHOPIFY_API_SECRET)
    .update(req.rawBody)
    .digest('base64');
  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(headerHmac));
  } catch {
    return false;
  }
}

async function shopifyGraphQL(shop, accessToken, query, variables = {}) {
  const res = await fetch(`https://${shop}/admin/api/${API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': accessToken,
    },
    body: JSON.stringify({ query, variables }),
  });
  return res.json();
}

async function syncOrderProofTag(shop, orderGid, newTag) {
  const store = readStore();
  const shopRec = store.shops[shop];
  if (!shopRec?.accessToken || !orderGid) return;

  const removeMutation = `
    mutation RemoveTags($id: ID!, $tags: [String!]!) {
      tagsRemove(id: $id, tags: $tags) { userErrors { message } }
    }
  `;
  const addMutation = `
    mutation AddTags($id: ID!, $tags: [String!]!) {
      tagsAdd(id: $id, tags: $tags) { userErrors { message } }
    }
  `;
  const oldTags = ['proof-pending', 'proof-revision', 'proof-approved'].filter((t) => t !== newTag);
  await shopifyGraphQL(shop, shopRec.accessToken, removeMutation, { id: orderGid, tags: oldTags });
  await shopifyGraphQL(shop, shopRec.accessToken, addMutation, { id: orderGid, tags: [newTag] });
}

// ---------- Health Check ----------
app.get('/health', (_req, res) => {
  res.json({ ok: true, app: 'ProofFlow', apiVersion: API_VERSION });
});

// ---------- Shopify OAuth ----------
app.get('/auth', (req, res) => {
  const shop = String(req.query.shop || '').trim();
  if (!shop.endsWith('.myshopify.com')) {
    return res.status(400).send('Invalid shop domain.');
  }
  const state = crypto.randomBytes(16).toString('hex');
  const store = readStore();
  store.nonces[state] = { shop, createdAt: Date.now() };
  writeStore(store);

  const redirectUri = `${SERVER_URL}/auth/callback`;
  const installUrl =
    `https://${shop}/admin/oauth/authorize` +
    `?client_id=${encodeURIComponent(SHOPIFY_API_KEY)}` +
    `&scope=${encodeURIComponent(SHOPIFY_SCOPES)}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&state=${state}`;

  res.redirect(installUrl);
});

app.get('/auth/callback', async (req, res) => {
  const { shop, code, state } = req.query;
  const store = readStore();

  if (!verifyOAuthHmac(req.query)) {
    return res.status(403).send('HMAC validation failed.');
  }
  if (!state || !store.nonces[state] || store.nonces[state].shop !== shop) {
    return res.status(403).send('Invalid state nonce.');
  }
  delete store.nonces[state];

  const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: SHOPIFY_API_KEY,
      client_secret: SHOPIFY_API_SECRET,
      code,
    }),
  });
  const tokenData = await tokenRes.json();
  if (!tokenData.access_token) {
    return res.status(400).json({ error: 'Failed to exchange token', details: tokenData });
  }

  store.shops[shop] = {
    accessToken: tokenData.access_token,
    scope: tokenData.scope,
    installedAt: new Date().toISOString(),
    plan: store.shops[shop]?.plan || 'free',
  };
  writeStore(store);

  res.redirect(`${APP_URL}/?shop=${encodeURIComponent(shop)}`);
});

// ---------- Merchant Proof APIs ----------
app.get('/api/orders', async (req, res) => {
  const shop = String(req.query.shop || '');
  const store = readStore();
  const shopRec = store.shops[shop];
  if (!shopRec?.accessToken) return res.status(401).json({ error: 'Shop not installed' });

  const data = await shopifyGraphQL(
    shop,
    shopRec.accessToken,
    `query RecentOrders {
      orders(first: 25, reverse: true) {
        edges {
          node {
            id
            name
            email
            tags
            customer { displayName }
            lineItems(first: 5) { edges { node { title quantity } } }
          }
        }
      }
    }`
  );
  res.json(data);
});

app.get('/api/proofs', (req, res) => {
  const shop = String(req.query.shop || '');
  const store = readStore();
  const list = Object.values(store.proofs)
    .filter((p) => p.shop === shop)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  res.json({ proofs: list });
});

app.post('/api/proofs', async (req, res) => {
  const shop = String(req.query.shop || '');
  const store = readStore();
  const id = `pf-${crypto.randomBytes(6).toString('hex')}`;
  const proof = {
    id,
    shop,
    orderGid: req.body.orderGid || '',
    orderNumber: req.body.orderNumber || '#0000',
    productTitle: req.body.productTitle || 'Custom Order',
    customerName: req.body.customerName || 'Customer',
    customerEmail: req.body.customerEmail || '',
    version: 1,
    status: 'pending',
    shopifyTag: 'proof-pending',
    imageUrl: req.body.imageUrl || '',
    merchantNote: req.body.merchantNote || '',
    approvedBy: '',
    approvedAt: '',
    history: [
      { time: new Date().toISOString(), actor: 'Store', text: 'Uploaded Proof v1 for approval.' },
    ],
    createdAt: Date.now(),
  };

  store.proofs[id] = proof;
  writeStore(store);

  await syncOrderProofTag(shop, proof.orderGid, 'proof-pending').catch(() => {});
  res.status(201).json({ proof, approvalUrl: `${APP_URL}/?proof=${id}` });
});

app.post('/api/proofs/:id/version', async (req, res) => {
  const store = readStore();
  const proof = store.proofs[req.params.id];
  if (!proof) return res.status(404).json({ error: 'Proof not found' });

  proof.version += 1;
  proof.status = 'pending';
  proof.shopifyTag = 'proof-pending';
  if (req.body.imageUrl) proof.imageUrl = req.body.imageUrl;
  if (req.body.note) proof.merchantNote = req.body.note;
  proof.history.unshift({
    time: new Date().toISOString(),
    actor: 'Store',
    text: `Uploaded Proof v${proof.version}${req.body.note ? `: ${req.body.note}` : '.'}`,
  });
  writeStore(store);

  await syncOrderProofTag(proof.shop, proof.orderGid, 'proof-pending').catch(() => {});
  res.json({ proof });
});

// ---------- Public Buyer Portal APIs ----------
app.get('/api/public/proofs/:id', (req, res) => {
  const store = readStore();
  const proof = store.proofs[req.params.id];
  if (!proof) return res.status(404).json({ error: 'Proof not found' });

  // Return only safe fields needed by the buyer
  const { orderGid, ...safe } = proof;
  res.json({ proof: safe });
});

app.post('/api/public/proofs/:id/approve', async (req, res) => {
  const store = readStore();
  const proof = store.proofs[req.params.id];
  if (!proof) return res.status(404).json({ error: 'Proof not found' });

  const signedName = String(req.body.signedName || '').trim();
  if (!signedName) return res.status(400).json({ error: 'Signature name is required' });

  const now = new Date().toISOString();
  proof.status = 'approved';
  proof.shopifyTag = 'proof-approved';
  proof.approvedBy = signedName;
  proof.approvedAt = now.slice(0, 16).replace('T', ' ');
  proof.history.unshift({
    time: now,
    actor: signedName,
    text: `Approved Proof v${proof.version} — Order tagged proof-approved.`,
  });
  writeStore(store);

  await syncOrderProofTag(proof.shop, proof.orderGid, 'proof-approved').catch(() => {});
  const { orderGid, ...safe } = proof;
  res.json({ proof: safe });
});

app.post('/api/public/proofs/:id/revision', async (req, res) => {
  const store = readStore();
  const proof = store.proofs[req.params.id];
  if (!proof) return res.status(404).json({ error: 'Proof not found' });

  const note = String(req.body.note || '').trim();
  if (!note) return res.status(400).json({ error: 'Revision note is required' });

  proof.status = 'revision';
  proof.shopifyTag = 'proof-revision';
  proof.history.unshift({
    time: new Date().toISOString(),
    actor: proof.customerName,
    text: `Requested revision: ${note}`,
  });
  writeStore(store);

  await syncOrderProofTag(proof.shop, proof.orderGid, 'proof-revision').catch(() => {});
  const { orderGid, ...safe } = proof;
  res.json({ proof: safe });
});

// ---------- Shopify Billing API ($9 Starter / $24 Pro) ----------
const PLANS = {
  starter: { name: 'ProofFlow Starter', price: 9.0 },
  pro: { name: 'ProofFlow Pro', price: 24.0 },
};

app.post('/api/billing/subscribe', async (req, res) => {
  const shop = String(req.query.shop || '');
  const planKey = String(req.body.plan || 'starter');
  const plan = PLANS[planKey];
  if (!plan) return res.status(400).json({ error: 'Invalid plan' });

  const store = readStore();
  const shopRec = store.shops[shop];
  if (!shopRec?.accessToken) return res.status(401).json({ error: 'Shop not installed' });

  const mutation = `
    mutation AppSubCreate($name: String!, $returnUrl: URL!, $test: Boolean!, $amount: Decimal!) {
      appSubscriptionCreate(
        name: $name
        returnUrl: $returnUrl
        test: $test
        lineItems: [{
          plan: {
            appRecurringPricingDetails: {
              price: { amount: $amount, currencyCode: USD }
              interval: EVERY_30_DAYS
            }
          }
        }]
      ) {
        confirmationUrl
        userErrors { field message }
      }
    }
  `;

  const result = await shopifyGraphQL(shop, shopRec.accessToken, mutation, {
    name: plan.name,
    returnUrl: `${APP_URL}/?shop=${encodeURIComponent(shop)}&billing=done`,
    test: BILLING_TEST_MODE === 'true',
    amount: plan.price,
  });

  res.json(result);
});

// ---------- Mandatory Shopify GDPR & Lifecycle Webhooks ----------
function handleWebhook(topic, action) {
  return (req, res) => {
    if (!verifyWebhookHmac(req)) {
      return res.status(401).send('Invalid webhook HMAC');
    }
    try {
      action(req.body || {}, req.get('X-Shopify-Shop-Domain') || '');
      res.status(200).send(`OK (${topic})`);
    } catch (err) {
      console.error(`Webhook error [${topic}]:`, err);
      res.status(500).send('Webhook handler error');
    }
  };
}

app.post(
  '/webhooks/app/uninstalled',
  handleWebhook('app/uninstalled', (_body, shop) => {
    const store = readStore();
    delete store.shops[shop];
    writeStore(store);
  })
);

app.post(
  '/webhooks/customers/data_request',
  handleWebhook('customers/data_request', (body, shop) => {
    console.log('GDPR data_request received for', shop, body?.customer?.id);
  })
);

app.post(
  '/webhooks/customers/redact',
  handleWebhook('customers/redact', (body, shop) => {
    const email = body?.customer?.email;
    const store = readStore();
    for (const [id, p] of Object.entries(store.proofs)) {
      if (p.shop === shop && email && p.customerEmail === email) {
        delete store.proofs[id];
      }
    }
    writeStore(store);
  })
);

app.post(
  '/webhooks/shop/redact',
  handleWebhook('shop/redact', (_body, shop) => {
    const store = readStore();
    delete store.shops[shop];
    for (const [id, p] of Object.entries(store.proofs)) {
      if (p.shop === shop) delete store.proofs[id];
    }
    writeStore(store);
  })
);

app.listen(PORT, () => {
  console.log(`ProofFlow backend running on http://localhost:${PORT}`);
});
