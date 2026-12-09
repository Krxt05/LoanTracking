// ─────────────────────────────────────────────────────────────
// pages/TodayPage.tsx — หน้าหลัก "วันนี้" สไตล์ Mercury / Linear
// แยก State นาฬิกานับถอยหลัง 16:00 น. ออกเป็นคอมโพเนนต์อิสระ ไม่ให้ Re-render การ์ดทั้งหน้า
// ─────────────────────────────────────────────────────────────
import { memo, useEffect, useMemo, useState } from 'react';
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
import { DEADLINE_HOUR, estimateLoanPenalty, getDeadlineCountdown } from '../lib/loanCalc';
import { CollectionCard, UpcomingCompactCard } from '../components/loans/CollectionCard';

function getDayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * คืนหมายเลขช่วงเวลาค่าปรับรายชั่วโมงหลัง 16:00 น.
 * ก่อน 16:01 = 0, หลัง 16:00 จะเปลี่ยนค่าเพียงชั่วโมงละ 1 ครั้ง (เมื่อค่าปรับขยับ +20฿ เท่านั้น)
 */
function getHourlyPenaltySlot(d: Date): number {
  const mins = d.getHours() * 60 + d.getMinutes();
  const deadlineMins = DEADLINE_HOUR * 60;
  return mins > deadlineMins ? Math.ceil((mins - deadlineMins) / 60) : 0;
}

/**
 * แถบนาฬิกานับถอยหลังเส้นตาย 16:00 น. (แยก State ตัวเอง อัปเดตตรงต้นนาที ไม่กระทบการ์ดลูกหนี้)
 */
const DeadlineBanner = memo(function DeadlineBanner({
  hasOverdue,
  urgentCount,
  urgentCloseTotal,
  urgentRenewTotal,
}: {
  hasOverdue: boolean;
  urgentCount: number;
  urgentCloseTotal: number;
  urgentRenewTotal: number;
}) {
  const [clockNow, setClockNow] = useState(() => new Date());

  useEffect(() => {
    let timeoutId: number;
    const scheduleNextMinute = () => {
      const msToNextMinute = 60_000 - (Date.now() % 60_000) + 50;
      timeoutId = window.setTimeout(() => {
        setClockNow(new Date());
        scheduleNextMinute();
      }, msToNextMinute);
    };
    scheduleNextMinute();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setClockNow(new Date());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const deadline = getDeadlineCountdown(clockNow);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs">
      <div className="flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-200">
        <span
          className={cn(
            'h-2 w-2 shrink-0 rounded-full',
            hasOverdue || deadline.isPastDeadline
              ? 'bg-red-500'
              : urgentCount > 0
                ? 'bg-amber-500'
                : 'bg-emerald-500'
          )}
        />
        <span>{deadline.text}</span>
      </div>
      {urgentCount > 0 && (
        <div className="num whitespace-normal text-zinc-500 dark:text-zinc-400">
          ต้องตาม {urgentCount} ราย · ปิดรวม{' '}
          <span className="font-bold text-zinc-950 dark:text-zinc-50">
            {formatBaht(urgentCloseTotal)}
          </span>{' '}
          · ต่อดอก{' '}
          <span className="font-semibold text-zinc-700 dark:text-zinc-300">
            {formatBaht(urgentRenewTotal)}
          </span>
        </div>
      )}
    </div>
  );
});

interface TodayPageProps {
  loans: LoanRecord[];
  summary: DashboardSummary;
  thisWeekProfit: number;
  pendingLoanIds?: Set<string>;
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
  pendingLoanIds,
  onQuickCopy,
  onOpenReminder,
  onOpenSettle,
  onSelectLoan,
  onOpenReconcile,
  onOpenNewLoan,
  onNavigateTab,
}: TodayPageProps) {
  const [timeSlot, setTimeSlot] = useState(() => {
    const d = new Date();
    return { dayKey: getDayKey(d), penaltySlot: getHourlyPenaltySlot(d) };
  });
  const [showUpcomingMobile, setShowUpcomingMobile] = useState(false);

  useEffect(() => {
    const checkSlot = () => {
      const d = new Date();
      const nextDay = getDayKey(d);
      const nextSlot = getHourlyPenaltySlot(d);
      setTimeSlot((prev) =>
        prev.dayKey === nextDay && prev.penaltySlot === nextSlot
          ? prev
          : { dayKey: nextDay, penaltySlot: nextSlot }
      );
    };

    const timer = window.setInterval(checkSlot, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkSlot();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // สร้าง Date ตัวแทนสำหรับคำนวณค่าปรับเฉพาะเมื่อวันหรือชั่วโมงค่าปรับเปลี่ยนจริงเท่านั้น
  const penaltyRefDate = useMemo(
    () => new Date(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timeSlot.dayKey, timeSlot.penaltySlot]
  );

  const queues = useMemo(
    () => groupLoansForToday(loans, penaltyRefDate),
    [loans, penaltyRefDate]
  );

  const { urgentLoans, urgentCloseTotal, urgentRenewTotal } = useMemo(() => {
    const urgent = [...queues.overdue, ...queues.dueToday];
    let closeSum = 0;
    let renewSum = 0;
    for (const l of urgent) {
      const pen = estimateLoanPenalty(l, penaltyRefDate).suggestedAmount;
      closeSum += l.principal + l.expectedInterest + pen;
      renewSum += l.expectedInterest + pen;
    }
    return {
      urgentLoans: urgent,
      urgentCloseTotal: closeSum,
      urgentRenewTotal: renewSum,
    };
  }, [queues, penaltyRefDate]);

  const dueTomorrowTotal = useMemo(
    () => queues.dueTomorrow.reduce((s, l) => s + l.totalExpected, 0),
    [queues.dueTomorrow]
  );

  const upcomingPrincipalTotal = useMemo(
    () => queues.upcoming.reduce((s, l) => s + l.principal, 0),
    [queues.upcoming]
  );

  const nplPct =
    summary.totalBorrowed > 0 ? (summary.scamPrincipal / summary.totalBorrowed) * 100 : 0;

  return (
    <div className="space-y-7">
      {/* ── 1. Executive Financial Header (ไม่มีกล่องสีซ้อนกล่อง ใช้พื้นหลังเปิดและเส้นคั่นบาง 1px) ── */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              เงินสดในบัญชีตอนนี้
            </div>
            <div
              className={cn(
                'num mt-1 text-4xl font-bold tracking-tight sm:text-5xl',
                summary.available < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-950 dark:text-zinc-50'
              )}
            >
              {formatBaht(summary.available)}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <button
                type="button"
                onClick={onOpenReconcile}
                className="inline-flex min-h-[32px] items-center gap-1 font-semibold text-zinc-700 underline decoration-zinc-300 underline-offset-4 hover:text-zinc-950 dark:text-zinc-300 dark:decoration-zinc-700 dark:hover:text-white"
              >
                <span>เทียบยอดกับแอปธนาคาร</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
              <span className="text-zinc-300 dark:text-zinc-700">·</span>
              <span className="num whitespace-normal text-zinc-500 dark:text-zinc-400">
                พอร์ตปัจจุบัน {formatBaht(summary.totalLimit)}
              </span>
            </div>
          </div>

          {/* ปุ่มปล่อยกู้ด่วนบนมือถือ (สูง 44px กดนิ้วเดียวถนัด) */}
          <button
            type="button"
            onClick={onOpenNewLoan}
            className="flex h-11 items-center gap-1.5 rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white hover:bg-zinc-800 md:hidden dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Plus className="h-4 w-4 stroke-[2.2]" />
            <span>ปล่อยกู้</span>
          </button>
        </div>

        {/* ตารางตัวเลขหลัก 4 ช่องแบบ Hairline Matrix (2x2 บน iPhone ไม่เบียดตัวเลข / 4x1 บนจอใหญ่) */}
        <div className="mt-5 grid grid-cols-2 gap-px border-y border-hairline bg-hairline sm:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigateTab('loans', 'active')}
            className="group bg-canvas py-3.5 pr-3 text-left transition-colors hover:bg-subtle/60 sm:px-5 sm:py-4 sm:first:pl-0"
          >
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>ปล่อยข้างนอก</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-40 transition-opacity group-hover:opacity-100" />
            </div>
            <div className="num mt-1 text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl dark:text-zinc-50">
              {formatBaht(summary.unpaidPrincipal)}
            </div>
            <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {summary.activeCount} ราย · ดอก +{formatBaht(summary.unpaidInterest)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('stats')}
            className="group bg-canvas py-3.5 pl-3.5 text-left transition-colors hover:bg-subtle/60 sm:px-5 sm:py-4"
          >
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>กำไรจริงสุทธิ</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-40 transition-opacity group-hover:opacity-100" />
            </div>
            <div
              className={cn(
                'num mt-1 text-xl font-bold tracking-tight sm:text-2xl',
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
            onClick={() => onNavigateTab('stats')}
            className="group bg-canvas py-3.5 pr-3 text-left transition-colors hover:bg-subtle/60 sm:px-5 sm:py-4"
          >
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>กำไรสัปดาห์นี้</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-40 transition-opacity group-hover:opacity-100" />
            </div>
            <div
              className={cn(
                'num mt-1 text-xl font-bold tracking-tight sm:text-2xl',
                thisWeekProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              )}
            >
              {formatBaht(thisWeekProfit, { signed: true })}
            </div>
            <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              รอบจันทร์–อาทิตย์นี้
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('loans', 'defaulted')}
            className="group bg-canvas py-3.5 pl-3.5 text-left transition-colors hover:bg-subtle/60 sm:py-4 sm:pr-0 sm:pl-5"
          >
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>หนี้เสีย</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-40 transition-opacity group-hover:opacity-100" />
            </div>
            <div
              className={cn(
                'num mt-1 text-xl font-bold tracking-tight sm:text-2xl',
                summary.scamPrincipal > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-400 dark:text-zinc-500'
              )}
            >
              {formatBaht(summary.scamPrincipal)}
            </div>
            <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {summary.scamCount} ราย · NPL {nplPct.toFixed(1)}%
            </div>
          </button>
        </div>
      </section>

      {/* ── 2. พื้นที่ปฏิบัติการ: มือถือเรียงเดี่ยว / Desktop แบ่ง 2 คอลัมน์ (8 : 4) ── */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* คอลัมน์ซ้าย (งานทวงด่วนวันนี้ & ค้างชำระ) */}
        <div className="space-y-6 lg:col-span-8">
          <DeadlineBanner
            hasOverdue={queues.overdue.length > 0}
            urgentCount={urgentLoans.length}
            urgentCloseTotal={urgentCloseTotal}
            urgentRenewTotal={urgentRenewTotal}
          />

          {urgentLoans.length === 0 && (
            <div className="rounded-2xl border border-hairline bg-surface px-6 py-10 text-center">
              <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                ไม่มีรายการครบกำหนดหรือค้างชำระในวันนี้
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                สัญญากำลังเดินอยู่ {summary.activeCount} รายการ · เงินสดพร้อมปล่อย{' '}
                <span className="num font-semibold text-zinc-800 dark:text-zinc-200">
                  {formatBaht(summary.available)}
                </span>
              </p>
              <button
                type="button"
                onClick={onOpenNewLoan}
                className="mt-4 inline-flex h-11 items-center gap-1.5 rounded-xl bg-zinc-950 px-5 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                <Plus className="h-4 w-4 stroke-[2.2]" />
                <span>ปล่อยกู้รายการใหม่</span>
              </button>
            </div>
          )}

          {/* กลุ่ม 1: เลยกำหนดชำระ */}
          {queues.overdue.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  เลยกำหนดชำระ{' '}
                  <span className="num ml-1 rounded-md bg-red-500/12 px-1.5 py-0.5 text-xs font-bold text-red-600 dark:bg-red-500/18 dark:text-red-300">
                    {queues.overdue.length}
                  </span>
                </h2>
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  ค่าปรับวันละ 200฿
                </span>
              </div>

              <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
                {queues.overdue.map((loan) => (
                  <CollectionCard
                    key={loan.id}
                    loan={loan}
                    now={penaltyRefDate}
                    isPending={Boolean(pendingLoanIds?.has(loan.id))}
                    onQuickCopy={onQuickCopy}
                    onOpenReminder={onOpenReminder}
                    onOpenSettle={onOpenSettle}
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
                <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  ครบกำหนดวันนี้{' '}
                  <span className="num ml-1 rounded-md bg-amber-500/12 px-1.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-500/18 dark:text-amber-300">
                    {queues.dueToday.length}
                  </span>
                </h2>
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  ส่งก่อน 16:00 · ช้าปรับ 20฿/ชม.
                </span>
              </div>

              <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
                {queues.dueToday.map((loan) => (
                  <CollectionCard
                    key={loan.id}
                    loan={loan}
                    now={penaltyRefDate}
                    isPending={Boolean(pendingLoanIds?.has(loan.id))}
                    onQuickCopy={onQuickCopy}
                    onOpenReminder={onOpenReminder}
                    onOpenSettle={onOpenSettle}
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
                <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  ครบพรุ่งนี้{' '}
                  <span className="num ml-1 text-xs font-semibold text-zinc-500">
                    {queues.dueTomorrow.length}
                  </span>
                </h2>
                <span className="num text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  {formatBaht(dueTomorrowTotal)}
                </span>
              </div>
              <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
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
                className="flex min-h-[40px] w-full items-center justify-between text-left lg:pointer-events-none"
              >
                <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  คิวถัดไป{' '}
                  <span className="num ml-1 text-xs font-semibold text-zinc-500">
                    {queues.upcoming.length}
                  </span>
                </h2>
                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  <span className="num">ต้น {formatBaht(upcomingPrincipalTotal)}</span>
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
                  'divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface',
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
