// ─────────────────────────────────────────────────────────────
// components/loans/CollectionCard.tsx — แถวงานทวงแบบ Ledger Triage (สไตล์ Linear / Stripe)
// ตัวเลขทั้งยอดปิดและต่อดอกคมชัด + ปุ่มกดนิ้วเดียวสูง 44px ไม่เบียดขอบ + Memoized ลด Re-render
// ─────────────────────────────────────────────────────────────
import { memo } from 'react';
import { Copy, Send } from 'lucide-react';
import type { LoanRecord, LoanStatusAction } from '../../types/loan';
import { cn, formatBaht, formatThaiShortDate } from '../../lib/format';
import { estimateLoanPenalty } from '../../lib/loanCalc';

interface CollectionCardProps {
  loan: LoanRecord;
  now?: Date;
  isPending?: boolean;
  onQuickCopy: (loan: LoanRecord, withPenalty: boolean) => void;
  onOpenReminder: (loan: LoanRecord) => void;
  onOpenSettle: (loan: LoanRecord, action: LoanStatusAction) => void;
  onSelectDetail: (loan: LoanRecord) => void;
}

export const CollectionCard = memo(function CollectionCard({
  loan,
  now = new Date(),
  isPending = false,
  onQuickCopy,
  onOpenReminder,
  onOpenSettle,
  onSelectDetail,
}: CollectionCardProps) {
  const penEst = estimateLoanPenalty(loan, now);
  const suggestedPen = penEst.suggestedAmount;
  const closeAmount = loan.principal + loan.expectedInterest + suggestedPen;
  const renewAmount = loan.expectedInterest + suggestedPen;
  const isBreakEven = loan.historicalRenewalInterest >= loan.principal && loan.principal > 0;
  const isOverdue = loan.isOverdue || penEst.type === 'daily';
  const isLateHour = penEst.type === 'hourly';

  return (
    <div
      className={cn(
        'ledger-row px-4 py-4 transition-colors hover:bg-zinc-50/70 sm:px-5 dark:hover:bg-white/[0.025]',
        isOverdue
          ? 'border-l-[3px] border-l-red-500'
          : isLateHour
            ? 'border-l-[3px] border-l-amber-500'
            : ''
      )}
    >
      {/* บรรทัดบน: ชื่อผู้กู้ + รายละเอียดสัญญา | ตัวเลขยอดปิด & ยอดต่อดอก */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectDetail(loan)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectDetail(loan);
          }
        }}
        className="flex min-h-[52px] items-start justify-between gap-3"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'h-2 w-2 shrink-0 rounded-full',
                isOverdue ? 'bg-red-500' : 'bg-amber-500'
              )}
            />
            <h3 className="truncate text-base font-bold text-zinc-950 dark:text-zinc-50">
              {loan.name}
            </h3>
            <span className="num text-xs text-zinc-400 dark:text-zinc-500">
              {loan.id.startsWith('TMP_') ? 'กำลังซิงค์รหัส…' : loan.id}
            </span>
            {isOverdue ? (
              <span className="rounded bg-red-500/10 px-1.5 py-0.5 text-xs font-semibold text-red-600 dark:bg-red-500/16 dark:text-red-300">
                เลย {penEst.daysLate || loan.daysLate} วัน
              </span>
            ) : isLateHour ? (
              <span className="rounded bg-amber-500/12 px-1.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/16 dark:text-amber-300">
                เลย 16:00 ({penEst.hoursLate} ชม.)
              </span>
            ) : null}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="num font-medium text-zinc-700 dark:text-zinc-300">
              ต้น {formatBaht(loan.principal)}
            </span>
            <span>·</span>
            <span>
              {loan.daysBorrowed} วัน ({loan.interestRate}%)
            </span>
            {loan.historicalRenewalCount > 0 && (
              <>
                <span>·</span>
                <span
                  className={cn(
                    isBreakEven && 'font-semibold text-emerald-700 dark:text-emerald-400'
                  )}
                >
                  ต่อมา {loan.historicalRenewalCount} รอบ
                  {isBreakEven ? ' · คุ้มต้นแล้ว' : ''}
                </span>
              </>
            )}
            {suggestedPen > 0 && (
              <>
                <span>·</span>
                <span
                  className={cn(
                    'num font-semibold',
                    isOverdue
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-amber-700 dark:text-amber-400'
                  )}
                >
                  รวมปรับ +{formatBaht(suggestedPen)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* ตัวเลขขวา: ยอดปิด (เด่น 20px) + ยอดต่อดอก (ชัด 14px) */}
        <div className="shrink-0 text-right">
          <div className="num text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            {formatBaht(closeAmount)}
          </div>
          <div className="num mt-0.5 text-sm font-semibold text-zinc-600 dark:text-zinc-300">
            ต่อดอก {formatBaht(renewAmount)}
          </div>
        </div>
      </div>

      {/* บรรทัดล่าง: ปุ่มสั่งการนิ้วเดียวสูง 44px คุมโทน Monochrome (Outline → Soft → Solid Ink) */}
      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onQuickCopy(loan, suggestedPen > 0)}
          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface px-2.5 text-[13px] font-semibold whitespace-nowrap text-zinc-800 hover:bg-subtle sm:flex-none sm:px-3.5 dark:text-zinc-200"
        >
          <Copy className="h-3.5 w-3.5 shrink-0 stroke-[1.9]" />
          <span className="sm:hidden">คัดลอก</span>
          <span className="hidden sm:inline">คัดลอกทวง</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenReminder(loan)}
          aria-label={`เปิดข้อความและแชร์ให้ ${loan.name}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hairline bg-surface text-zinc-700 hover:bg-subtle dark:text-zinc-300"
        >
          <Send className="h-4 w-4 stroke-[1.9]" />
        </button>

        <div className="hidden flex-1 sm:block" />

        <button
          type="button"
          disabled={isPending}
          onClick={() => onOpenSettle(loan, 'ต่อดอก')}
          className="flex h-11 flex-1 items-center justify-center rounded-xl bg-subtle px-3 text-[13px] font-semibold whitespace-nowrap text-zinc-900 hover:bg-zinc-200/80 disabled:opacity-45 sm:flex-none sm:px-4 dark:text-zinc-100 dark:hover:bg-zinc-700/80"
        >
          {isPending ? 'รอซิงค์…' : 'ต่อดอก'}
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={() => onOpenSettle(loan, 'ชำระแล้ว')}
          className="flex h-11 flex-1 items-center justify-center rounded-xl bg-zinc-950 px-3.5 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-zinc-800 disabled:opacity-45 sm:flex-none sm:px-5 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          {isPending ? 'รอซิงค์…' : 'ปิดยอด'}
        </button>
      </div>
    </div>
  );
});

/** แถวรายการล่วงหน้าแบบกระชับ */
export const UpcomingCompactCard = memo(function UpcomingCompactCard({
  loan,
  onSelect,
  onOpenReminder,
}: {
  loan: LoanRecord;
  onSelect: (loan: LoanRecord) => void;
  onOpenReminder: (loan: LoanRecord) => void;
}) {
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
      className="ledger-row flex min-h-[60px] items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-zinc-50/70 dark:hover:bg-white/[0.025]"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-bold text-zinc-950 dark:text-zinc-100">
            {loan.name}
          </span>
          <span className="num text-xs text-zinc-400 dark:text-zinc-500">
            {loan.id.startsWith('TMP_') ? 'กำลังซิงค์…' : loan.id}
          </span>
        </div>
        <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          ครบ {formatThaiShortDate(loan.dueDate, true)} · ต่อดอก{' '}
          <span className="num font-medium text-zinc-700 dark:text-zinc-300">
            {formatBaht(loan.expectedInterest)}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <div className="text-right">
          <div className="num text-base font-bold text-zinc-950 dark:text-zinc-50">
            {formatBaht(loan.totalExpected)}
          </div>
          <div className="num text-xs text-zinc-500 dark:text-zinc-400">
            ต้น {formatBaht(loan.principal)}
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenReminder(loan);
          }}
          aria-label={`ข้อความทวง ${loan.name}`}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-surface text-zinc-600 hover:bg-subtle hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
        >
          <Send className="h-4 w-4 stroke-[1.8]" />
        </button>
      </div>
    </div>
  );
});
