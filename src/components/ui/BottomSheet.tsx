// ─────────────────────────────────────────────────────────────
// components/ui/BottomSheet.tsx — แผ่น Bottom Sheet บนมือถือ / Modal บนจอใหญ่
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
  maxWidthClass = 'md:max-w-lg',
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
        className="animate-backdrop fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        className={cn(
          'animate-sheet relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-[#131a26] dark:ring-1 dark:ring-slate-800 md:rounded-3xl',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle pill สำหรับมือถือ */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 pt-2 pb-3.5 md:pt-5 dark:border-slate-800/80">
          <div className="min-w-0">
            {subtitle && (
              <div className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
                {subtitle}
              </div>
            )}
            <h2 className="truncate text-lg font-bold text-slate-900 dark:text-slate-50">
              {title}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>

        {/* Sticky Thumb-Zone Footer */}
        {footer && (
          <div className="pb-safe border-t border-slate-100 bg-slate-50/90 px-5 pt-3.5 dark:border-slate-800/80 dark:bg-[#0f1520]/95">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
