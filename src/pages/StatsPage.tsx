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
      {/* ── 1. สรุปสมการกำไรจริง (Typography + Hairline Grid ไม่มีกล่องสีพาสเทล) ── */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              กำไรจริงสุทธิ (ดอกรับจริงหักหนี้เสีย)
            </div>
            <div className="mt-1 flex items-baseline gap-3">
              <span
                className={cn(
                  'num text-4xl font-semibold tracking-tight',
                  summary.realProfit >= 0
                    ? 'text-zinc-950 dark:text-zinc-50'
                    : 'text-red-600 dark:text-red-400'
                )}
              >
                {formatBaht(summary.realProfit, { signed: true })}
              </span>
              <span className="num text-sm font-medium text-emerald-700 dark:text-emerald-400">
                {summary.profitPct >= 0 ? '+' : ''}
                {summary.profitPct.toFixed(1)}% ต่อทุน
              </span>
            </div>
          </div>
          <div className="num text-xs text-zinc-500 dark:text-zinc-400">
            ทุนตั้งต้น {formatBaht(capital)} · วงเงินพอร์ต {formatBaht(summary.totalLimit)}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 divide-y divide-zinc-200 border-y border-zinc-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800">
          <div className="py-3.5 pr-4">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">ดอกและค่าปรับรับแล้ว</div>
            <div className="num mt-1 text-lg font-semibold text-emerald-700 dark:text-emerald-400">
              +{formatBaht(summary.paidInterest)}
            </div>
          </div>
          <div className="py-3.5 pl-4 sm:px-5">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">หักเงินต้นโดนบิด</div>
            <div className="num mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              −{formatBaht(summary.scamPrincipal)}
            </div>
          </div>
          <div className="py-3.5 pr-4 sm:px-5">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">ถอนไปใช้ / ตัดเก็บแล้ว</div>
            <div className="num mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              {formatBaht(summary.withdrawn)}
            </div>
          </div>
          <div className="py-3.5 pl-4 sm:pl-5">
            <div className="text-xs text-zinc-500 dark:text-zinc-400">ดอกรอเก็บในมือลูกค้า</div>
            <div className="num mt-1 text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              +{formatBaht(summary.unpaidInterest)}
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. กราฟคู่ขนานบน Desktop (พอร์ตสุทธิ & กระแสเงินสดรายวัน) ── */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141414]">
          <PortfolioChart series={portfolioSeries} initialCapital={capital} />
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141414]">
          <CashflowChart
            points={cashflowSeries}
            loans={loans}
            onSelectLoan={onSelectLoan}
          />
        </section>
      </div>

      {/* ── 3. สัดส่วนเงิน & ดอกสำรองความเสี่ยง + ตารางสรุปรายรอบ ── */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* ซ้าย: สัดส่วนเงิน & ความเสี่ยงลูกหนี้ต่อดอก */}
        <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-5 dark:border-zinc-800 dark:bg-[#141414]">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              โครงสร้างเงินในพอร์ต
            </h2>
            <span className="num text-xs text-zinc-500">
              เบิกปลอดภัย {formatBaht(reserve.safeWithdrawable)}
            </span>
          </div>

          <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            {segments.map((seg) => (
              <div
                key={seg.label}
                className={cn('h-full', seg.bar)}
                style={{ width: `${(seg.value / totalSeg) * 100}%` }}
              />
            ))}
          </div>

          <div className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800/80">
            {segments.map((seg) => (
              <div key={seg.label} className="flex items-center justify-between py-2">
                <span className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400">
                  <span className={cn('h-2 w-2 rounded-full', seg.bar)} />
                  <span>{seg.label}</span>
                </span>
                <span className="num font-semibold text-zinc-950 dark:text-zinc-100">
                  {formatBaht(seg.value)}
                </span>
              </div>
            ))}
          </div>

          {reserve.items.length > 0 && (
            <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <div className="mb-2.5 flex items-baseline justify-between text-xs">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  ความคุ้มทุนสัญญาต่อดอก ({reserve.items.length})
                </span>
                <span className="num text-zinc-500">สำรอง {formatBaht(reserve.totalLocked)}</span>
              </div>
              <div className="space-y-2.5">
                {reserve.items.slice(0, 6).map((item) => (
                  <button
                    key={item.loan.id}
                    type="button"
                    onClick={() => onSelectLoan(item.loan)}
                    className="block w-full text-left text-xs hover:opacity-80"
                  >
                    <div className="flex justify-between">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {item.loan.name}{' '}
                        <span className="text-zinc-400">({item.loan.historicalRenewalCount}x)</span>
                      </span>
                      <span
                        className={cn(
                          'num',
                          item.isBreakEven
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-zinc-500'
                        )}
                      >
                        {item.isBreakEven
                          ? 'คุ้มต้นแล้ว'
                          : `ขาด ${formatBaht(item.remaining)} (${item.renewalsNeeded} รอบ)`}
                      </span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          item.isBreakEven ? 'bg-emerald-500' : 'bg-zinc-900 dark:bg-zinc-300'
                        )}
                        style={{ width: `${item.recoveryPct}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ขวา: ตารางสรุปผลงานรายสัปดาห์ / รายเดือน */}
        <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-[#141414]">
          <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              สรุปผลงานตามรอบเวลา
            </h2>
            <div className="flex gap-1 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setPeriodMode('weekly')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium',
                  periodMode === 'weekly'
                    ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-700 dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                รายสัปดาห์
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode('monthly')}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium',
                  periodMode === 'monthly'
                    ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-700 dark:text-white'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                รายเดือน
              </button>
            </div>
          </div>

          <div className="divide-y divide-zinc-200/70 dark:divide-zinc-800">
            {periodRows.slice(0, 10).map((row) => (
              <div
                key={row.key}
                className="flex items-center justify-between px-5 py-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2 font-medium text-zinc-950 dark:text-zinc-100">
                    <span>{row.label}</span>
                    {row.isCurrent && (
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        ปัจจุบัน
                      </span>
                    )}
                  </div>
                  <div className="num mt-0.5 flex flex-wrap gap-3 text-zinc-500 dark:text-zinc-400">
                    <span>รับดอก +{formatBaht(row.interest)}</span>
                    {row.scam > 0 && (
                      <span className="text-red-600 dark:text-red-400">
                        บิด −{formatBaht(row.scam)}
                      </span>
                    )}
                    {row.withdrawn > 0 && <span>เบิก {formatBaht(row.withdrawn)}</span>}
                    <span>· {row.count} รายการ</span>
                  </div>
                </div>

                <div className="text-right">
                  <div
                    className={cn(
                      'num text-sm font-semibold',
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
