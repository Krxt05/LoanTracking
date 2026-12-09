// ─────────────────────────────────────────────────────────────
// components/ui/BottomSheet.tsx — แผ่น Bottom Sheet กระจก Liquid Glass บนมือถือ / Dialog กระจกบนจอใหญ่ (เด้งเปิดแบบสปริง GPU transform เท่านั้น)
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

/** ต้องตรงกับความยาว .animate-sheet-exit ใน index.css (230ms) */
const EXIT_MS = 230;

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
    }, EXIT_MS);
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
        'fixed inset-0 z-50 flex items-end justify-center pb-[max(0.5rem,env(safe-area-inset-bottom))] md:items-center md:p-4',
        closing && 'pointer-events-none'
      )}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'fixed inset-0 bg-[var(--scrim)]',
          closing ? 'animate-backdrop-exit' : 'animate-backdrop'
        )}
        onClick={onClose}
      />

      {/* แผ่นกระจก: บนมือถือยื่นเลยขอบล่างจอ 24px (-mb-6 pb-6) เพื่อให้เด้งสปริงได้โดยไม่เห็นช่องว่าง */}
      <div
        className={cn(
          'glass-sheet liquid-sheet relative z-10 mx-2 flex max-h-[calc(92dvh_-_1rem)] w-[calc(100%_-_1rem)] flex-col overflow-hidden rounded-[34px] md:mx-0 md:mb-0 md:max-h-[88dvh] md:w-full md:rounded-[28px]',
          closing ? 'animate-sheet-exit' : 'animate-sheet',
          maxWidthClass
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle สำหรับมือถือ */}
        <div className="flex justify-center pt-2 pb-1 md:hidden">
          <div className="h-[5px] w-9 rounded-full bg-zinc-900/20 dark:bg-white/25" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 pt-2 pb-3 md:pt-4">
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
              className="btn-tint flex h-9 w-9 items-center justify-center text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-zinc-50"
            >
              <X className="h-[18px] w-[18px] stroke-[2]" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div
          className={cn(
            'scroll-touch flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-4',
            !footer && 'pb-safe'
          )}
        >
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="glass-sheet-footer px-5 pt-3.5 pb-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
