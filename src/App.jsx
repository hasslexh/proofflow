import React, { useEffect, useState } from 'react';
import { ShieldCheck, Globe } from 'lucide-react';
import { loadProofs, saveProofs } from './data/seed';
import {
  isBackendConfigured,
  getShopFromUrl,
  getProofTokenFromUrl,
  getSessionToken,
  fetchProofs,
  fetchPublicProof,
  createProofApi,
  approveProofApi,
  requestRevisionApi,
  uploadVersionApi,
} from './utils/api';
import MerchantView from './components/MerchantView';
import BuyerPortalView from './components/BuyerPortalView';

export default function App() {
  const standaloneToken = getProofTokenFromUrl();
  const shop = getShopFromUrl();
  // Connect to live backend when opened inside a real Shopify store (?shop=...) or via real buyer link (?proof=...)
  const liveMode = isBackendConfigured() && Boolean(shop || standaloneToken);

  const [proofs, setProofs] = useState(() => (liveMode ? [] : loadProofs()));
  const [standaloneProof, setStandaloneProof] = useState(null);
  const [buyerProofId, setBuyerProofId] = useState(null);
  const [lang, setLang] = useState('en');
  const [loading, setLoading] = useState(liveMode);

  useEffect(() => {
    // Trigger App Bridge session token check whenever opened inside Shopify Admin
    getSessionToken();

    if (!liveMode) {
      if (standaloneToken) {
        const local = loadProofs().find((p) => p.id === standaloneToken);
        if (local) setStandaloneProof(local);
      }
      setLoading(false);
      return;
    }

    (async () => {
      try {
        if (standaloneToken) {
          const data = await fetchPublicProof(standaloneToken);
          setStandaloneProof(data.proof || null);
        } else if (shop) {
          const data = await fetchProofs(shop);
          setProofs(data.proofs || []);
        }
      } catch (err) {
        console.error('Failed to sync with backend:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [liveMode, standaloneToken, shop]);

  const persist = (next) => {
    setProofs(next);
    if (!liveMode) saveProofs(next);
  };

  const handleCreateProof = async (item) => {
    if (liveMode && shop) {
      const res = await createProofApi(shop, item);
      setProofs((prev) => [res.proof, ...prev]);
      return;
    }
    persist([item, ...proofs]);
  };

  const handleUploadRevision = async (id, newImageUrl, note) => {
    if (liveMode && shop) {
      const res = await uploadVersionApi(shop, id, newImageUrl, note);
      setProofs((prev) => prev.map((p) => (p.id === id ? res.proof : p)));
      return;
    }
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

  const handleApprove = async (id, signedName) => {
    if (liveMode) {
      const targetToken = standaloneToken || id;
      const res = await approveProofApi(targetToken, signedName);
      if (standaloneToken) setStandaloneProof(res.proof);
      else setProofs((prev) => prev.map((p) => (p.id === id ? res.proof : p)));
      return;
    }
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const update = (p) => ({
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
    });
    const next = proofs.map((p) => (p.id === id ? update(p) : p));
    persist(next);
    if (standaloneProof && standaloneProof.id === id) {
      setStandaloneProof(update(standaloneProof));
    }
  };

  const handleRequestRevision = async (id, text) => {
    if (liveMode) {
      const targetToken = standaloneToken || id;
      const res = await requestRevisionApi(targetToken, text);
      if (standaloneToken) setStandaloneProof(res.proof);
      else setProofs((prev) => prev.map((p) => (p.id === id ? res.proof : p)));
      return;
    }
    const update = (p) => ({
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
    });
    const next = proofs.map((p) => (p.id === id ? update(p) : p));
    persist(next);
    if (standaloneProof && standaloneProof.id === id) {
      setStandaloneProof(update(standaloneProof));
    }
  };

  // Standalone customer approval portal mode (when opened via ?proof=xxx)
  if (standaloneToken) {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-8">
        {loading ? (
          <div className="py-20 text-center text-sm text-slate-500">Loading proof...</div>
        ) : standaloneProof ? (
          <BuyerPortalView
            proof={standaloneProof}
            lang={lang}
            standalone
            onBack={() => {}}
            onApprove={handleApprove}
            onRequestRevision={handleRequestRevision}
          />
        ) : (
          <div className="mx-auto max-w-md rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
            <h2 className="text-base font-bold text-slate-900">Proof link not found</h2>
            <p className="mt-1 text-xs text-slate-500">
              Please check the link sent by the store or contact support.
            </p>
          </div>
        )}
      </div>
    );
  }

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
                  ? '定制商品确认稿审批门户'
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
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading order proofs...</div>
        ) : activeProof ? (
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
            shop={shop}
            liveMode={liveMode}
            onOpenBuyerPreview={(id) => setBuyerProofId(id)}
            onCreateProof={handleCreateProof}
            onUploadRevision={handleUploadRevision}
          />
        )}
      </main>
    </div>
  );
}
