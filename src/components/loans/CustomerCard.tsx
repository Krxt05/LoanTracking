// ─────────────────────────────────────────────────────────────
// components/loans/CustomerCard.tsx — แถวข้อมูลลูกค้ารายบุคคล + ปุ่มกู้ซ้ำแตะเดียว (Memoized)
// ─────────────────────────────────────────────────────────────
import { memo } from 'react';
import { Plus } from 'lucide-react';
import type { CustomerSummary } from '../../types/loan';
import { cn, formatBaht } from '../../lib/format';
import { CustomerTierBadge } from '../ui/StatusBadge';

interface CustomerCardProps {
  customer: CustomerSummary;
  onSelect: (customer: CustomerSummary) => void;
  onQuickLend: (customer: CustomerSummary) => void;
}

export const CustomerCard = memo(function CustomerCard({
  customer,
  onSelect,
  onQuickLend,
}: CustomerCardProps) {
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
      className="ledger-row px-4 py-3.5 transition-colors hover:bg-zinc-50/80 dark:hover:bg-white/[0.025]"
    >
      <div className="flex min-h-[52px] items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-bold text-zinc-950 dark:text-zinc-100">
              {customer.name}
            </span>
            <CustomerTierBadge tier={customer.tier} />
          </div>
          <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            ปิดยอด {customer.completedCount} · ต่อดอก {customer.totalRenewals}
            {customer.lateCount > 0 ? ` · ส่งช้า ${customer.lateCount}` : ''}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <div className="text-right">
            <div className="num text-base font-bold tracking-tight text-emerald-700 dark:text-emerald-400">
              +{formatBaht(customer.totalEarnedInterest)}
            </div>
            <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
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
              className="flex h-10 items-center gap-1 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-zinc-900 hover:bg-subtle dark:text-zinc-100"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2]" />
              <span>กู้ซ้ำ</span>
            </button>
          )}
        </div>
      </div>

      {activeLoan && activeLoan.historicalRenewalCount > 0 && (
        <div className="mt-2.5 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
            <div
              className={cn(
                'h-full rounded-full',
                recoveryPct >= 100 ? 'bg-emerald-500' : 'bg-zinc-900 dark:bg-zinc-200'
              )}
              style={{ width: `${recoveryPct}%` }}
            />
          </div>
          <span className="num shrink-0 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            คืนทุน {recoveryPct.toFixed(0)}%
          </span>
        </div>
      )}
    </div>
  );
});
