// ─────────────────────────────────────────────────────────────
// components/loans/CollectionCard.tsx — แถวงานทวงแบบ Ledger Triage (สไตล์ Linear / Stripe)
// ตัดกล่องสีซ้อนกล่องและ Avatar ตัวอักษรออกทั้งหมด เน้นตัวเลขคมชัดและปุ่มนิ้วเดียว
// ─────────────────────────────────────────────────────────────
import { Copy, Send } from 'lucide-react';
import type { LoanRecord } from '../../types/loan';
import { cn, formatBaht, formatThaiShortDate } from '../../lib/format';
import { estimateLoanPenalty } from '../../lib/loanCalc';

interface CollectionCardProps {
  loan: LoanRecord;
  now?: Date;
  onQuickCopy: (loan: LoanRecord, withPenalty: boolean) => void;
  onOpenReminder: (loan: LoanRecord) => void;
  onQuickRenew: (loan: LoanRecord) => void;
  onQuickPay: (loan: LoanRecord) => void;
  onSelectDetail: (loan: LoanRecord) => void;
}

export function CollectionCard({
  loan,
  now = new Date(),
  onQuickCopy,
  onOpenReminder,
  onQuickRenew,
  onQuickPay,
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
    <div className="px-4 py-4 transition-colors hover:bg-zinc-50/60 sm:px-5 dark:hover:bg-white/[0.02]">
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
        className="flex items-start justify-between gap-4"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'h-2 w-2 shrink-0 rounded-full',
                isOverdue ? 'bg-red-500' : 'bg-amber-500'
              )}
            />
            <h3 className="truncate text-base font-semibold text-zinc-950 dark:text-zinc-50">
              {loan.name}
            </h3>
            <span className="num text-xs text-zinc-400 dark:text-zinc-500">{loan.id}</span>
            {isOverdue ? (
              <span className="text-xs font-medium text-red-600 dark:text-red-400">
                เลย {penEst.daysLate || loan.daysLate} วัน
              </span>
            ) : isLateHour ? (
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                เลย 16:00 ({penEst.hoursLate} ชม.)
              </span>
            ) : null}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-4 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="num">ต้น {formatBaht(loan.principal)}</span>
            <span>·</span>
            <span>
              {loan.daysBorrowed} วัน ({loan.interestRate}%)
            </span>
            {loan.historicalRenewalCount > 0 && (
              <>
                <span>·</span>
                <span>
                  ต่อมา {loan.historicalRenewalCount} รอบ
                  {isBreakEven ? ' (คุ้มต้น)' : ''}
                </span>
              </>
            )}
            {suggestedPen > 0 && (
              <>
                <span>·</span>
                <span
                  className={cn(
                    'num font-medium',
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

        {/* ตัวเลขขวา: ยอดปิด (เด่น) + ยอดต่อดอก (รอง) */}
        <div className="shrink-0 text-right">
          <div className="num text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            {formatBaht(closeAmount)}
          </div>
          <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            ต่อดอก {formatBaht(renewAmount)}
          </div>
        </div>
      </div>

      {/* บรรทัดล่าง: ปุ่มสั่งการนิ้วเดียว คุมโทน Monochrome (Outline → Soft → Solid Ink) */}
      <div className="mt-3.5 flex items-center gap-2 pl-4">
        <button
          type="button"
          onClick={() => onQuickCopy(loan, suggestedPen > 0)}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 sm:flex-none dark:border-zinc-800 dark:bg-[#1a1a1a] dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
          <span>คัดลอกทวง</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenReminder(loan)}
          aria-label={`เปิดข้อความและแชร์ให้ ${loan.name}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#1a1a1a] dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Send className="h-3.5 w-3.5 stroke-[1.75]" />
        </button>

        <div className="hidden flex-1 sm:block" />

        <button
          type="button"
          onClick={() => onQuickRenew(loan)}
          className="flex h-9 flex-1 items-center justify-center rounded-lg bg-zinc-100 px-3.5 text-xs font-medium text-zinc-900 hover:bg-zinc-200/80 sm:flex-none dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
        >
          ต่อดอก
        </button>

        <button
          type="button"
          onClick={() => onQuickPay(loan)}
          className="flex h-9 flex-1 items-center justify-center rounded-lg bg-zinc-950 px-4 text-xs font-semibold text-white hover:bg-zinc-800 sm:flex-none dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          ปิดยอด
        </button>
      </div>
    </div>
  );
}

/** แถวรายการล่วงหน้าแบบกระชับ */
export function UpcomingCompactCard({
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
      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-zinc-50/70 dark:hover:bg-white/[0.02]"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-zinc-950 dark:text-zinc-100">
            {loan.name}
          </span>
          <span className="num text-xs text-zinc-400">{loan.id}</span>
        </div>
        <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          ครบ {formatThaiShortDate(loan.dueDate, true)} · ต่อดอก{' '}
          <span className="num">{formatBaht(loan.expectedInterest)}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div className="text-right">
          <div className="num text-sm font-semibold text-zinc-950 dark:text-zinc-100">
            {formatBaht(loan.totalExpected)}
          </div>
          <div className="num text-xs text-zinc-400">ต้น {formatBaht(loan.principal)}</div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenReminder(loan);
          }}
          aria-label={`ข้อความทวง ${loan.name}`}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          <Send className="h-3.5 w-3.5 stroke-[1.75]" />
        </button>
      </div>
    </div>
  );
}
