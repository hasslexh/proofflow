import React, { useEffect, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Copy,
  Check,
  ExternalLink,
  Upload,
  Tag,
  X,
} from 'lucide-react';
import { fetchShopifyOrders } from '../utils/api';

export default function MerchantView({
  proofs,
  lang,
  shop = '',
  liveMode = false,
  onOpenBuyerPreview,
  onCreateProof,
  onUploadRevision,
}) {
  const zh = lang === 'zh';
  const [filter, setFilter] = useState('all');
  const [copiedId, setCopiedId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [revTarget, setRevTarget] = useState(null);
  const [shopifyOrders, setShopifyOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [form, setForm] = useState({
    orderGid: '',
    orderNumber: '#1001',
    productTitle: '',
    customerName: '',
    customerEmail: '',
    merchantNote: '',
    imageUrl: '',
  });

  useEffect(() => {
    if (!modalOpen || !liveMode || !shop) return;
    setOrdersLoading(true);
    fetchShopifyOrders(shop)
      .then((res) => {
        const list = res?.orders || [];
        setShopifyOrders(list);
        if (list.length > 0 && !form.orderGid) {
          const o = list[0];
          setForm((prev) => ({
            ...prev,
            orderGid: o.orderGid,
            orderNumber: o.orderNumber,
            productTitle: o.productTitle,
            customerName: o.customerName,
            customerEmail: o.customerEmail,
          }));
        }
      })
      .catch(() => setShopifyOrders([]))
      .finally(() => setOrdersLoading(false));
  }, [modalOpen, liveMode, shop]);

  const handleSelectOrder = (gid) => {
    const o = shopifyOrders.find((it) => it.orderGid === gid);
    if (!o) {
      setForm((prev) => ({ ...prev, orderGid: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      orderGid: o.orderGid,
      orderNumber: o.orderNumber,
      productTitle: o.productTitle,
      customerName: o.customerName,
      customerEmail: o.customerEmail,
    }));
  };

  const [revImage, setRevImage] = useState('');
  const [revNote, setRevNote] = useState('');

  const counts = {
    pending: proofs.filter((p) => p.status === 'pending').length,
    revision: proofs.filter((p) => p.status === 'revision').length,
    approved: proofs.filter((p) => p.status === 'approved').length,
  };

  const filtered = proofs
    .filter((p) => filter === 'all' || p.status === filter)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const copyLink = (id) => {
    const fakeUrl = `${window.location.origin}${window.location.pathname}?proof=${id}`;
    navigator.clipboard?.writeText(fakeUrl).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleFile = (e, setter) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setter(reader.result);
    reader.readAsDataURL(file);
  };

  const submitNew = (e) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.productTitle.trim()) return;
    onCreateProof({
      id: `pf-${Date.now().toString().slice(-4)}`,
      orderGid: form.orderGid || '',
      orderNumber: form.orderNumber.trim() || '#1001',
      productTitle: form.productTitle.trim(),
      customerName: form.customerName.trim(),
      customerEmail: form.customerEmail.trim() || 'buyer@example.com',
      version: 1,
      status: 'pending',
      imageUrl:
        form.imageUrl ||
        'data:image/svg+xml;utf8,' +
          encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560"><rect width="800" height="560" fill="#f1f5f9"/><rect x="160" y="90" width="480" height="380" rx="24" fill="#ffffff" stroke="#0f766e" stroke-width="4" stroke-dasharray="10 8"/><text x="400" y="270" text-anchor="middle" font-family="Arial,sans-serif" font-size="28" font-weight="800" fill="#0f766e">CUSTOM PROOF</text><text x="400" y="315" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#64748b">Uploaded design mockup preview</text></svg>`),
      merchantNote: form.merchantNote.trim(),
      history: [
        {
          time: 'Just now',
          actor: 'Store',
          text: 'Uploaded Proof v1 and generated approval link.',
        },
      ],
      approvedBy: '',
      approvedAt: '',
      shopifyTag: 'proof-pending',
      createdAt: Date.now(),
    });
    setModalOpen(false);
    setForm({
      orderNumber: `#${1044 + proofs.length}`,
      productTitle: '',
      customerName: '',
      customerEmail: '',
      merchantNote: '',
      imageUrl: '',
    });
  };

  const submitRevision = (e) => {
    e.preventDefault();
    if (!revTarget) return;
    onUploadRevision(revTarget.id, revImage || revTarget.imageUrl, revNote.trim());
    setRevTarget(null);
    setRevImage('');
    setRevNote('');
  };

  const badge = (status) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5" /> {zh ? '已确认可发货' : 'Approved'}
        </span>
      );
    }
    if (status === 'revision') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
          <AlertTriangle className="h-3.5 w-3.5" /> {zh ? '买家要求修改' : 'Revision Requested'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
        <Clock className="h-3.5 w-3.5" /> {zh ? '待买家确认' : 'Pending Approval'}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
            {zh ? '定制订单确认稿管理' : 'Order Proofs'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {zh
              ? '买家确认后自动标记 Shopify 订单标签 proof-approved，防止错发/漏确认'
              : 'Auto-tags Shopify orders with proof-approved once customers sign off.'}
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          {zh ? '新建确认稿' : 'New Proof'}
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{zh ? '待买家确认' : 'Awaiting Approval'}</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{counts.pending}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{zh ? '需修改样稿' : 'Needs Revision'}</span>
            <AlertTriangle className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-600">{counts.revision}</div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{zh ? '已放行生产' : 'Approved for Production'}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">{counts.approved}</div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'all', label: zh ? `全部 (${proofs.length})` : `All (${proofs.length})` },
          { key: 'revision', label: zh ? '需修改' : 'Needs Revision' },
          { key: 'pending', label: zh ? '待确认' : 'Pending' },
          { key: 'approved', label: zh ? '已通过' : 'Approved' },
        ].map((item) => (
          <button
            key={item.key}
            onClick={() => setFilter(item.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === item.key
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Proof Cards */}
      <div className="space-y-3">
        {filtered.map((proof) => (
          <div
            key={proof.id}
            className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80 md:flex-row md:items-center"
          >
            <img
              src={proof.imageUrl}
              alt={proof.productTitle}
              className="h-28 w-full shrink-0 rounded-xl border border-slate-200 object-cover md:h-24 md:w-36"
            />

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-extrabold text-slate-900">
                  {proof.orderNumber}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                  v{proof.version}
                </span>
                {badge(proof.status)}
                <span className="inline-flex items-center gap-1 rounded bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200">
                  <Tag className="h-3 w-3" /> {proof.shopifyTag}
                </span>
              </div>
              <div className="text-sm font-bold text-slate-800">{proof.productTitle}</div>
              <div className="text-xs text-slate-500">
                {proof.customerName} • {proof.customerEmail}
              </div>
              {proof.history?.[0] && (
                <div className="text-xs text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                  <span className="font-semibold">{proof.history[0].actor}:</span>{' '}
                  {proof.history[0].text}
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap gap-2 md:flex-col md:items-stretch">
              <button
                onClick={() => onOpenBuyerPreview(proof.id)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {zh ? '打开买家审批页' : 'Open Buyer View'}
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => copyLink(proof.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  {copiedId === proof.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" /> {zh ? '已复制' : 'Copied'}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> {zh ? '复制链接' : 'Copy Link'}
                    </>
                  )}
                </button>
                {proof.status !== 'approved' && (
                  <button
                    onClick={() => setRevTarget(proof)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                  >
                    <Upload className="h-3.5 w-3.5" /> v{proof.version + 1}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pricing preview card (for merchant validation) */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-teal-900 p-5 text-white shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-teal-300">
            {zh ? '订阅方案' : 'Plans & Pricing'}
          </div>
          <div className="mt-1 text-sm text-slate-200">
            {zh
              ? '免费版每月 10 单 • Starter $9/月（100 单）• Pro $24/月（不限量 + 去品牌标）'
              : 'Free: 10 proofs/mo • Starter: $9/mo (100 proofs) • Pro: $24/mo (Unlimited + White-label)'}
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-bold text-emerald-200 ring-1 ring-emerald-300/30">
          {zh ? '0 第三方 API 成本' : 'High Margin (>90%)'}
        </span>
      </div>

      {/* New Proof Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={submitNew}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {zh ? '新建定制确认稿' : 'Create Order Proof'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            {liveMode && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  {zh ? '从 Shopify 真实订单选择（自动回写标签）' : 'Select Shopify Order (auto-syncs tags)'}
                </label>
                <select
                  value={form.orderGid}
                  onChange={(e) => handleSelectOrder(e.target.value)}
                  className="w-full rounded-xl border border-teal-300 bg-teal-50/40 px-3 py-2 text-sm font-medium focus:border-teal-600 focus:outline-none"
                >
                  {ordersLoading ? (
                    <option value="">Loading Shopify orders...</option>
                  ) : shopifyOrders.length === 0 ? (
                    <option value="">No Shopify orders found (enter manually)</option>
                  ) : (
                    <>
                      <option value="">— Select an order —</option>
                      {shopifyOrders.map((o) => (
                        <option key={o.orderGid} value={o.orderGid}>
                          {o.orderNumber} • {o.customerName} — {o.productTitle}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="#1043"
                value={form.orderNumber}
                onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono focus:border-teal-600 focus:outline-none"
              />
              <input
                type="text"
                required
                placeholder={zh ? '客户姓名' : 'Customer name'}
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <input
              type="text"
              required
              placeholder={zh ? '定制商品名称（如：刻字项链 × 2）' : 'Custom product title'}
              value={form.productTitle}
              onChange={(e) => setForm({ ...form, productTitle: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <input
              type="email"
              placeholder={zh ? '客户邮箱' : 'Customer email'}
              value={form.customerEmail}
              onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <textarea
              rows={2}
              placeholder={zh ? '给买家的核对提示...' : 'Note to buyer (dimensions, spelling, finish)...'}
              value={form.merchantNote}
              onChange={(e) => setForm({ ...form, merchantNote: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-400 bg-teal-50/60 py-3 text-xs font-semibold text-teal-700 hover:bg-teal-50">
              <Upload className="h-4 w-4" />
              {form.imageUrl
                ? zh ? '已选择样稿图（点击更换）' : 'Mockup selected (click to change)'
                : zh ? '上传设计样稿图（可选）' : 'Upload mockup image (optional)'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFile(e, (url) => setForm({ ...form, imageUrl: url }))}
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              {zh ? '生成审批链接' : 'Create & Generate Approval Link'}
            </button>
          </form>
        </div>
      )}

      {/* Upload Revision Modal */}
      {revTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={submitRevision}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {zh
                  ? `上传修改版 v${revTarget.version + 1} (${revTarget.orderNumber})`
                  : `Upload Proof v${revTarget.version + 1} (${revTarget.orderNumber})`}
              </h3>
              <button type="button" onClick={() => setRevTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-teal-400 bg-teal-50/60 py-3 text-xs font-semibold text-teal-700">
              <Upload className="h-4 w-4" />
              {revImage
                ? zh ? '已选择新版图片' : 'New mockup selected'
                : zh ? '上传修改后的设计图' : 'Upload updated mockup'}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e, setRevImage)} />
            </label>
            <textarea
              rows={2}
              placeholder={zh ? '说明改了什么...' : 'What changed in this version?'}
              value={revNote}
              onChange={(e) => setRevNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
            >
              {zh ? '发送新版给买家确认' : 'Send Updated Proof'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
