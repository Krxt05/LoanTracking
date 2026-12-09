// ─────────────────────────────────────────────────────────────
// components/ui/Toast.tsx — แถบแจ้งเตือนสถานะการทำงานมุมบนจอ (ไม่บังปุ่มนิ้วโป้งด้านล่าง)
// ─────────────────────────────────────────────────────────────
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ToastState } from '../../hooks/useLoansApp';
import { cn } from '../../lib/format';

export function Toast({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pt-safe pointer-events-none fixed inset-x-0 top-3 z-[100] flex justify-center px-4"
    >
      <div
        className={cn(
          'pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl ring-1 ring-white/15',
          isSuccess ? 'bg-emerald-600 dark:bg-emerald-500 dark:text-slate-950' : 'bg-rose-600'
        )}
      >
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        ) : (
          <AlertCircle className="h-4 w-4 shrink-0" />
        )}
        <span className="leading-snug">{toast.text}</span>
      </div>
    </div>
  );
}
