// ─────────────────────────────────────────────────────────────
// components/ui/BottomSheet.tsx — แผ่น Bottom Sheet บนมือถือ / Clean Dialog บนจอใหญ่ (60fps GPU Enter/Exit)
// ─────────────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react';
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

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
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
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (!rendered) return;
    if (prefersReducedMotion()) {
      setRendered(false);
      setClosing(false);
      return;
    }
    setClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, 170);
    return () => window.clearTimeout(timer);
  }, [open, rendered]);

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

  if (!rendered) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4',
        closing && 'pointer-events-none'
      )}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'fixed inset-0 bg-black/55 backdrop-blur-[2px]',
          closing ? 'animate-backdrop-exit' : 'animate-backdrop'
        )}
        onClick={onClose}
      />

      <div
        className={cn(
          'relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-hairline bg-surface shadow-2xl md:rounded-2xl',
          closing ? 'animate-sheet-exit' : 'animate-sheet',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle สำหรับมือถือ */}
        <div className="flex justify-center pt-2.5 pb-1 md:hidden">
          <div className="h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-hairline px-5 pt-2.5 pb-3.5 md:pt-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-zinc-950 dark:text-zinc-50">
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
              className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-500 hover:bg-subtle hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <X className="h-5 w-5 stroke-[1.8]" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="scroll-touch flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="pb-safe border-t border-hairline bg-canvas/85 px-5 pt-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
