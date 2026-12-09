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
        className="animate-toast pointer-events-auto flex max-w-md items-center gap-2.5 glass rounded-full px-4 py-2.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50"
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
