// ─────────────────────────────────────────────────────────────
// components/loans/CustomerCard.tsx — การ์ดสรุปประวัติรายคน + ปุ่มปล่อยกู้ซ้ำในแตะเดียว
// ─────────────────────────────────────────────────────────────
import { Plus } from 'lucide-react';
import type { CustomerSummary } from '../../types/loan';
import { cn, formatBaht } from '../../lib/format';
import { CustomerTierBadge } from '../ui/StatusBadge';

interface CustomerCardProps {
  customer: CustomerSummary;
  onSelect: (customer: CustomerSummary) => void;
  onQuickLend: (customer: CustomerSummary) => void;
}

export function CustomerCard({ customer, onSelect, onQuickLend }: CustomerCardProps) {
  const hasActive = customer.activeLoans.length > 0;
  const activeLoan = customer.activeLoans[0];
  const recoveryPct =
    activeLoan && activeLoan.principal > 0
      ? Math.min(100, (activeLoan.historicalRenewalInterest / activeLoan.principal) * 100)
      : 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(customer)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(customer);
        }
      }}
      className={cn(
        'rounded-2xl border bg-white p-3.5 transition-colors hover:bg-slate-50/70 dark:bg-[#131a26] dark:hover:bg-[#182130]',
        customer.hasScam
          ? 'border-rose-300 dark:border-rose-500/40'
          : 'border-slate-200/85 dark:border-slate-800'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold',
              customer.hasScam
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : hasActive
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
            )}
          >
            {customer.name.charAt(0).toUpperCase()}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                {customer.name}
              </span>
              <CustomerTierBadge tier={customer.tier} />
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              ปิดยอด {customer.completedCount} ครั้ง · ต่อดอก {customer.totalRenewals} ครั้ง
              {customer.lateCount > 0 ? ` · เคยช้า ${customer.lateCount} ครั้ง` : ''}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="text-right">
            <div className="num text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
              +{formatBaht(customer.totalEarnedInterest)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {hasActive ? `ค้างต้น ${formatBaht(customer.activePrincipal)}` : 'ไม่มีค้าง'}
            </div>
          </div>

          {!customer.hasScam && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickLend(customer);
              }}
              aria-label={`ปล่อยกู้ซ้ำให้ ${customer.name}`}
              className="flex h-9 items-center gap-1 rounded-xl bg-slate-900 px-2.5 text-xs font-bold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>กู้ซ้ำ</span>
            </button>
          )}
        </div>
      </div>

      {/* แถบความคุ้มทุน กรณีกำลังต่อดอกอยู่ */}
      {activeLoan && activeLoan.historicalRenewalCount > 0 && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-slate-500 dark:text-slate-400">
              ดอกสะสมรอบนี้ {formatBaht(activeLoan.historicalRenewalInterest)} / ต้น{' '}
              {formatBaht(activeLoan.principal)}
            </span>
            <span
              className={cn(
                'num font-bold',
                recoveryPct >= 100
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              )}
            >
              {recoveryPct >= 100 ? 'คุ้มต้นแล้ว 100%+' : `คืนทุน ${recoveryPct.toFixed(0)}%`}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                recoveryPct >= 100 ? 'bg-emerald-500' : 'bg-amber-500'
              )}
              style={{ width: `${recoveryPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
