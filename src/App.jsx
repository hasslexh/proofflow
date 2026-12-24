import React, { useState } from 'react';
import { ShieldCheck, Globe } from 'lucide-react';
import { loadProofs, saveProofs } from './data/seed';
import MerchantView from './components/MerchantView';
import BuyerPortalView from './components/BuyerPortalView';

export default function App() {
  const [proofs, setProofs] = useState(loadProofs);
  const [buyerProofId, setBuyerProofId] = useState(null);
  const [lang, setLang] = useState('zh');

  const persist = (next) => {
    setProofs(next);
    saveProofs(next);
  };

  const handleCreateProof = (item) => {
    persist([item, ...proofs]);
  };

  const handleUploadRevision = (id, newImageUrl, note) => {
    const next = proofs.map((p) => {
      if (p.id !== id) return p;
      const newVer = p.version + 1;
      return {
        ...p,
        version: newVer,
        status: 'pending',
        shopifyTag: 'proof-pending',
        imageUrl: newImageUrl,
        merchantNote: note || p.merchantNote,
        history: [
          {
            time: 'Just now',
            actor: 'Store',
            text: `Uploaded Proof v${newVer}${note ? `: ${note}` : '.'}`,
          },
          ...(p.history || []),
        ],
      };
    });
    persist(next);
  };

  const handleApprove = (id, signedName) => {
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const next = proofs.map((p) =>
      p.id === id
        ? {
            ...p,
            status: 'approved',
            shopifyTag: 'proof-approved',
            approvedBy: signedName,
            approvedAt: stamp,
            history: [
              {
                time: 'Just now',
                actor: signedName,
                text: `Approved Proof v${p.version} — Order tagged proof-approved.`,
              },
              ...(p.history || []),
            ],
          }
        : p
    );
    persist(next);
  };

  const handleRequestRevision = (id, text) => {
    const next = proofs.map((p) =>
      p.id === id
        ? {
            ...p,
            status: 'revision',
            shopifyTag: 'proof-revision',
            history: [
              {
                time: 'Just now',
                actor: p.customerName,
                text: `Requested revision: ${text}`,
              },
              ...(p.history || []),
            ],
          }
        : p
    );
    persist(next);
  };

  const activeProof = proofs.find((p) => p.id === buyerProofId) || null;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <button
            onClick={() => setBuyerProofId(null)}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-slate-900">ProofFlow</span>
                <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 ring-1 ring-teal-200">
                  for Shopify
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {lang === 'zh'
                  ? '定制商品确认稿审批门户（MVP 第一版）'
                  : 'Custom Product Proof Approval Portal'}
              </p>
            </div>
          </button>

          <button
            onClick={() => setLang((l) => (l === 'zh' ? 'en' : 'zh'))}
            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            <Globe className="h-3.5 w-3.5" />
            {lang === 'zh' ? 'EN' : '中文'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {activeProof ? (
          <BuyerPortalView
            proof={activeProof}
            lang={lang}
            onBack={() => setBuyerProofId(null)}
            onApprove={handleApprove}
            onRequestRevision={handleRequestRevision}
          />
        ) : (
          <MerchantView
            proofs={proofs}
            lang={lang}
            onOpenBuyerPreview={(id) => setBuyerProofId(id)}
            onCreateProof={handleCreateProof}
            onUploadRevision={handleUploadRevision}
          />
        )}
      </main>
    </div>
  );
}
