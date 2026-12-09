// ─────────────────────────────────────────────────────────────
// components/ui/Toast.tsx — แจ้งเตือนมินิมอลโทน Monochrome (สไตล์ Linear / Sonner)
// ─────────────────────────────────────────────────────────────
import { memo } from 'react';
import type { ToastState } from '../../hooks/useLoansApp';
import { cn } from '../../lib/format';

export const Toast = memo(function Toast({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="pt-safe pointer-events-none fixed inset-x-0 top-3 z-[100] flex justify-center px-4"
    >
      <div
        key={toast.id}
        className="animate-toast pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-sm font-medium text-zinc-50 shadow-lg dark:border-zinc-200 dark:bg-zinc-100 dark:text-zinc-950"
      >
        <span
          className={cn(
            'h-2 w-2 shrink-0 rounded-full',
            isSuccess ? 'bg-emerald-400 dark:bg-emerald-600' : 'bg-red-500'
          )}
        />
        <span className="leading-snug">{toast.text}</span>
      </div>
    </div>
  );
});
