// ─────────────────────────────────────────────────────────────
// components/ui/BottomSheet.tsx — แผ่น Bottom Sheet บนมือถือ / Clean Dialog บนจอใหญ่
// ─────────────────────────────────────────────────────────────
import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/format';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  headerRight?: React.ReactNode;
  maxWidthClass?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  headerRight,
  maxWidthClass = 'md:max-w-md',
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="animate-backdrop fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        className={cn(
          'animate-sheet relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-zinc-200 bg-white shadow-2xl md:rounded-2xl dark:border-zinc-800 dark:bg-[#141414]',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle สำหรับมือถือ */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden">
          <div className="h-1 w-9 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200/80 px-5 pt-2.5 pb-3.5 md:pt-4 dark:border-zinc-800">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-zinc-950 dark:text-zinc-50">
              {title}
            </h2>
            {subtitle && (
              <div className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                {subtitle}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4 stroke-[1.75]" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="pb-safe border-t border-zinc-200/80 bg-zinc-50/70 px-5 pt-3.5 dark:border-zinc-800 dark:bg-[#111111]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
