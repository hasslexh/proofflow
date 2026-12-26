import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Clock,
  History,
} from 'lucide-react';

export default function BuyerPortalView({
  proof,
  lang,
  standalone = false,
  onBack,
  onApprove,
  onRequestRevision,
}) {
  const zh = lang === 'zh';
  const [signature, setSignature] = useState(proof.customerName || '');
  const [confirmed, setConfirmed] = useState(false);
  const [revisionMode, setRevisionMode] = useState(false);
  const [revisionText, setRevisionText] = useState('');
  const [error, setError] = useState('');

  const handleApprove = () => {
    if (!confirmed) {
      setError(zh ? '请先勾选确认核对无误' : 'Please check the box to confirm all details.');
      return;
    }
    if (!signature.trim()) {
      setError(zh ? '请输入您的姓名作为电子确认签名' : 'Please type your name to sign off.');
      return;
    }
    setError('');
    onApprove(proof.id, signature.trim());
  };

  const handleRevision = (e) => {
    e.preventDefault();
    if (!revisionText.trim()) {
      setError(zh ? '请填写需要修改的具体内容' : 'Please describe what needs to be changed.');
      return;
    }
    setError('');
    onRequestRevision(proof.id, revisionText.trim());
    setRevisionMode(false);
    setRevisionText('');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {!standalone && (
        <div className="flex items-center justify-between">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            {zh ? '返回商家后台' : 'Back to Order Proofs'}
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            {zh ? '买家审批视图预览' : 'Customer Portal Preview'}
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-slate-200">
        {/* Store Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 px-6 py-4 text-white">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-teal-300">
              {zh ? '订单样稿确认' : 'Design Proof Approval'}
            </div>
            <h2 className="text-lg font-extrabold">
              Order {proof.orderNumber} • Proof v{proof.version}
            </h2>
          </div>
          {proof.status === 'approved' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white">
              <CheckCircle2 className="h-4 w-4" /> {zh ? '已确认批准' : 'Approved'}
            </span>
          ) : proof.status === 'revision' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-xs font-bold text-white">
              <AlertTriangle className="h-4 w-4" /> {zh ? '等待修改新版' : 'Revision Requested'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950">
              <Clock className="h-4 w-4" /> {zh ? '请核对确认' : 'Action Needed'}
            </span>
          )}
        </div>

        <div className="p-6 space-y-5">
          <div>
            <div className="text-sm font-bold text-slate-900">{proof.productTitle}</div>
            <div className="text-xs text-slate-500">
              {zh ? '客户：' : 'Prepared for: '}
              <span className="font-semibold text-slate-700">{proof.customerName}</span>
            </div>
          </div>

          {/* Proof Image */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <img
              src={proof.imageUrl}
              alt={proof.productTitle}
              className="w-full max-h-[460px] object-contain"
            />
          </div>

          {proof.merchantNote && (
            <div className="rounded-xl bg-teal-50 p-4 text-sm text-teal-900 ring-1 ring-teal-200/70">
              <div className="text-xs font-bold uppercase tracking-wider text-teal-700">
                {zh ? '商家备注' : 'Note from Studio'}
              </div>
              <p className="mt-1">{proof.merchantNote}</p>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}

          {/* Action area */}
          {proof.status === 'approved' ? (
            <div className="rounded-2xl bg-emerald-50 p-5 text-center ring-1 ring-emerald-200 space-y-1">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <div className="text-base font-extrabold text-emerald-900">
                {zh ? '您已确认此设计，订单已进入生产队列！' : 'Design Approved — Ready for Production!'}
              </div>
              <div className="text-xs text-emerald-700">
                {zh ? '电子签名：' : 'Signed by '}
                <strong>{proof.approvedBy}</strong> • {proof.approvedAt}
              </div>
              <div className="pt-1 font-mono text-[11px] text-emerald-700">
                {proof.tagSynced
                  ? <>Shopify Order Tag synced: <strong>proof-approved</strong></>
                  : <>Approval saved locally (no linked Shopify order tag synced)</>}
              </div>
            </div>
          ) : !revisionMode ? (
            <div className="rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200 space-y-4">
              <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-teal-700"
                />
                <span>
                  {zh
                    ? '我已仔细核对文字拼写、排版位置与颜色细节，确认无误并同意按此样稿安排生产。'
                    : 'I have carefully reviewed all spelling, layout, sizing, and colors, and I approve this proof for production.'}
                </span>
              </label>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  {zh ? '电子签名（输入您的全名）' : 'Electronic Sign-off (Full Name)'}
                </label>
                <input
                  type="text"
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  onClick={handleApprove}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {zh ? '确认无误，安排生产' : 'Approve Design'}
                </button>
                <button
                  onClick={() => {
                    setError('');
                    setRevisionMode(true);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100"
                >
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                  {zh ? '需要修改' : 'Request Revision'}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleRevision}
              className="rounded-2xl bg-rose-50/70 p-5 ring-1 ring-rose-200 space-y-3"
            >
              <div className="text-sm font-bold text-rose-900">
                {zh ? '请告诉我们哪里需要修改' : 'What changes would you like?'}
              </div>
              <textarea
                rows={3}
                value={revisionText}
                onChange={(e) => setRevisionText(e.target.value)}
                placeholder={
                  zh
                    ? '例如：请把年份改成 JULY 2027，字体稍微放大一点...'
                    : 'e.g. Please change "JUNE" to "JULY" and center the logo slightly higher.'
                }
                className="w-full rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-sm focus:border-rose-500 focus:outline-none"
              />
              <div className="flex gap-2.5">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white hover:bg-rose-700"
                >
                  {zh ? '提交修改意见' : 'Submit Revision Request'}
                </button>
                <button
                  type="button"
                  onClick={() => setRevisionMode(false)}
                  className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  {zh ? '取消' : 'Cancel'}
                </button>
              </div>
            </form>
          )}

          {/* Version History */}
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
              <History className="h-3.5 w-3.5" />
              {zh ? '确认与修改记录（防扯皮留痕）' : 'Audit Trail & Revision History'}
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600">
              {(proof.history || []).map((h, i) => (
                <li key={i} className="flex gap-2">
                  <span className="shrink-0 text-slate-400">{h.time}</span>
                  <span>
                    <strong className="text-slate-800">{h.actor}:</strong> {h.text}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-dashed border-slate-200 pt-3 text-center text-[11px] text-slate-400">
            Powered by ProofFlow • Custom Order Approval Portal for Shopify
          </div>
        </div>
      </div>
    </div>
  );
}
