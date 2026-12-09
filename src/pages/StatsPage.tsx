// ─────────────────────────────────────────────────────────────
// pages/StatsPage.tsx — หน้า "สถิติ": กำไรจริง ดอกสำรองกันความเสี่ยง กราฟพอร์ต & สรุปรายรอบ
// ─────────────────────────────────────────────────────────────
import { useMemo, useState } from 'react';
import { ShieldCheck, TrendingUp } from 'lucide-react';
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
import { Badge } from '../components/ui/StatusBadge';

interface StatsPageProps {
  loans: LoanRecord[];
  summary: DashboardSummary;
  capital: number;
  onSelectLoan: (loan: LoanRecord) => void;
}

export function StatsPage({ loans, summary, capital, onSelectLoan }: StatsPageProps) {
  const [periodMode, setPeriodMode] = useState<'weekly' | 'monthly'>('weekly');
  const [showAllReserve, setShowAllReserve] = useState(false);

  const portfolioSeries = useMemo(
    () => buildPortfolioSeries(loans, capital),
    [loans, capital]
  );
  const cashflowSeries = useMemo(() => buildDailyCashflowSeries(loans, 21), [loans]);
  const weeklyRows = useMemo(() => buildWeeklySummary(loans), [loans]);
  const monthlyRows = useMemo(() => buildMonthlySummary(loans), [loans]);
  const reserve = useMemo(() => computeReserveAnalysis(loans, summary), [loans, summary]);

  const segments = [
    { label: 'ปล่อยกู้ข้างนอก', value: summary.unpaidPrincipal, color: 'bg-indigo-500', dot: 'bg-indigo-500' },
    { label: 'เงินสดในบัญชี', value: Math.max(0, summary.available), color: 'bg-emerald-500', dot: 'bg-emerald-500' },
    { label: 'ถอนเก็บ/เบิกใช้แล้ว', value: summary.withdrawn, color: 'bg-amber-400', dot: 'bg-amber-400' },
    { label: 'หนี้เสีย (โดนบิด)', value: summary.scamPrincipal, color: 'bg-rose-500', dot: 'bg-rose-500' },
  ].filter((s) => s.value > 0);

  const totalSeg = Math.max(
    1,
    segments.reduce((sum, s) => sum + s.value, 0)
  );

  const periodRows = periodMode === 'weekly' ? weeklyRows : monthlyRows;

  return (
    <div className="space-y-4">
      {/* ── 1. แยกสมการ "กำไรจริง" ให้เห็นชัด ไม่สับสนกับยอดเบิก ── */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#131a26]">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
              <TrendingUp className="h-4 w-4 text-emerald-500" />
              <span>กำไรจริงสุทธิของธุรกิจ (หลังหักหนี้เสีย)</span>
            </div>
            <div
              className={cn(
                'num mt-1 text-3xl font-extrabold',
                summary.realProfit >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              )}
            >
              {formatBaht(summary.realProfit, { signed: true })}
            </div>
          </div>
          <Badge tone={summary.realProfit >= 0 ? 'emerald' : 'rose'}>
            ROI {summary.profitPct >= 0 ? '+' : ''}
            {summary.profitPct.toFixed(1)}%
          </Badge>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div className="rounded-2xl bg-emerald-50/70 p-2.5 dark:bg-emerald-500/10">
            <div className="text-slate-500 dark:text-slate-400">ดอก+ค่าปรับรับแล้ว</div>
            <div className="num mt-0.5 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
              +{formatBaht(summary.paidInterest)}
            </div>
          </div>
          <div className="rounded-2xl bg-rose-50/70 p-2.5 dark:bg-rose-500/10">
            <div className="text-slate-500 dark:text-slate-400">หักต้นโดนบิด</div>
            <div className="num mt-0.5 text-sm font-extrabold text-rose-700 dark:text-rose-300">
              −{formatBaht(summary.scamPrincipal)}
            </div>
          </div>
          <div className="rounded-2xl bg-amber-50/70 p-2.5 dark:bg-amber-500/10">
            <div className="text-slate-500 dark:text-slate-400">เบิกไปใช้/ตัดเก็บแล้ว</div>
            <div className="num mt-0.5 text-sm font-extrabold text-amber-800 dark:text-amber-300">
              {formatBaht(summary.withdrawn)}
            </div>
          </div>
          <div className="rounded-2xl bg-indigo-50/70 p-2.5 dark:bg-indigo-500/10">
            <div className="text-slate-500 dark:text-slate-400">ดอกรอเก็บข้างนอก</div>
            <div className="num mt-0.5 text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
              +{formatBaht(summary.unpaidInterest)}
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. เงินอยู่ที่ไหนตอนนี้ + ยอดเบิกปลอดภัย ── */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#131a26]">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            สัดส่วนเงินทั้งหมด (ทุนตั้งต้น {formatBaht(capital)})
          </h2>
          <span className="num text-xs font-bold text-slate-500">
            วงเงินพอร์ต {formatBaht(summary.totalLimit)}
          </span>
        </div>

        <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100 gap-0.5 dark:bg-slate-800">
          {segments.map((seg) => (
            <div
              key={seg.label}
              className={cn('h-full first:rounded-l-full last:rounded-r-full', seg.color)}
              style={{ width: `${(seg.value / totalSeg) * 100}%` }}
            />
          ))}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          {segments.map((seg) => (
            <div key={seg.label} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
              <span className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                <span className={cn('h-2.5 w-2.5 rounded-xs', seg.dot)} />
                {seg.label}
              </span>
              <span className="num font-extrabold text-slate-900 dark:text-white">
                {formatBaht(seg.value)}
              </span>
            </div>
          ))}
        </div>

        {/* ดอกสำรองกันความเสี่ยง */}
        {reserve.items.length > 0 && (
          <div className="mt-4 rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-3.5 dark:border-emerald-500/25 dark:bg-emerald-500/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    เงินสดเบิกใช้ได้ปลอดภัย: <span className="num text-emerald-700 dark:text-emerald-300">{formatBaht(reserve.safeWithdrawable)}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    กันสำรองลูกหนี้ต่อดอกที่ยังไม่คุ้มต้นไว้ {formatBaht(reserve.totalLocked)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAllReserve((v) => !v)}
                className="text-xs font-bold text-emerald-700 underline dark:text-emerald-300"
              >
                {showAllReserve ? 'ซ่อน' : `ดู ${reserve.items.length} ราย`}
              </button>
            </div>

            {showAllReserve && (
              <div className="mt-3 space-y-2">
                {reserve.items.map((item) => (
                  <button
                    key={item.loan.id}
                    type="button"
                    onClick={() => onSelectLoan(item.loan)}
                    className="w-full rounded-xl bg-white p-2.5 text-left text-xs shadow-2xs dark:bg-slate-900/80"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>
                        {item.loan.name} (ต่อมา {item.loan.historicalRenewalCount} รอบ)
                      </span>
                      <span
                        className={cn(
                          'num',
                          item.isBreakEven ? 'text-emerald-600' : 'text-amber-600'
                        )}
                      >
                        {item.isBreakEven
                          ? 'คุ้มต้นแล้ว 100%+'
                          : `ขาดอีก ${formatBaht(item.remaining)} (${item.renewalsNeeded} รอบ)`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          item.isBreakEven ? 'bg-emerald-500' : 'bg-amber-500'
                        )}
                        style={{ width: `${item.recoveryPct}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── 3. กราฟการเติบโตของพอร์ต ── */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#131a26]">
        <PortfolioChart series={portfolioSeries} initialCapital={capital} />
      </section>

      {/* ── 4. กราฟกระแสเงินสดรายวัน ── */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#131a26]">
        <CashflowChart
          points={cashflowSeries}
          loans={loans}
          onSelectLoan={onSelectLoan}
        />
      </section>

      {/* ── 5. สรุปกำไร รายสัปดาห์ / รายเดือน ── */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#131a26]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            สรุปผลงานตามรอบเวลา
          </h2>
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPeriodMode('weekly')}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-bold',
                periodMode === 'weekly'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              รายสัปดาห์
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('monthly')}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-bold',
                periodMode === 'monthly'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              รายเดือน
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {periodRows.slice(0, 10).map((row) => (
            <div
              key={row.key}
              className={cn(
                'flex items-center justify-between px-4 py-3 text-xs',
                row.isCurrent && 'bg-emerald-50/40 dark:bg-emerald-500/5'
              )}
            >
              <div>
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <span>{row.label}</span>
                  {row.isCurrent && <Badge tone="emerald">รอบนี้</Badge>}
                </div>
                <div className="num mt-0.5 flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>เก็บดอก +{formatBaht(row.interest)}</span>
                  {row.scam > 0 && <span className="text-rose-500">บิด −{formatBaht(row.scam)}</span>}
                  {row.withdrawn > 0 && (
                    <span className="text-amber-600 dark:text-amber-400">
                      เบิก {formatBaht(row.withdrawn)}
                    </span>
                  )}
                  <span>({row.count} รายการ)</span>
                </div>
              </div>

              <div className="text-right">
                <div
                  className={cn(
                    'num text-sm font-extrabold',
                    row.realProfit >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  )}
                >
                  {formatBaht(row.realProfit, { signed: true })}
                </div>
                <div className="text-[10px] text-slate-400">กำไรจริง</div>
              </div>
            </div>
          ))}

          {periodRows.length === 0 && (
            <div className="py-10 text-center text-xs text-slate-400">
              ยังไม่มีประวัติการชำระเงิน
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
