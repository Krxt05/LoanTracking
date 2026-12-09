// ─────────────────────────────────────────────────────────────
// pages/TodayPage.tsx — หน้าหลัก "วันนี้": ภาพรวมเงิน 4 ตัวหลัก + คิวงานทวงด่วนนิ้วเดียว
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck2,
  ChevronDown,
  Clock,
  Landmark,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {
  AppTab,
  DashboardSummary,
  LoanFilterTab,
  LoanRecord,
  LoanStatusAction,
} from '../types/loan';
import { groupLoansForToday } from '../lib/analytics';
import { cn, formatBaht } from '../lib/format';
import { estimateLoanPenalty, getDeadlineCountdown } from '../lib/loanCalc';
import { CollectionCard, UpcomingCompactCard } from '../components/loans/CollectionCard';

interface TodayPageProps {
  loans: LoanRecord[];
  summary: DashboardSummary;
  thisWeekProfit: number;
  onQuickCopy: (loan: LoanRecord, withPenalty: boolean) => void;
  onOpenReminder: (loan: LoanRecord) => void;
  onOpenSettle: (loan: LoanRecord, action: LoanStatusAction) => void;
  onSelectLoan: (loan: LoanRecord) => void;
  onOpenReconcile: () => void;
  onOpenNewLoan: () => void;
  onNavigateTab: (tab: AppTab, filter?: LoanFilterTab) => void;
}

export function TodayPage({
  loans,
  summary,
  thisWeekProfit,
  onQuickCopy,
  onOpenReminder,
  onOpenSettle,
  onSelectLoan,
  onOpenReconcile,
  onOpenNewLoan,
  onNavigateTab,
}: TodayPageProps) {
  const [now, setNow] = useState(() => new Date());
  const [showUpcoming, setShowUpcoming] = useState(false);

  // อัปเดตเวลาทุก 30 วินาที เพื่อคำนวณเส้นตาย 16:00 และค่าปรับรายชั่วโมงแบบสด
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const queues = useMemo(() => groupLoansForToday(loans, now), [loans, now]);
  const deadline = getDeadlineCountdown(now);

  const urgentLoans = [...queues.overdue, ...queues.dueToday];
  const urgentCloseTotal = urgentLoans.reduce(
    (sum, l) =>
      sum + l.principal + l.expectedInterest + estimateLoanPenalty(l, now).suggestedAmount,
    0
  );
  const urgentRenewTotal = urgentLoans.reduce(
    (sum, l) => sum + l.expectedInterest + estimateLoanPenalty(l, now).suggestedAmount,
    0
  );

  const nplPct =
    summary.totalBorrowed > 0 ? (summary.scamPrincipal / summary.totalBorrowed) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* ── 1. การ์ดสรุปสถานะเงิน 4 ตัวเลขสำคัญที่อยากรู้ทุกวัน ── */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:p-5 dark:border-slate-800 dark:bg-[#131a26]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              เงินสดในบัญชีตอนนี้
            </div>
            <button
              type="button"
              onClick={onOpenReconcile}
              className="group mt-0.5 text-left"
            >
              <div className="num text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                {formatBaht(summary.available)}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-emerald-600 group-hover:underline dark:text-emerald-400">
                <Landmark className="h-3.5 w-3.5" />
                <span>เทียบยอดกับแอปธนาคาร</span>
              </div>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('stats')}
            className="rounded-2xl bg-emerald-500/12 px-3 py-2 text-right dark:bg-emerald-500/15"
          >
            <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              กำไรสัปดาห์นี้
            </div>
            <div className="num mt-0.5 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
              {formatBaht(thisWeekProfit, { signed: true })}
            </div>
          </button>
        </div>

        {/* 3 ตัวเลขหลัก: ปล่อยข้างนอก / กำไรจริง / หนี้เสีย */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('loans', 'active')}
            className="rounded-2xl bg-slate-50 p-3 text-left hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
              <span>ปล่อยข้างนอก</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </div>
            <div className="num mt-1 text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
              {formatBaht(summary.unpaidPrincipal)}
            </div>
            <div className="num mt-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              {summary.activeCount} ราย · ดอก +{formatBaht(summary.unpaidInterest)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('stats')}
            className="rounded-2xl bg-emerald-50/70 p-3 text-left hover:bg-emerald-50 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/15"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              <span>กำไรจริง</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </div>
            <div
              className={cn(
                'num mt-1 text-base font-extrabold sm:text-lg',
                summary.realProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-600 dark:text-rose-400'
              )}
            >
              {formatBaht(summary.realProfit, { signed: true })}
            </div>
            <div className="num mt-0.5 text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
              ดอกรับ {formatBaht(summary.paidInterest)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('loans', 'defaulted')}
            className="rounded-2xl bg-rose-50/70 p-3 text-left hover:bg-rose-50 dark:bg-rose-500/10 dark:hover:bg-rose-500/15"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-rose-800 dark:text-rose-300">
              <span>หนี้เสีย</span>
              <ArrowUpRight className="h-3 w-3 opacity-60" />
            </div>
            <div className="num mt-1 text-base font-extrabold text-rose-700 sm:text-lg dark:text-rose-300">
              {formatBaht(summary.scamPrincipal)}
            </div>
            <div className="num mt-0.5 text-[11px] text-rose-700/80 dark:text-rose-300/80">
              {summary.scamCount} ราย · {nplPct.toFixed(1)}%
            </div>
          </button>
        </div>
      </section>

      {/* ── 2. แถบสรุปเส้นตาย 16:00 น. และยอดต้องตามวันนี้ ── */}
      {urgentLoans.length > 0 ? (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs',
            queues.overdue.length > 0 || deadline.isPastDeadline
              ? 'border-rose-200 bg-rose-50/80 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-200'
              : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200'
          )}
        >
          <div className="flex items-center gap-2 font-bold">
            <Clock className="h-4 w-4 shrink-0" />
            <span>{deadline.text}</span>
          </div>
          <div className="num font-extrabold">
            ต้องตาม {urgentLoans.length} ราย · ปิดรวม {formatBaht(urgentCloseTotal)} (ต่อดอก{' '}
            {formatBaht(urgentRenewTotal)})
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-emerald-200/80 bg-emerald-50/60 p-5 text-center dark:border-emerald-500/25 dark:bg-emerald-500/10">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            วันนี้ไม่มีค้างทวง และไม่มีนัดครบกำหนด
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            เงินสดพร้อมปล่อยกู้ {formatBaht(summary.available)} · สัญญาเดินอยู่ {summary.activeCount}{' '}
            รายการ
          </p>
          <button
            type="button"
            onClick={onOpenNewLoan}
            className="mt-3.5 inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
          >
            <Plus className="h-4 w-4 stroke-[2.6]" />
            <span>ปล่อยกู้รายการใหม่</span>
          </button>
        </div>
      )}

      {/* ── 3. คิวเลยกำหนดชำระ (Overdue — สำคัญสูงสุด) ── */}
      {queues.overdue.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
              <span>เลยกำหนดชำระ ({queues.overdue.length} ราย)</span>
            </h2>
            <span className="num text-xs font-bold text-rose-600 dark:text-rose-400">
              ปรับวันละ 200฿
            </span>
          </div>

          <div className="space-y-2.5">
            {queues.overdue.map((loan) => (
              <CollectionCard
                key={loan.id}
                loan={loan}
                now={now}
                onQuickCopy={onQuickCopy}
                onOpenReminder={onOpenReminder}
                onQuickRenew={(l) => onOpenSettle(l, 'ต่อดอก')}
                onQuickPay={(l) => onOpenSettle(l, 'ชำระแล้ว')}
                onSelectDetail={onSelectLoan}
              />
            ))}
          </div>
        </section>
      )}

      {/* ── 4. คิวครบกำหนดวันนี้ (Due Today — ส่งก่อน 16:00) ── */}
      {queues.dueToday.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-amber-700 dark:text-amber-400">
              <CalendarCheck2 className="h-4 w-4" />
              <span>ครบกำหนดวันนี้ ({queues.dueToday.length} ราย)</span>
            </h2>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              หลัง 16:00 ปรับ 20฿/ชม.
            </span>
          </div>

          <div className="space-y-2.5">
            {queues.dueToday.map((loan) => (
              <CollectionCard
                key={loan.id}
                loan={loan}
                now={now}
                onQuickCopy={onQuickCopy}
                onOpenReminder={onOpenReminder}
                onQuickRenew={(l) => onOpenSettle(l, 'ต่อดอก')}
                onQuickPay={(l) => onOpenSettle(l, 'ชำระแล้ว')}
                onSelectDetail={onSelectLoan}
              />
            ))}
          </div>
        </section>
      )}

      {/* ── 5. คิวครบกำหนดพรุ่งนี้ (เตรียมทวงล่วงหน้าตอนเย็น) ── */}
      {queues.dueTomorrow.length > 0 && (
        <section className="space-y-2 pt-1">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-extrabold tracking-wide text-slate-600 uppercase dark:text-slate-300">
              ครบกำหนดพรุ่งนี้ ({queues.dueTomorrow.length} ราย)
            </h2>
            <span className="num text-xs font-bold text-slate-500 dark:text-slate-400">
              รวม{' '}
              {formatBaht(
                queues.dueTomorrow.reduce((sum, l) => sum + l.totalExpected, 0)
              )}
            </span>
          </div>
          <div className="space-y-2">
            {queues.dueTomorrow.map((loan) => (
              <UpcomingCompactCard
                key={loan.id}
                loan={loan}
                onSelect={onSelectLoan}
                onOpenReminder={onOpenReminder}
              />
            ))}
          </div>
        </section>
      )}

      {/* ── 6. รายการที่จะถึงกำหนดถัดไป ── */}
      {queues.upcoming.length > 0 && (
        <section className="pt-1">
          <button
            type="button"
            onClick={() => setShowUpcoming((v) => !v)}
            className="flex w-full items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs font-bold text-slate-600 dark:border-slate-800 dark:bg-[#131a26] dark:text-slate-300"
          >
            <span>
              คิวถัดไปที่ยังไม่ถึงกำหนด ({queues.upcoming.length} ราย · ต้นรวม{' '}
              {formatBaht(queues.upcoming.reduce((s, l) => s + l.principal, 0))})
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform',
                (showUpcoming || urgentLoans.length === 0) && 'rotate-180'
              )}
            />
          </button>

          {(showUpcoming || urgentLoans.length === 0) && (
            <div className="mt-2 space-y-2">
              {queues.upcoming.slice(0, showUpcoming ? 20 : 5).map((loan) => (
                <UpcomingCompactCard
                  key={loan.id}
                  loan={loan}
                  onSelect={onSelectLoan}
                  onOpenReminder={onOpenReminder}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
