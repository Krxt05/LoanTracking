// ─────────────────────────────────────────────────────────────
// components/charts/CashflowChart.tsx — กราฟแท่งเปรียบเทียบดอกที่คาด vs ดอกรับจริงรายวัน
// ─────────────────────────────────────────────────────────────
import { useState } from 'react';
import type { DailyCashflowPoint } from '../../lib/analytics';
import type { LoanRecord } from '../../types/loan';
import { cn, formatBaht } from '../../lib/format';

interface CashflowChartProps {
  points: DailyCashflowPoint[];
  loans: LoanRecord[];
  onSelectLoan: (loan: LoanRecord) => void;
}

export function CashflowChart({ points, loans, onSelectLoan }: CashflowChartProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  if (points.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-400">
        ยังไม่มีข้อมูลกระแสเงินสดรายวัน
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...points.map((p) => Math.max(p.expectedInterest, p.receivedInterest))
  );

  const dueOnSelected = selectedDate
    ? loans.filter((l) => !l.isWithdrawn && l.dueDate === selectedDate)
    : [];
  const paidOnSelected = selectedDate
    ? loans.filter((l) => (l.isPaid || l.isRenewed) && l.actualDate === selectedDate)
    : [];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="font-bold text-slate-500 dark:text-slate-400">
          ดอกเบี้ยรายวัน ({points.length} วันล่าสุด · แตะแท่งเพื่อดูชื่อ)
        </span>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="flex items-center gap-1 text-slate-500">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-slate-300 dark:bg-slate-700" />
            คาดหวัง
          </span>
          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-500" />
            รับจริง
          </span>
        </div>
      </div>

      {/* Horizontal scrollable bar strip */}
      <div className="no-scrollbar flex items-end gap-1.5 overflow-x-auto pt-2 pb-1">
        {points.map((p) => {
          const expPct = Math.round((p.expectedInterest / maxVal) * 100);
          const recPct = Math.round((p.receivedInterest / maxVal) * 100);
          const active = selectedDate === p.fullDate;

          return (
            <button
              key={p.fullDate}
              type="button"
              onClick={() => setSelectedDate(active ? null : p.fullDate)}
              className={cn(
                'flex min-w-[34px] flex-1 flex-col items-center rounded-xl px-1 py-1.5 transition-colors',
                active
                  ? 'bg-emerald-500/12 ring-1 ring-emerald-500/40'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
              )}
            >
              <div className="flex h-24 w-full items-end justify-center gap-0.5">
                <div
                  className="w-2 rounded-t-sm bg-slate-300 dark:bg-slate-700"
                  style={{ height: `${Math.max(expPct, p.expectedInterest > 0 ? 8 : 2)}%` }}
                />
                <div
                  className="w-2 rounded-t-sm bg-emerald-500"
                  style={{ height: `${Math.max(recPct, p.receivedInterest > 0 ? 8 : 2)}%` }}
                />
              </div>
              <span
                className={cn(
                  'num mt-1.5 text-[10px] font-bold',
                  active
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-400 dark:text-slate-500'
                )}
              >
                {p.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Drill-down detail panel */}
      {selectedDate && (
        <div className="mt-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mb-2 flex items-center justify-between font-bold text-slate-700 dark:text-slate-200">
            <span>รายละเอียดวันที่ {selectedDate}</span>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="text-[11px] text-slate-400 hover:text-slate-600"
            >
              ซ่อน
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                รับดอกจริง ({paidOnSelected.length} ราย)
              </div>
              {paidOnSelected.length === 0 ? (
                <div className="text-[11px] text-slate-400">ไม่มีรายการรับเงิน</div>
              ) : (
                paidOnSelected.map((l) => (
                  <button
                    key={`paid-${l.id}`}
                    type="button"
                    onClick={() => onSelectLoan(l)}
                    className="mb-1 flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-left dark:bg-slate-800"
                  >
                    <span className="truncate font-semibold">{l.name}</span>
                    <span className="num font-bold text-emerald-600 dark:text-emerald-400">
                      +{formatBaht(l.paidInterest)}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div>
              <div className="mb-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                กำหนดครบวันนี้ ({dueOnSelected.length} ราย)
              </div>
              {dueOnSelected.length === 0 ? (
                <div className="text-[11px] text-slate-400">ไม่มีกำหนดครบ</div>
              ) : (
                dueOnSelected.map((l) => (
                  <button
                    key={`due-${l.id}`}
                    type="button"
                    onClick={() => onSelectLoan(l)}
                    className="mb-1 flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-left dark:bg-slate-800"
                  >
                    <span className="truncate font-semibold">{l.name}</span>
                    <span className="num font-bold text-slate-700 dark:text-slate-300">
                      {formatBaht(l.expectedInterest)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
