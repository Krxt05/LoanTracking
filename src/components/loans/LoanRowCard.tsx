// ─────────────────────────────────────────────────────────────
// components/loans/LoanRowCard.tsx — แถวรายการสัญญาแบบ Ledger คมชัดบนมือถือ (Memoized)
// ─────────────────────────────────────────────────────────────
import { memo } from 'react';
import { Send } from 'lucide-react';
import type { LoanRecord } from '../../types/loan';
import { cn, formatBaht, formatThaiShortDate } from '../../lib/format';
import { isLoanActive } from '../../lib/loanCalc';
import { LoanStatusBadge } from '../ui/StatusBadge';

interface LoanRowCardProps {
  loan: LoanRecord;
  onSelect: (loan: LoanRecord) => void;
  onRemind?: (loan: LoanRecord) => void;
}

export const LoanRowCard = memo(function LoanRowCard({
  loan,
  onSelect,
  onRemind,
}: LoanRowCardProps) {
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
      className="ledger-row flex min-h-[64px] items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-zinc-50/80 dark:hover:bg-white/[0.025]"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-bold text-zinc-950 dark:text-zinc-100">
            {loan.name}
          </span>
          <LoanStatusBadge loan={loan} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="num">
            {loan.id.startsWith('TMP_') ? 'กำลังซิงค์รหัส…' : loan.id}
          </span>
          {!loan.isWithdrawn ? (
            <>
              <span>·</span>
              <span>
                {active
                  ? `ครบ ${formatThaiShortDate(loan.dueDate)}`
                  : `ปิดเมื่อ ${formatThaiShortDate(loan.actualDate || loan.dueDate)}`}
              </span>
              {loan.historicalRenewalCount > 0 && active && (
                <span>· ต่อ {loan.historicalRenewalCount}x</span>
              )}
            </>
          ) : (
            loan.borrowDate && (
              <>
                <span>·</span>
                <span>{formatThaiShortDate(loan.borrowDate)}</span>
              </>
            )
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <div className="text-right">
          <div
            className={cn(
              'num text-base font-bold tracking-tight',
              loan.isScam
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-950 dark:text-zinc-50'
            )}
          >
            {formatBaht(displayAmount)}
          </div>
          {!loan.isWithdrawn && !loan.isScam && (
            <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              ต้น {formatBaht(loan.principal)} ·{' '}
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                +{formatBaht(loan.expectedInterest)}
              </span>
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
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-surface text-zinc-600 hover:bg-subtle hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
          >
            <Send className="h-4 w-4 stroke-[1.8]" />
          </button>
        )}
      </div>
    </div>
  );
});
