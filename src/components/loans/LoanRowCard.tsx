// ─────────────────────────────────────────────────────────────
// components/loans/LoanRowCard.tsx — การ์ดรายการสัญญากู้ในแท็บ "ลูกหนี้"
// ─────────────────────────────────────────────────────────────
import { MessageCircle } from 'lucide-react';
import type { LoanRecord } from '../../types/loan';
import { cn, formatBaht, formatThaiShortDate } from '../../lib/format';
import { isLoanActive } from '../../lib/loanCalc';
import { LoanStatusBadge } from '../ui/StatusBadge';

interface LoanRowCardProps {
  loan: LoanRecord;
  onSelect: (loan: LoanRecord) => void;
  onRemind?: (loan: LoanRecord) => void;
}

export function LoanRowCard({ loan, onSelect, onRemind }: LoanRowCardProps) {
  const active = isLoanActive(loan);
  const displayAmount =
    loan.isScam || loan.isWithdrawn
      ? loan.principal
      : loan.isPaid || loan.isRenewed
        ? loan.paidAmount || loan.totalExpected
        : loan.totalExpected;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(loan)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(loan);
        }
      }}
      className={cn(
        'flex items-center justify-between gap-3 rounded-2xl border bg-white p-3.5 transition-colors hover:bg-slate-50/80 dark:bg-[#131a26] dark:hover:bg-[#182130]',
        loan.isOverdue
          ? 'border-rose-300/90 dark:border-rose-500/40'
          : 'border-slate-200/85 dark:border-slate-800'
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold',
            loan.isScam || loan.isOverdue
              ? 'bg-rose-500/12 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
              : loan.isPaid
                ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                : loan.isRenewed
                  ? 'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                  : loan.isWithdrawn
                    ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
          )}
        >
          {loan.name.charAt(0).toUpperCase()}
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {loan.name}
            </span>
            <LoanStatusBadge loan={loan} />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="num">{loan.id}</span>
            {!loan.isWithdrawn && (
              <>
                <span>·</span>
                <span>
                  {active
                    ? `ครบ ${formatThaiShortDate(loan.dueDate)}`
                    : `จ่าย ${formatThaiShortDate(loan.actualDate || loan.dueDate)}`}
                </span>
                {loan.historicalRenewalCount > 0 && active && (
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    · ต่อ {loan.historicalRenewalCount}x
                  </span>
                )}
              </>
            )}
            {loan.isWithdrawn && loan.borrowDate && (
              <>
                <span>·</span>
                <span>วันที่ {formatThaiShortDate(loan.borrowDate)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="text-right">
          <div
            className={cn(
              'num text-base font-extrabold',
              loan.isScam
                ? 'text-rose-600 dark:text-rose-400'
                : loan.isWithdrawn
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-white'
            )}
          >
            {formatBaht(displayAmount)}
          </div>
          {!loan.isWithdrawn && !loan.isScam && (
            <div className="num text-[11px] text-slate-500 dark:text-slate-400">
              ต้น {formatBaht(loan.principal)} · +{formatBaht(loan.expectedInterest)}
            </div>
          )}
        </div>

        {active && onRemind && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemind(loan);
            }}
            aria-label={`ส่งข้อความทวง ${loan.name}`}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            <MessageCircle className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
