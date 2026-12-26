import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Toast: React.FC = () => {
  const { toast, dismissToast } = useApp();
  if (!toast) return null;

  const toneStyles =
    toast.tone === 'error'
      ? 'bg-rose-950 text-rose-50 border-rose-800'
      : toast.tone === 'info'
        ? 'bg-slate-900 text-white border-slate-700'
        : 'bg-emerald-950 text-emerald-50 border-emerald-800';

  const Icon =
    toast.tone === 'error' ? AlertCircle : toast.tone === 'info' ? Info : CheckCircle2;

  return (
    <div className="fixed bottom-20 md:bottom-6 inset-x-4 md:inset-x-auto md:right-6 z-50 flex justify-center md:justify-end pointer-events-none">
      <div
        className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-xl max-w-md w-full md:w-auto ${toneStyles}`}
      >
        <Icon className="w-5 h-5 shrink-0" />
        <span className="text-sm font-medium flex-1">{toast.message}</span>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              dismissToast();
            }}
            className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white whitespace-nowrap cursor-pointer transition-colors"
          >
            {toast.actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Dismiss"
          className="text-white/60 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
