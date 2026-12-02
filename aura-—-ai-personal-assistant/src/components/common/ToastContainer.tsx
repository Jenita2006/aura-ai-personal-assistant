import { X, CheckCircle2, AlertCircle, Bell } from 'lucide-react';
import { useAura } from '../../context/AuraContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useAura();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-4 z-50 flex w-full max-w-sm flex-col gap-2 lg:bottom-6 lg:right-6"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lg transition-all duration-150 dark:border-slate-800 dark:bg-[#111827]"
        >
          <div className="mt-0.5 shrink-0">
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            ) : (
              <Bell className="h-4 w-4 text-violet-600 dark:text-violet-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {toast.title}
            </p>
            {toast.description ? (
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {toast.description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
