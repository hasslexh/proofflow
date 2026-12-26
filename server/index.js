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

app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(cors());

// ---------- Security & Session Token Helpers ----------
function verifyOAuthHmac(query) {
  const { hmac, ...rest } = query;
  if (!hmac || !SHOPIFY_API_SECRET) return false;
  const message = Object.keys(rest)
    .sort()
    .map((k) => `${k}=${Array.isArray(rest[k]) ? rest[k].join(',') : rest[k]}`)
    .join('&');
  const digest = crypto.createHmac('sha256', SHOPIFY_API_SECRET).update(message).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
  } catch {
    return false;
  }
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

function extractBearerToken(req) {
  const auth = req.get('Authorization') || '';
  return auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
}

function decodeJwtPayload(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function verifySessionJwt(token) {
  if (!token || !SHOPIFY_API_SECRET) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const data = `${parts[0]}.${parts[1]}`;
  const expected = crypto
    .createHmac('sha256', SHOPIFY_API_SECRET)
    .update(data)
    .digest('base64url');
  try {
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts[2]))) {
      return null;
    }
    return decodeJwtPayload(token);
  } catch {
    return null;
  }
}

async function exchangeSessionTokenForAccessToken(shop, sessionToken) {
  if (!shop || !sessionToken || !SHOPIFY_API_KEY || !SHOPIFY_API_SECRET) return null;
  try {
    const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: SHOPIFY_API_KEY,
        client_secret: SHOPIFY_API_SECRET,
        grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
        subject_token: sessionToken,
        subject_token_type: 'urn:ietf:params:oauth:token-type:id_token',
        requested_token_type: 'urn:shopify:params:oauth:token-type:offline-access-token',
      }),
    });
    const data = await res.json();
    if (data?.access_token) {
      const store = readStore();
      store.shops[shop] = {
        accessToken: data.access_token,
        scope: data.scope || SHOPIFY_SCOPES,
        installedAt: store.shops[shop]?.installedAt || new Date().toISOString(),
        plan: store.shops[shop]?.plan || 'free',
      };
      writeStore(store);
      return data.access_token;
    }
    console.error('Token exchange failed for', shop, data);
    return null;
  } catch (err) {
    console.error('Token exchange error for', shop, err);
    return null;
  }
}

async function resolveShopAuth(req) {
  const bearer = extractBearerToken(req);
  const payload = verifySessionJwt(bearer);
  let shop = String(req.query.shop || '').trim();
  if (!shop && payload?.dest) {
    try {
      shop = new URL(payload.dest).hostname;
    } catch {}
  }
  const store = readStore();
  let accessToken = store.shops[shop]?.accessToken || '';

  // Automatically exchange verified App Bridge session token for offline Admin API token
  if (!accessToken && shop && payload && bearer) {
    accessToken = (await exchangeSessionTokenForAccessToken(shop, bearer)) || '';
  }

  return { shop, accessToken, payload };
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

async function findOrderGidByNumber(shop, accessToken, orderNumber) {
  if (!orderNumber) return '';
  const clean = String(orderNumber).replace(/^#/, '').trim();
  const data = await shopifyGraphQL(
    shop,
    accessToken,
    `query FindOrder($q: String!) {
      orders(first: 1, query: $q) {
        edges { node { id name } }
      }
    }`,
    { q: `name:#${clean}` }
  );
  return data?.data?.orders?.edges?.[0]?.node?.id || '';
}

async function syncOrderProofTag(shop, orderGid, newTag, orderNumber = '') {
  const store = readStore();
  const shopRec = store.shops[shop];
  if (!shopRec?.accessToken) {
    return { synced: false, error: 'Shop access token unavailable' };
  }

  let targetGid = orderGid;
  if (!targetGid && orderNumber) {
    targetGid = await findOrderGidByNumber(shop, shopRec.accessToken, orderNumber).catch(() => '');
  }
  if (!targetGid) {
    return { synced: false, error: 'No matching Shopify order found' };
  }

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
  await shopifyGraphQL(shop, shopRec.accessToken, removeMutation, { id: targetGid, tags: oldTags });
  const addRes = await shopifyGraphQL(shop, shopRec.accessToken, addMutation, {
    id: targetGid,
    tags: [newTag],
  });
  const errs = addRes?.data?.tagsAdd?.userErrors || [];
  if (errs.length > 0 || addRes?.errors) {
    return { synced: false, orderGid: targetGid, error: JSON.stringify(errs.length ? errs : addRes.errors) };
  }
  return { synced: true, orderGid: targetGid, tag: newTag };
}

// ---------- Health Check ----------
app.get('/health', (_req, res) => {
  res.json({ ok: true, app: 'ProofFlow', apiVersion: API_VERSION, tokenExchange: true });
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

// ---------- Merchant Shopify Orders API (Real Admin GraphQL) ----------
app.get('/api/orders', async (req, res) => {
  const { shop, accessToken } = await resolveShopAuth(req);
  if (!shop || !accessToken) {
    return res.status(401).json({ error: 'Shop not authenticated with Shopify API', orders: [] });
  }

  try {
    const data = await shopifyGraphQL(
      shop,
      accessToken,
      `query RecentOrders {
        orders(first: 25, reverse: true, query: "status:any") {
          edges {
            node {
              id
              name
              email
              tags
              createdAt
              customer {
                firstName
                lastName
                displayName
                email
              }
              lineItems(first: 5) {
                edges {
                  node {
                    title
                    quantity
                  }
                }
              }
            }
          }
        }
      }`
    );

    const edges = data?.data?.orders?.edges || [];
    const orders = edges.map(({ node }) => {
      const items = (node.lineItems?.edges || [])
        .map((e) => `${e.node.title} × ${e.node.quantity}`)
        .join(', ');
      return {
        orderGid: node.id,
        orderNumber: node.name,
        customerName:
          node.customer?.displayName ||
          [node.customer?.firstName, node.customer?.lastName].filter(Boolean).join(' ') ||
          'Customer',
        customerEmail: node.customer?.email || node.email || '',
        productTitle: items || 'Custom Order',
        tags: node.tags || [],
        createdAt: node.createdAt,
      };
    });

    res.json({ ok: true, shop, orders });
  } catch (err) {
    console.error('Failed to load Shopify orders:', err);
    res.status(500).json({ error: 'Failed to fetch Shopify orders', orders: [] });
  }
});

// ---------- Merchant Proof APIs ----------
app.get('/api/proofs', async (req, res) => {
  const { shop } = await resolveShopAuth(req);
  const store = readStore();
  const list = Object.values(store.proofs)
    .filter((p) => p.shop === shop)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  res.json({ proofs: list });
});

app.post('/api/proofs', async (req, res) => {
  const { shop, accessToken } = await resolveShopAuth(req);
  const store = readStore();
  const id = `pf-${crypto.randomBytes(6).toString('hex')}`;
  const orderNumber = req.body.orderNumber || '';
  let orderGid = req.body.orderGid || '';

  if (!orderGid && accessToken && orderNumber) {
    orderGid = await findOrderGidByNumber(shop, accessToken, orderNumber).catch(() => '');
  }

  const syncResult = await syncOrderProofTag(shop, orderGid, 'proof-pending', orderNumber).catch(
    (err) => ({ synced: false, error: err.message })
  );

  const proof = {
    id,
    shop,
    orderGid: syncResult.orderGid || orderGid || '',
    orderNumber: orderNumber || '#0000',
    productTitle: req.body.productTitle || 'Custom Order',
    customerName: req.body.customerName || 'Customer',
    customerEmail: req.body.customerEmail || '',
    version: 1,
    status: 'pending',
    shopifyTag: 'proof-pending',
    tagSynced: Boolean(syncResult.synced),
    tagSyncError: syncResult.error || '',
    imageUrl: req.body.imageUrl || '',
    merchantNote: req.body.merchantNote || '',
    approvedBy: '',
    approvedAt: '',
    history: [
      {
        time: new Date().toISOString(),
        actor: 'Store',
        text: syncResult.synced
          ? 'Uploaded Proof v1 — Shopify order tagged proof-pending.'
          : 'Uploaded Proof v1 for approval.',
      },
    ],
    createdAt: Date.now(),
  };

  store.proofs[id] = proof;
  writeStore(store);

  res.status(201).json({ proof, approvalUrl: `${APP_URL}/?proof=${id}`, syncResult });
});

app.post('/api/proofs/:id/version', async (req, res) => {
  await resolveShopAuth(req);
  const store = readStore();
  const proof = store.proofs[req.params.id];
  if (!proof) return res.status(404).json({ error: 'Proof not found' });

  const syncResult = await syncOrderProofTag(
    proof.shop,
    proof.orderGid,
    'proof-pending',
    proof.orderNumber
  ).catch((err) => ({ synced: false, error: err.message }));

  proof.version += 1;
  proof.status = 'pending';
  proof.shopifyTag = 'proof-pending';
  proof.orderGid = syncResult.orderGid || proof.orderGid;
  proof.tagSynced = Boolean(syncResult.synced);
  proof.tagSyncError = syncResult.error || '';
  if (req.body.imageUrl) proof.imageUrl = req.body.imageUrl;
  if (req.body.note) proof.merchantNote = req.body.note;
  proof.history.unshift({
    time: new Date().toISOString(),
    actor: 'Store',
    text: `Uploaded Proof v${proof.version}${req.body.note ? `: ${req.body.note}` : '.'}`,
  });
  writeStore(store);

  res.json({ proof, syncResult });
});

// ---------- Public Buyer Portal APIs ----------
app.get('/api/public/proofs/:id', (req, res) => {
  const store = readStore();
  const proof = store.proofs[req.params.id];
  if (!proof) return res.status(404).json({ error: 'Proof not found' });

  const { orderGid, ...safe } = proof;
  res.json({ proof: safe });
});

app.post('/api/public/proofs/:id/approve', async (req, res) => {
  const store = readStore();
  const proof = store.proofs[req.params.id];
  if (!proof) return res.status(404).json({ error: 'Proof not found' });

  const signedName = String(req.body.signedName || '').trim();
  if (!signedName) return res.status(400).json({ error: 'Signature name is required' });

  const syncResult = await syncOrderProofTag(
    proof.shop,
    proof.orderGid,
    'proof-approved',
    proof.orderNumber
  ).catch((err) => ({ synced: false, error: err.message }));

  const now = new Date().toISOString();
  proof.status = 'approved';
  proof.shopifyTag = 'proof-approved';
  proof.orderGid = syncResult.orderGid || proof.orderGid;
  proof.tagSynced = Boolean(syncResult.synced);
  proof.tagSyncError = syncResult.error || '';
  proof.approvedBy = signedName;
  proof.approvedAt = now.slice(0, 16).replace('T', ' ');
  proof.history.unshift({
    time: now,
    actor: signedName,
    text: syncResult.synced
      ? `Approved Proof v${proof.version} — Shopify order tagged proof-approved.`
      : `Approved Proof v${proof.version}.`,
  });
  writeStore(store);

  const { orderGid, ...safe } = proof;
  res.json({ proof: safe, syncResult });
});

app.post('/api/public/proofs/:id/revision', async (req, res) => {
  const store = readStore();
  const proof = store.proofs[req.params.id];
  if (!proof) return res.status(404).json({ error: 'Proof not found' });

  const note = String(req.body.note || '').trim();
  if (!note) return res.status(400).json({ error: 'Revision note is required' });

  const syncResult = await syncOrderProofTag(
    proof.shop,
    proof.orderGid,
    'proof-revision',
    proof.orderNumber
  ).catch((err) => ({ synced: false, error: err.message }));

  proof.status = 'revision';
  proof.shopifyTag = 'proof-revision';
  proof.orderGid = syncResult.orderGid || proof.orderGid;
  proof.tagSynced = Boolean(syncResult.synced);
  proof.tagSyncError = syncResult.error || '';
  proof.history.unshift({
    time: new Date().toISOString(),
    actor: proof.customerName,
    text: `Requested revision: ${note}`,
  });
  writeStore(store);

  const { orderGid, ...safe } = proof;
  res.json({ proof: safe, syncResult });
});

// ---------- Shopify Billing API ----------
const PLANS = {
  starter: { name: 'ProofFlow Starter', price: 9.0 },
  pro: { name: 'ProofFlow Pro', price: 24.0 },
};

app.post('/api/billing/subscribe', async (req, res) => {
  const { shop, accessToken } = await resolveShopAuth(req);
  const planKey = String(req.body.plan || 'starter');
  const plan = PLANS[planKey];
  if (!plan) return res.status(400).json({ error: 'Invalid plan' });
  if (!accessToken) return res.status(401).json({ error: 'Shop not installed' });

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

  const result = await shopifyGraphQL(shop, accessToken, mutation, {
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
