// ─────────────────────────────────────────────────────────────
// pages/TodayPage.tsx — หน้าหลัก "วันนี้" สไตล์ Mercury / Linear
// ใช้ Typography + Hairline Dividers แทนกล่องสีซ้อนกล่อง รองรับทั้ง iPhone และจอ宽 Desktop
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronDown, Plus } from 'lucide-react';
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
  const [showUpcomingMobile, setShowUpcomingMobile] = useState(false);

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
    <div className="space-y-8">
      {/* ── 1. Executive Financial Header (ไม่มีกล่องซ้อนกล่อง ใช้พื้นหลังเปิดและเส้นคั่นบาง) ── */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              เงินสดในบัญชีตอนนี้
            </div>
            <div className="num mt-1 text-4xl font-semibold tracking-tight text-zinc-950 sm:text-5xl dark:text-zinc-50">
              {formatBaht(summary.available)}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <button
                type="button"
                onClick={onOpenReconcile}
                className="inline-flex items-center gap-1 font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-4 hover:text-zinc-950 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-white"
              >
                <span>เทียบยอดกับแอปธนาคาร</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <button
                type="button"
                onClick={() => onNavigateTab('stats')}
                className="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                สัปดาห์นี้{' '}
                <span
                  className={cn(
                    'num font-semibold',
                    thisWeekProfit >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  )}
                >
                  {formatBaht(thisWeekProfit, { signed: true })}
                </span>
              </button>
            </div>
          </div>

          {/* ปุ่มปล่อยกู้ด่วนบนมือถือ (อยู่ในระยะสายตาชัดเจนแต่ไม่รก) */}
          <button
            type="button"
            onClick={onOpenNewLoan}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-zinc-950 px-4 text-sm font-semibold text-white hover:bg-zinc-800 md:hidden dark:bg-zinc-100 dark:text-zinc-950"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            <span>ปล่อยกู้</span>
          </button>
        </div>

        {/* แถบตัวเลขหลัก 3 ช่อง คั่นด้วยเส้นตรง 1px (ไม่ต้องมีกล่องสีพาสเทล) */}
        <div className="mt-6 grid grid-cols-3 divide-x divide-zinc-200 border-y border-zinc-200 py-4 dark:divide-zinc-800 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => onNavigateTab('loans', 'active')}
            className="group pr-3 text-left sm:pr-6"
          >
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>ปล่อยข้างนอก</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <div className="num mt-1 text-lg font-semibold text-zinc-950 sm:text-2xl dark:text-zinc-50">
              {formatBaht(summary.unpaidPrincipal)}
            </div>
            <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {summary.activeCount} ราย · ดอก +{formatBaht(summary.unpaidInterest)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('stats')}
            className="group px-3 text-left sm:px-6"
          >
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>กำไรจริงสุทธิ</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <div
              className={cn(
                'num mt-1 text-lg font-semibold sm:text-2xl',
                summary.realProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              )}
            >
              {formatBaht(summary.realProfit, { signed: true })}
            </div>
            <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              รับดอก {formatBaht(summary.paidInterest)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('loans', 'defaulted')}
            className="group pl-3 text-left sm:pl-6"
          >
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>หนี้เสีย</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <div
              className={cn(
                'num mt-1 text-lg font-semibold sm:text-2xl',
                summary.scamPrincipal > 0
                  ? 'text-zinc-950 dark:text-zinc-50'
                  : 'text-zinc-400 dark:text-zinc-500'
              )}
            >
              {formatBaht(summary.scamPrincipal)}
            </div>
            <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {summary.scamCount} ราย · {nplPct.toFixed(1)}%
            </div>
          </button>
        </div>
      </section>

      {/* ── 2. พื้นที่ปฏิบัติการ: มือถือเรียงเดี่ยว / Desktop แบ่ง 2 คอลัมน์ (8 : 4) ── */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* คอลัมน์ซ้าย (งานทวงด่วนวันนี้ & ค้างชำระ) */}
        <div className="space-y-6 lg:col-span-8">
          {/* แถบสถานะเส้นตาย 16:00 น. แบบมินิมอล */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
              <span
                className={cn(
                  'h-2 w-2 rounded-full',
                  queues.overdue.length > 0 || deadline.isPastDeadline
                    ? 'bg-red-500'
                    : urgentLoans.length > 0
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                )}
              />
              <span>{deadline.text}</span>
            </div>
            {urgentLoans.length > 0 && (
              <div className="num text-zinc-500 dark:text-zinc-400">
                ต้องตาม {urgentLoans.length} ราย · ปิดรวม{' '}
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatBaht(urgentCloseTotal)}
                </span>{' '}
                (ต่อดอก {formatBaht(urgentRenewTotal)})
              </div>
            )}
          </div>

          {urgentLoans.length === 0 && (
            <div className="rounded-xl border border-zinc-200 bg-white px-6 py-10 text-center dark:border-zinc-800 dark:bg-[#141414]">
              <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                ไม่มีรายการครบกำหนดหรือค้างชำระในวันนี้
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                สัญญากำลังเดินอยู่ {summary.activeCount} รายการ · เงินสดพร้อมปล่อย{' '}
                <span className="num">{formatBaht(summary.available)}</span>
              </p>
              <button
                type="button"
                onClick={onOpenNewLoan}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-950 px-4 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2]" />
                <span>ปล่อยกู้รายการใหม่</span>
              </button>
            </div>
          )}

          {/* กลุ่ม 1: เลยกำหนดชำระ */}
          {queues.overdue.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  เลยกำหนดชำระ{' '}
                  <span className="num ml-1 text-xs font-medium text-red-600 dark:text-red-400">
                    {queues.overdue.length}
                  </span>
                </h2>
                <span className="text-xs text-zinc-400">ค่าปรับวันละ 200฿</span>
              </div>

              <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#141414]">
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

          {/* กลุ่ม 2: ครบกำหนดวันนี้ */}
          {queues.dueToday.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  ครบกำหนดวันนี้{' '}
                  <span className="num ml-1 text-xs font-medium text-zinc-500">
                    {queues.dueToday.length}
                  </span>
                </h2>
                <span className="text-xs text-zinc-400">ส่งก่อน 16:00 · ช้าปรับ 20฿/ชม.</span>
              </div>

              <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#141414]">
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
        </div>

        {/* คอลัมน์ขวา (คิวพรุ่งนี้ & คิวล่วงหน้า) */}
        <aside className="space-y-6 lg:col-span-4">
          {queues.dueTomorrow.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  ครบพรุ่งนี้{' '}
                  <span className="num ml-1 text-xs font-normal text-zinc-500">
                    {queues.dueTomorrow.length}
                  </span>
                </h2>
                <span className="num text-xs text-zinc-500">
                  {formatBaht(queues.dueTomorrow.reduce((s, l) => s + l.totalExpected, 0))}
                </span>
              </div>
              <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#141414]">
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

          {queues.upcoming.length > 0 && (
            <section className="space-y-2.5">
              <button
                type="button"
                onClick={() => setShowUpcomingMobile((v) => !v)}
                className="flex w-full items-center justify-between text-left lg:pointer-events-none"
              >
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  คิวถัดไป{' '}
                  <span className="num ml-1 text-xs font-normal text-zinc-500">
                    {queues.upcoming.length}
                  </span>
                </h2>
                <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <span className="num">
                    ต้น {formatBaht(queues.upcoming.reduce((s, l) => s + l.principal, 0))}
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 transition-transform lg:hidden',
                      (showUpcomingMobile || urgentLoans.length === 0) && 'rotate-180'
                    )}
                  />
                </div>
              </button>

              <div
                className={cn(
                  'divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#141414]',
                  !showUpcomingMobile && urgentLoans.length > 0 ? 'hidden lg:block' : 'block'
                )}
              >
                {queues.upcoming.slice(0, 8).map((loan) => (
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
        </aside>
      </div>
    </div>
  );
}
