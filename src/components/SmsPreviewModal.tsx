import React, { useEffect, useState } from 'react';
import { Copy, MessageSquare, Phone, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from './Modal';
import {
  countSmsSegments,
  detectCarrierHint,
  formatPhoneDisplay,
  openNativeSms,
} from '../utils/sms';

export const SmsPreviewModal: React.FC = () => {
  const { smsPreview, closeSmsPreview, state, showToast } = useApp();
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (smsPreview) {
      setMessage(smsPreview.message);
      setCopied(false);
    }
  }, [smsPreview]);

  if (!smsPreview) return null;

  const carrier = detectCarrierHint(smsPreview.phone);
  const seg = countSmsSegments(message);

  const handleOpenSms = () => {
    openNativeSms(smsPreview.phone, message, state.profile.defaultCountryCode);
    smsPreview.onSent?.();
    showToast({
      message: `Opening SMS app for ${smsPreview.recipientName}...`,
      tone: 'info',
    });
    closeSmsPreview();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      showToast({ message: 'Message copied to clipboard', tone: 'success' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast({ message: 'Could not copy automatically. Please select and copy.', tone: 'error' });
    }
  };

  return (
    <Modal
      open={Boolean(smsPreview)}
      onClose={closeSmsPreview}
      title={smsPreview.title}
      subtitle="Opens your phone's default SIM Messages app (Mobitel / Dialog / etc.)"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">Recipient</p>
            <p className="text-sm font-semibold text-slate-900 truncate">
              {smsPreview.recipientName}
            </p>
          </div>
          <div className="text-right shrink-0">
            <a
              href={`tel:${smsPreview.phone}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
            >
              <Phone className="w-3.5 h-3.5" />
              {formatPhoneDisplay(smsPreview.phone)}
            </a>
            {carrier && (
              <p className="text-[11px] font-medium text-slate-500">{carrier} SIM</p>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">SMS Message</label>
            <span
              className={`text-xs font-medium ${
                seg.segments > 1 ? 'text-amber-600' : 'text-slate-500'
              }`}
            >
              {seg.chars} chars · {seg.segments} SMS
            </span>
          </div>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          {seg.segments > 1 && (
            <p className="text-[11px] text-amber-700 mt-1">
              Tip: Shorten slightly under {seg.limit} characters to use only 1 SMS credit from your package.
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleOpenSms}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm shadow-indigo-200 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            Open SMS App & Send
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </Modal>
  );
};
