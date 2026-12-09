// ─────────────────────────────────────────────────────────────
// components/loans/CollectionCard.tsx — การ์ดงานทวงด่วนสำหรับหน้า "วันนี้"
// กดนิ้วเดียวได้ทันที: คัดลอกข้อความทวง / เปิดแชร์ Messenger / ต่อดอก / ปิดยอด
// ─────────────────────────────────────────────────────────────
import { Check, Copy, MessageCircle, RefreshCw, Send } from 'lucide-react';
import type { LoanRecord } from '../../types/loan';
import { cn, formatBaht, formatThaiShortDate } from '../../lib/format';
import { estimateLoanPenalty } from '../../lib/loanCalc';
import { Badge } from '../ui/StatusBadge';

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
  const isUrgentRed = loan.isOverdue || penEst.type === 'daily';
  const isLateHour = penEst.type === 'hourly';

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border bg-white p-4 shadow-2xs transition-shadow dark:bg-[#131a26]',
        isUrgentRed
          ? 'border-rose-300 ring-1 ring-rose-500/15 dark:border-rose-500/40'
          : isLateHour
            ? 'border-amber-300 ring-1 ring-amber-500/15 dark:border-amber-500/40'
            : 'border-slate-200/90 dark:border-slate-800'
      )}
    >
      {/* Top Row: Borrower Info + Status */}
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
        className="flex items-start justify-between gap-2"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold',
              isUrgentRed
                ? 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                : 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
            )}
          >
            {loan.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                {loan.name}
              </h3>
              <span className="num text-xs font-semibold text-slate-400 dark:text-slate-500">
                {loan.id}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>
                ต้น {formatBaht(loan.principal)} · {loan.daysBorrowed} วัน ({loan.interestRate}%)
              </span>
              {loan.historicalRenewalCount > 0 && (
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                  · ต่อมา {loan.historicalRenewalCount} รอบ
                  {isBreakEven ? ' (คุ้มต้นแล้ว)' : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 text-right">
          {isUrgentRed ? (
            <Badge tone="rose">เลย {penEst.daysLate || loan.daysLate} วัน</Badge>
          ) : isLateHour ? (
            <Badge tone="amber">เลย 16:00 ({penEst.hoursLate} ชม.)</Badge>
          ) : (
            <Badge tone="amber">ครบ {formatThaiShortDate(loan.dueDate)}</Badge>
          )}
        </div>
      </div>

      {/* Penalty Alert Strip (แสดงอัตโนมัติเมื่อหลัง 16:00 หรือข้ามวัน) */}
      {suggestedPen > 0 && (
        <div
          className={cn(
            'mt-3 flex items-center justify-between rounded-xl px-3 py-1.5 text-xs font-semibold',
            isUrgentRed
              ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/12 dark:text-rose-300'
              : 'bg-amber-50 text-amber-800 dark:bg-amber-500/12 dark:text-amber-300'
          )}
        >
          <span>{penEst.label}</span>
          <span className="num font-bold">+{formatBaht(suggestedPen)}</span>
        </div>
      )}

      {/* 2 Clear Numbers: ปิดยอด vs ต่อดอก */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            ยอดปิดบัญชี {suggestedPen > 0 ? '(รวมปรับ)' : ''}
          </div>
          <div className="num mt-0.5 text-lg font-extrabold text-slate-900 dark:text-white">
            {formatBaht(closeAmount)}
          </div>
        </div>

        <div className="rounded-xl bg-indigo-50/70 px-3 py-2 dark:bg-indigo-500/10">
          <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
            ยอดต่อดอก {suggestedPen > 0 ? '(รวมปรับ)' : ''}
          </div>
          <div className="num mt-0.5 text-lg font-extrabold text-indigo-700 dark:text-indigo-300">
            {formatBaht(renewAmount)}
          </div>
        </div>
      </div>

      {/* One-Thumb Action Buttons */}
      <div className="mt-3 grid grid-cols-12 gap-2">
        <button
          type="button"
          onClick={() => onQuickCopy(loan, suggestedPen > 0)}
          className="col-span-4 flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <Copy className="h-3.5 w-3.5 shrink-0" />
          <span>คัดลอกทวง</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenReminder(loan)}
          aria-label={`แชร์ข้อความทวง ${loan.name} ไป Messenger`}
          className="col-span-2 flex min-h-11 items-center justify-center rounded-xl bg-[#0866FF]/12 text-[#0866FF] hover:bg-[#0866FF]/20 dark:bg-[#0866FF]/20 dark:text-blue-300"
        >
          <Send className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onQuickRenew(loan)}
          className="col-span-3 flex min-h-11 items-center justify-center gap-1 rounded-xl bg-indigo-600/12 px-2 text-xs font-bold text-indigo-700 hover:bg-indigo-600/20 dark:bg-indigo-500/20 dark:text-indigo-200"
        >
          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
          <span>ต่อดอก</span>
        </button>

        <button
          type="button"
          onClick={() => onQuickPay(loan)}
          className="col-span-3 flex min-h-11 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
        >
          <Check className="h-4 w-4 shrink-0 stroke-[2.5]" />
          <span>ปิดยอด</span>
        </button>
      </div>
    </div>
  );
}

/** การ์ดขนาดกะทัดรัดสำหรับรายการครบกำหนดพรุ่งนี้ / ล่วงหน้า */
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
      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-3 dark:border-slate-800 dark:bg-[#131a26]"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {loan.name}
          </span>
          <span className="num text-[11px] text-slate-400">{loan.id}</span>
        </div>
        <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          ครบ {formatThaiShortDate(loan.dueDate, true)} · ต่อดอก {formatBaht(loan.expectedInterest)}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2.5">
        <div className="text-right">
          <div className="num text-sm font-extrabold text-slate-900 dark:text-white">
            {formatBaht(loan.totalExpected)}
          </div>
          <div className="text-[11px] text-slate-400">ต้น {formatBaht(loan.principal)}</div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenReminder(loan);
          }}
          aria-label={`ข้อความทวง ${loan.name}`}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
        >
          <MessageCircle className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
