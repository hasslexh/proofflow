const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function isBackendConfigured() {
  return Boolean(API_BASE);
}

export function getShopFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shop') || '';
}

export function getProofTokenFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('proof') || '';
}

export async function getSessionToken() {
  try {
    if (window.shopify && typeof window.shopify.idToken === 'function') {
      return await window.shopify.idToken();
    }
  } catch {
    // Not inside embedded Shopify Admin frame
  }
  return '';
}

async function request(path, options = {}) {
  const token = await getSessionToken();
  const authHeader = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...authHeader, ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function fetchProofs(shop) {
  return request(`/api/proofs?shop=${encodeURIComponent(shop)}`);
}

export async function fetchShopifyOrders(shop) {
  return request(`/api/orders?shop=${encodeURIComponent(shop)}`);
}

export async function fetchPublicProof(token) {
  return request(`/api/public/proofs/${encodeURIComponent(token)}`);
}

export async function createProofApi(shop, payload) {
  return request(`/api/proofs?shop=${encodeURIComponent(shop)}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function approveProofApi(token, signedName) {
  return request(`/api/public/proofs/${encodeURIComponent(token)}/approve`, {
    method: 'POST',
    body: JSON.stringify({ signedName }),
  });
}

export async function requestRevisionApi(token, note) {
  return request(`/api/public/proofs/${encodeURIComponent(token)}/revision`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  });
}

export async function uploadVersionApi(shop, id, imageUrl, note) {
  return request(`/api/proofs/${encodeURIComponent(id)}/version?shop=${encodeURIComponent(shop)}`, {
    method: 'POST',
    body: JSON.stringify({ imageUrl, note }),
  });
}

export async function startBillingApi(shop, plan) {
  return request(`/api/billing/subscribe?shop=${encodeURIComponent(shop)}`, {
    method: 'POST',
    body: JSON.stringify({ plan }),
  });
}
