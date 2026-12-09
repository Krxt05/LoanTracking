// ─────────────────────────────────────────────────────────────
// components/charts/CashflowChart.tsx — กราฟแท่งเปรียบเทียบดอกคาดหวัง vs รับจริงรายวัน (Monochrome)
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
      <div className="flex h-44 items-center justify-center text-xs text-zinc-400">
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
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            กระแสเงินสดดอกเบี้ยรายวัน
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            แตะวันที่เพื่อดูรายชื่อผู้กู้
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-zinc-500">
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
                'flex min-w-[32px] flex-1 flex-col items-center rounded-lg px-1 py-1.5 transition-colors',
                active
                  ? 'bg-zinc-100 dark:bg-zinc-800'
                  : 'hover:bg-zinc-50 dark:hover:bg-zinc-900'
              )}
            >
              <div className="flex h-28 w-full items-end justify-center gap-0.5">
                <div
                  className="w-1.5 rounded-t-xs bg-zinc-200 dark:bg-zinc-700"
                  style={{ height: `${Math.max(expPct, p.expectedInterest > 0 ? 6 : 2)}%` }}
                />
                <div
                  className="w-1.5 rounded-t-xs bg-zinc-950 dark:bg-zinc-100"
                  style={{ height: `${Math.max(recPct, p.receivedInterest > 0 ? 6 : 2)}%` }}
                />
              </div>
              <span
                className={cn(
                  'num mt-2 text-xs',
                  active
                    ? 'font-semibold text-zinc-950 dark:text-zinc-50'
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
        <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-[#1a1a1a]">
          <div className="mb-2 flex items-center justify-between font-semibold text-zinc-900 dark:text-zinc-100">
            <span>รายการวันที่ {selectedDate}</span>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="font-normal text-zinc-400 hover:text-zinc-700"
            >
              ปิด
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-zinc-500">รับดอกจริง ({paidOnSelected.length})</div>
              {paidOnSelected.length === 0 ? (
                <div className="text-zinc-400">—</div>
              ) : (
                paidOnSelected.map((l) => (
                  <button
                    key={`paid-${l.id}`}
                    type="button"
                    onClick={() => onSelectLoan(l)}
                    className="flex w-full items-center justify-between py-1 text-left hover:underline"
                  >
                    <span className="truncate text-zinc-800 dark:text-zinc-200">{l.name}</span>
                    <span className="num font-medium text-emerald-700 dark:text-emerald-400">
                      +{formatBaht(l.paidInterest)}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div>
              <div className="mb-1 text-zinc-500">กำหนดครบ ({dueOnSelected.length})</div>
              {dueOnSelected.length === 0 ? (
                <div className="text-zinc-400">—</div>
              ) : (
                dueOnSelected.map((l) => (
                  <button
                    key={`due-${l.id}`}
                    type="button"
                    onClick={() => onSelectLoan(l)}
                    className="flex w-full items-center justify-between py-1 text-left hover:underline"
                  >
                    <span className="truncate text-zinc-800 dark:text-zinc-200">{l.name}</span>
                    <span className="num font-medium text-zinc-700 dark:text-zinc-300">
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
