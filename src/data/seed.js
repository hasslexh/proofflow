const STORAGE_KEY = 'proofflow_proofs_v1';

// Built-in crisp SVG mockups so demo works offline with zero external image failures
const hoodieMockup =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f1f5f9"/><stop offset="100%" stop-color="#e2e8f0"/></linearGradient></defs>
  <rect width="800" height="560" fill="url(#bg)"/>
  <g transform="translate(220,55)">
    <path d="M90 40 L40 90 L0 210 L62 230 L90 150 L90 410 L270 410 L270 150 L298 230 L360 210 L320 90 L270 40 Q180 95 90 40 Z" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
    <ellipse cx="180" cy="48" rx="52" ry="22" fill="#334155"/>
    <rect x="115" y="145" width="130" height="105" rx="10" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="6 4"/>
    <text x="180" y="185" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="800" fill="#ffffff">NORTH</text>
    <text x="180" y="212" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="700" fill="#38bdf8">RUN CLUB</text>
    <text x="180" y="234" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" letter-spacing="3" fill="#cbd5e1">EST. 2026</text>
  </g>
  <rect x="24" y="24" width="168" height="34" rx="17" fill="#0f172a" opacity="0.88"/>
  <text x="108" y="46" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#ffffff">PROOF v2 • FRONT PRINT</text>
  <text x="400" y="530" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" fill="#475569">Print width: 10.5 in • Embroidery matte finish • Placement: 3 in below collar</text>
</svg>`);

const tumblerMockup =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">
  <rect width="800" height="560" fill="#f8fafc"/>
  <g transform="translate(310,60)">
    <rect x="28" y="0" width="124" height="34" rx="8" fill="#0f172a"/>
    <path d="M18 34 L162 34 L148 415 Q145 432 128 432 L52 432 Q35 432 32 415 Z" fill="#0f766e" stroke="#115e59" stroke-width="4"/>
    <rect x="44" y="135" width="92" height="160" rx="8" fill="none" stroke="#99f6e4" stroke-width="2" stroke-dasharray="5 4"/>
    <text x="90" y="202" text-anchor="middle" font-family="Georgia,serif" font-size="22" font-weight="700" fill="#f0fdfa">SARAH</text>
    <line x1="64" y1="218" x2="116" y2="218" stroke="#5eead4" stroke-width="2"/>
    <text x="90" y="242" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" letter-spacing="2" fill="#ccfbf1">BRIDESMAID</text>
    <text x="90" y="264" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" fill="#99f6e4">JUNE 2027</text>
  </g>
  <rect x="24" y="24" width="176" height="34" rx="17" fill="#0f766e"/>
  <text x="112" y="46" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#ffffff">PROOF v1 • LASER ENGRAVE</text>
  <text x="400" y="530" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" fill="#475569">20oz Matte Teal Tumbler • Laser-etched silver finish</text>
</svg>`);

const mugMockup =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">
  <rect width="800" height="560" fill="#fffbeb"/>
  <g transform="translate(260,95)">
    <path d="M240 60 C310 60 310 260 240 260" fill="none" stroke="#1e293b" stroke-width="28" stroke-linecap="round"/>
    <rect x="10" y="15" width="235" height="310" rx="22" fill="#ffffff" stroke="#1e293b" stroke-width="5"/>
    <rect x="42" y="88" width="171" height="165" rx="12" fill="#fef3c7" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6 4"/>
    <text x="127" y="160" text-anchor="middle" font-family="Arial,sans-serif" font-size="22" font-weight="800" fill="#92400e">APEX</text>
    <text x="127" y="188" text-anchor="middle" font-family="Arial,sans-serif" font-size="15" font-weight="700" fill="#b45309">COFFEE CO.</text>
    <text x="127" y="218" text-anchor="middle" font-family="Arial,sans-serif" font-size="10" fill="#78350f">BATCH OF 50 UNITS</text>
  </g>
  <rect x="24" y="24" width="172" height="34" rx="17" fill="#b45309"/>
  <text x="110" y="46" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#ffffff">PROOF v2 • B2B APPROVAL</text>
  <text x="400" y="530" text-anchor="middle" font-family="Arial,sans-serif" font-size="13" fill="#78350f">11oz Ceramic Mug • Full-color sublimation print</text>
</svg>`);

export const SEED_PROOFS = [
  {
    id: 'pf-1042',
    orderNumber: '#1042',
    productTitle: 'Custom Heavyweight Hoodie (Black, L × 12)',
    customerName: 'Daniel Brooks',
    customerEmail: 'daniel@northrunclub.com',
    version: 2,
    status: 'pending', // 'pending' | 'revision' | 'approved'
    imageUrl: hoodieMockup,
    merchantNote: 'Updated chest logo size to 10.5 in as requested. Please confirm spelling and placement before we start embroidery.',
    history: [
      { time: '2 hours ago', actor: 'Store', text: 'Uploaded Proof v2 (resized front logo).' },
      { time: 'Yesterday', actor: 'Daniel Brooks', text: 'Requested revision: please make "NORTH RUN CLUB" slightly larger.' },
      { time: '2 days ago', actor: 'Store', text: 'Sent Proof v1 for approval.' },
    ],
    approvedBy: '',
    approvedAt: '',
    shopifyTag: 'proof-pending',
    createdAt: Date.now() - 3600000 * 2,
  },
  {
    id: 'pf-1041',
    orderNumber: '#1041',
    productTitle: 'Personalized 20oz Teal Tumbler × 6',
    customerName: 'Emily Carter',
    customerEmail: 'emily.carter@mail.com',
    version: 1,
    status: 'revision',
    imageUrl: tumblerMockup,
    merchantNote: 'Laser-engraved font preview. Silver finish will show after etching.',
    history: [
      { time: '4 hours ago', actor: 'Emily Carter', text: 'Requested revision: Please change "JUNE 2027" to "JULY 2027" on all 6 tumblers.' },
      { time: 'Yesterday', actor: 'Store', text: 'Sent Proof v1 for approval.' },
    ],
    approvedBy: '',
    approvedAt: '',
    shopifyTag: 'proof-revision',
    createdAt: Date.now() - 3600000 * 6,
  },
  {
    id: 'pf-1039',
    orderNumber: '#1039',
    productTitle: 'Wholesale Branded Ceramic Mug × 50',
    customerName: 'Apex Coffee Co.',
    customerEmail: 'orders@apexcoffee.co',
    version: 2,
    status: 'approved',
    imageUrl: mugMockup,
    merchantNote: 'Color matched to Pantone 138C warm amber.',
    history: [
      { time: 'Dec 23, 14:20', actor: 'Apex Coffee Co.', text: 'Approved Proof v2 — Ready for production!' },
      { time: 'Dec 22, 11:05', actor: 'Store', text: 'Uploaded Proof v2 for approval.' },
    ],
    approvedBy: 'Marcus Reed (Apex Coffee Co.)',
    approvedAt: '2026-12-23 14:20',
    shopifyTag: 'proof-approved',
    createdAt: Date.now() - 86400000 * 2,
  },
];

export function loadProofs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_PROOFS));
      return SEED_PROOFS;
    }
    return JSON.parse(raw);
  } catch {
    return SEED_PROOFS;
  }
}

export function saveProofs(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}
