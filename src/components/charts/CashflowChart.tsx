// ─────────────────────────────────────────────────────────────
// components/charts/CashflowChart.tsx — กราฟแท่งเปรียบเทียบดอกคาดหวัง vs รับจริงรายวัน (Memoized)
// ─────────────────────────────────────────────────────────────
import { memo, useMemo, useState } from 'react';
import type { DailyCashflowPoint } from '../../lib/analytics';
import type { LoanRecord } from '../../types/loan';
import { cn, formatBaht } from '../../lib/format';

interface CashflowChartProps {
  points: DailyCashflowPoint[];
  loans: LoanRecord[];
  onSelectLoan: (loan: LoanRecord) => void;
}

export const CashflowChart = memo(function CashflowChart({
  points,
  loans,
  onSelectLoan,
}: CashflowChartProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const maxVal = useMemo(
    () =>
      points.length === 0
        ? 1
        : Math.max(1, ...points.map((p) => Math.max(p.expectedInterest, p.receivedInterest))),
    [points]
  );

  const dueOnSelected = useMemo(
    () =>
      selectedDate
        ? loans.filter((l) => !l.isWithdrawn && l.dueDate === selectedDate)
        : [],
    [loans, selectedDate]
  );

  const paidOnSelected = useMemo(
    () =>
      selectedDate
        ? loans.filter((l) => (l.isPaid || l.isRenewed) && l.actualDate === selectedDate)
        : [],
    [loans, selectedDate]
  );

  if (points.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center text-xs text-zinc-400">
        ยังไม่มีข้อมูลกระแสเงินสดรายวัน
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
            กระแสเงินสดดอกเบี้ยรายวัน
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            แตะวันที่เพื่อดูรายชื่อผู้กู้
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            คาดหวัง
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-zinc-950 dark:bg-zinc-100" />
            รับจริง
          </span>
        </div>
      </div>

      <div className="no-scrollbar flex items-end gap-1 overflow-x-auto pt-2 pb-1">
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
                'flex min-w-[38px] flex-1 flex-col items-center rounded-xl px-1 py-2 transition-colors',
                active
                  ? 'bg-subtle ring-1 ring-inset ring-zinc-300 dark:ring-zinc-700'
                  : 'hover:bg-subtle/60'
              )}
            >
              <div className="flex h-28 w-full items-end justify-center gap-0.5">
                <div
                  className="w-2 rounded-t-xs bg-zinc-300 dark:bg-zinc-700"
                  style={{ height: `${Math.max(expPct, p.expectedInterest > 0 ? 6 : 2)}%` }}
                />
                <div
                  className="w-2 rounded-t-xs bg-zinc-950 dark:bg-zinc-100"
                  style={{ height: `${Math.max(recPct, p.receivedInterest > 0 ? 6 : 2)}%` }}
                />
              </div>
              <span
                className={cn(
                  'num mt-2 text-xs',
                  active
                    ? 'font-bold text-zinc-950 dark:text-zinc-50'
                    : 'text-zinc-400 dark:text-zinc-500'
                )}
              >
                {p.label}
              </span>
            </button>
          );
        })}
      </div>

      {selectedDate && (
        <div className="mt-3 rounded-xl border border-hairline bg-canvas p-3.5 text-xs">
          <div className="mb-2.5 flex items-center justify-between font-bold text-zinc-950 dark:text-zinc-100">
            <span>รายการวันที่ {selectedDate}</span>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="rounded-md px-2 py-1 font-medium text-zinc-500 hover:bg-subtle hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              ปิด
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 font-medium text-zinc-500">รับดอกจริง ({paidOnSelected.length})</div>
              {paidOnSelected.length === 0 ? (
                <div className="text-zinc-400">—</div>
              ) : (
                paidOnSelected.map((l) => (
                  <button
                    key={`paid-${l.id}`}
                    type="button"
                    onClick={() => onSelectLoan(l)}
                    className="flex min-h-[34px] w-full items-center justify-between py-1 text-left hover:underline"
                  >
                    <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">{l.name}</span>
                    <span className="num font-bold text-emerald-700 dark:text-emerald-400">
                      +{formatBaht(l.paidInterest)}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div>
              <div className="mb-1 font-medium text-zinc-500">กำหนดครบ ({dueOnSelected.length})</div>
              {dueOnSelected.length === 0 ? (
                <div className="text-zinc-400">—</div>
              ) : (
                dueOnSelected.map((l) => (
                  <button
                    key={`due-${l.id}`}
                    type="button"
                    onClick={() => onSelectLoan(l)}
                    className="flex min-h-[34px] w-full items-center justify-between py-1 text-left hover:underline"
                  >
                    <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">{l.name}</span>
                    <span className="num font-semibold text-zinc-700 dark:text-zinc-300">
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
});
