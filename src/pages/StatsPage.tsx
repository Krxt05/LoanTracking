// ─────────────────────────────────────────────────────────────
// pages/StatsPage.tsx — งบวิเคราะห์ผลตอบแทน ความเสี่ยง และกราฟพอร์ต (สไตล์ Mercury / Ramp)
// ─────────────────────────────────────────────────────────────
import { useMemo, useState } from 'react';
import type { DashboardSummary, LoanRecord } from '../types/loan';
import {
  buildDailyCashflowSeries,
  buildMonthlySummary,
  buildPortfolioSeries,
  buildWeeklySummary,
  computeReserveAnalysis,
} from '../lib/analytics';
import { cn, formatBaht } from '../lib/format';
import { CashflowChart } from '../components/charts/CashflowChart';
import { PortfolioChart } from '../components/charts/PortfolioChart';

interface StatsPageProps {
  loans: LoanRecord[];
  summary: DashboardSummary;
  capital: number;
  onSelectLoan: (loan: LoanRecord) => void;
}

export function StatsPage({ loans, summary, capital, onSelectLoan }: StatsPageProps) {
  const [periodMode, setPeriodMode] = useState<'weekly' | 'monthly'>('weekly');

  const portfolioSeries = useMemo(
    () => buildPortfolioSeries(loans, capital),
    [loans, capital]
  );
  const cashflowSeries = useMemo(() => buildDailyCashflowSeries(loans, 21), [loans]);
  const weeklyRows = useMemo(() => buildWeeklySummary(loans), [loans]);
  const monthlyRows = useMemo(() => buildMonthlySummary(loans), [loans]);
  const reserve = useMemo(() => computeReserveAnalysis(loans, summary), [loans, summary]);

  const segments = [
    { label: 'ปล่อยกู้ข้างนอก', value: summary.unpaidPrincipal, bar: 'bg-zinc-950 dark:bg-zinc-100' },
    { label: 'เงินสดในบัญชี', value: Math.max(0, summary.available), bar: 'bg-emerald-500' },
    { label: 'เบิกออกสะสม', value: summary.withdrawn, bar: 'bg-zinc-400 dark:bg-zinc-600' },
    { label: 'หนี้เสีย (โดนบิด)', value: summary.scamPrincipal, bar: 'bg-red-500' },
  ].filter((s) => s.value > 0);

  const totalSeg = Math.max(
    1,
    segments.reduce((sum, s) => sum + s.value, 0)
  );

  const periodRows = periodMode === 'weekly' ? weeklyRows : monthlyRows;

  return (
    <div className="space-y-8">
      {/* ── 1. สรุปสมการกำไรจริง (Typography + Hairline Matrix คมชัดทั้ง 2x2 บนมือถือ และ 4x1 บนจอใหญ่) ── */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              กำไรจริงสุทธิของธุรกิจ (ดอกรับจริงหักหนี้เสีย)
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <span
                className={cn(
                  'num text-4xl font-bold tracking-tight sm:text-5xl',
                  summary.realProfit >= 0
                    ? 'text-zinc-950 dark:text-zinc-50'
                    : 'text-red-600 dark:text-red-400'
                )}
              >
                {formatBaht(summary.realProfit, { signed: true })}
              </span>
              <span
                className={cn(
                  'num rounded-md px-2 py-0.5 text-xs font-bold',
                  summary.profitPct >= 0
                    ? 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'bg-red-500/10 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                )}
              >
                {summary.profitPct >= 0 ? '+' : ''}
                {summary.profitPct.toFixed(1)}% ต่อทุน
              </span>
            </div>
          </div>
          <div className="num text-xs text-zinc-500 dark:text-zinc-400">
            ทุนตั้งต้น {formatBaht(capital)} · วงเงินพอร์ต {formatBaht(summary.totalLimit)}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-px border-y border-hairline bg-hairline sm:grid-cols-4">
          <div className="bg-canvas py-3.5 pr-3 sm:px-5 sm:py-4 sm:first:pl-0">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              ดอกและค่าปรับรับแล้ว
            </div>
            <div className="num mt-1 text-xl font-bold tracking-tight text-emerald-700 sm:text-2xl dark:text-emerald-400">
              +{formatBaht(summary.paidInterest)}
            </div>
          </div>
          <div className="bg-canvas py-3.5 pl-3.5 sm:px-5 sm:py-4">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              หักเงินต้นโดนบิด
            </div>
            <div
              className={cn(
                'num mt-1 text-xl font-bold tracking-tight sm:text-2xl',
                summary.scamPrincipal > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-950 dark:text-zinc-50'
              )}
            >
              −{formatBaht(summary.scamPrincipal)}
            </div>
          </div>
          <div className="bg-canvas py-3.5 pr-3 sm:px-5 sm:py-4">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              ถอนไปใช้ / ตัดเก็บแล้ว
            </div>
            <div className="num mt-1 text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl dark:text-zinc-50">
              {formatBaht(summary.withdrawn)}
            </div>
          </div>
          <div className="bg-canvas py-3.5 pl-3.5 sm:py-4 sm:pr-0 sm:pl-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              ดอกรอเก็บในมือลูกค้า
            </div>
            <div className="num mt-1 text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl dark:text-zinc-50">
              +{formatBaht(summary.unpaidInterest)}
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. กราฟคู่ขนานบน Desktop (พอร์ตสุทธิ & กระแสเงินสดรายวัน) ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-hairline bg-surface p-5">
          <PortfolioChart series={portfolioSeries} initialCapital={capital} />
        </section>

        <section className="min-w-0 rounded-2xl border border-hairline bg-surface p-5">
          <CashflowChart
            points={cashflowSeries}
            loans={loans}
            onSelectLoan={onSelectLoan}
          />
        </section>
      </div>

      {/* ── 3. สัดส่วนเงิน & ดอกสำรองความเสี่ยง + ตารางสรุปรายรอบ ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* ซ้าย: สัดส่วนเงิน & ความเสี่ยงลูกหนี้ต่อดอก */}
        <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-5 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              โครงสร้างเงินในพอร์ต
            </h2>
            <span className="num text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              เบิกปลอดภัย {formatBaht(reserve.safeWithdrawable)}
            </span>
          </div>

          <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-subtle">
            {segments.map((seg) => (
              <div
                key={seg.label}
                className={cn('h-full', seg.bar)}
                style={{ width: `${(seg.value / totalSeg) * 100}%` }}
              />
            ))}
          </div>

          <div className="divide-y divide-hairline text-xs">
            {segments.map((seg) => (
              <div key={seg.label} className="flex items-center justify-between py-2.5">
                <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <span className={cn('h-2 w-2 rounded-full', seg.bar)} />
                  <span>{seg.label}</span>
                </span>
                <span className="num font-bold text-zinc-950 dark:text-zinc-100">
                  {formatBaht(seg.value)}
                </span>
              </div>
            ))}
          </div>

          {reserve.items.length > 0 && (
            <div className="border-t border-hairline pt-4">
              <div className="mb-3 flex items-baseline justify-between text-xs">
                <span className="font-bold text-zinc-950 dark:text-zinc-100">
                  ความคุ้มทุนสัญญาต่อดอก ({reserve.items.length})
                </span>
                <span className="num whitespace-normal text-zinc-500 dark:text-zinc-400">
                  สำรอง {formatBaht(reserve.totalLocked)}
                </span>
              </div>
              <div className="space-y-3">
                {reserve.items.slice(0, 6).map((item) => (
                  <button
                    key={item.loan.id}
                    type="button"
                    onClick={() => onSelectLoan(item.loan)}
                    className="block w-full rounded-lg py-0.5 text-left text-xs hover:opacity-80"
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {item.loan.name}{' '}
                        <span className="font-normal text-zinc-400">
                          ({item.loan.historicalRenewalCount}x)
                        </span>
                      </span>
                      <span
                        className={cn(
                          'num font-semibold',
                          item.isBreakEven
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        )}
                      >
                        {item.isBreakEven
                          ? 'คุ้มต้นแล้ว'
                          : `ขาด ${formatBaht(item.remaining)} (${item.renewalsNeeded} รอบ)`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          item.isBreakEven ? 'bg-emerald-500' : 'bg-zinc-900 dark:bg-zinc-200'
                        )}
                        style={{ width: `${item.recoveryPct}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {reserve.totalInterestAbsorbed > 0 && reserve.scamItems.length > 0 && (
            <div className="rounded-xl bg-subtle/80 p-3 text-xs text-zinc-600 dark:text-zinc-300">
              สัญญาที่โดนบิดเคยจ่ายดอกต่อสะสมไว้{' '}
              <span className="num font-semibold text-emerald-700 dark:text-emerald-400">
                +{formatBaht(reserve.totalInterestAbsorbed)}
              </span>{' '}
              ทำให้ขาดทุนเงินต้นจริงเหลือ{' '}
              <span className="num font-bold text-zinc-950 dark:text-zinc-50">
                {formatBaht(Math.max(0, reserve.totalNetLoss))}
              </span>
            </div>
          )}
        </section>

        {/* ขวา: ตารางสรุปผลงานรายสัปดาห์ / รายเดือน */}
        <section className="overflow-hidden rounded-2xl border border-hairline bg-surface lg:col-span-7">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              สรุปผลงานตามรอบเวลา
            </h2>
            <div className="flex gap-1 rounded-xl bg-subtle p-1">
              <button
                type="button"
                onClick={() => setPeriodMode('weekly')}
                className={cn(
                  'h-8 rounded-lg px-3 text-xs font-semibold transition-colors',
                  periodMode === 'weekly'
                    ? 'bg-surface text-zinc-950 shadow-2xs dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                รายสัปดาห์
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode('monthly')}
                className={cn(
                  'h-8 rounded-lg px-3 text-xs font-semibold transition-colors',
                  periodMode === 'monthly'
                    ? 'bg-surface text-zinc-950 shadow-2xs dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                รายเดือน
              </button>
            </div>
          </div>

          <div className="divide-y divide-hairline">
            {periodRows.slice(0, 10).map((row) => (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2 font-bold text-zinc-950 dark:text-zinc-100">
                    <span>{row.label}</span>
                    {row.isCurrent && (
                      <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                        ปัจจุบัน
                      </span>
                    )}
                  </div>
                  <div className="num mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-zinc-500 dark:text-zinc-400">
                    <span>รับดอก +{formatBaht(row.interest)}</span>
                    {row.scam > 0 && (
                      <span className="font-medium text-red-600 dark:text-red-400">
                        บิด −{formatBaht(row.scam)}
                      </span>
                    )}
                    {row.withdrawn > 0 && <span>เบิก {formatBaht(row.withdrawn)}</span>}
                    <span>· {row.count} รายการ</span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div
                    className={cn(
                      'num text-base font-bold tracking-tight',
                      row.realProfit >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    )}
                  >
                    {formatBaht(row.realProfit, { signed: true })}
                  </div>
                </div>
              </div>
            ))}

            {periodRows.length === 0 && (
              <div className="py-12 text-center text-xs text-zinc-400">
                ยังไม่มีประวัติการชำระเงิน
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default StatsPage;
