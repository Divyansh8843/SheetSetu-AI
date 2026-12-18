import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useSheetSetu } from '../../lib/mockApi';

export function ToastContainer() {
  const { toasts, dismissToast } = useSheetSetu();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((toast) => {
        const styleMap = {
          success: 'bg-white border-emerald-200 text-[#0B1F3A]',
          warning: 'bg-white border-amber-300 text-[#0B1F3A]',
          error: 'bg-white border-red-300 text-[#0B1F3A]',
          info: 'bg-white border-blue-200 text-[#0B1F3A]',
        };

        const iconMap = {
          success: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
          warning: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
          error: <XCircle className="w-5 h-5 text-red-600 shrink-0" />,
          info: <Info className="w-5 h-5 text-[#2563EB] shrink-0" />,
        };

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto animate-fade-slide-up flex items-start gap-3 p-4 rounded-2xl border shadow-[0_12px_32px_rgba(11,31,58,0.14)] ${styleMap[toast.type]}`}
          >
            <div className="mt-0.5" aria-hidden="true">
              {iconMap[toast.type]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#0B1F3A]">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
