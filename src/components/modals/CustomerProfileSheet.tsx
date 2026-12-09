// ─────────────────────────────────────────────────────────────
// components/modals/CustomerProfileSheet.tsx — ประวัติลูกค้ารายบุคคล (โทน Monochrome Ledger)
// ─────────────────────────────────────────────────────────────
import type { CustomerSummary, LoanRecord } from '../../types/loan';
import { formatBaht, formatThaiShortDate } from '../../lib/format';
import { BottomSheet } from '../ui/BottomSheet';
import { CustomerTierBadge, LoanStatusBadge } from '../ui/StatusBadge';

interface CustomerProfileSheetProps {
  customer: CustomerSummary | null;
  onClose: () => void;
  onSelectLoan: (loan: LoanRecord) => void;
  onQuickLend: (customer: CustomerSummary) => void;
}

export function CustomerProfileSheet({
  customer,
  onClose,
  onSelectLoan,
  onQuickLend,
}: CustomerProfileSheetProps) {
  if (!customer) return null;

  return (
    <BottomSheet
      open={Boolean(customer)}
      onClose={onClose}
      subtitle={`ประวัติสัญญาทั้งหมด ${customer.activeLoans.length + customer.historyLoans.length} รายการ`}
      title={customer.name}
      headerRight={<CustomerTierBadge tier={customer.tier} />}
      footer={
        !customer.hasScam ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onQuickLend(customer);
            }}
            className="h-10 w-full rounded-lg bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
          >
            ปล่อยกู้ให้ {customer.name} ({formatBaht(customer.lastPrincipal)} ·{' '}
            {customer.lastDaysBorrowed} วัน)
          </button>
        ) : undefined
      }
    >
      <div className="space-y-5">
        {/* Hairline 3-column summary */}
        <div className="grid grid-cols-3 divide-x divide-zinc-200 border-b border-zinc-200 pb-4 text-xs dark:divide-zinc-800 dark:border-zinc-800">
          <div className="pr-3">
            <div className="text-zinc-500">กำไรสะสม</div>
            <div className="num mt-0.5 text-base font-semibold text-emerald-700 dark:text-emerald-400">
              +{formatBaht(customer.totalEarnedInterest)}
            </div>
          </div>
          <div className="px-3">
            <div className="text-zinc-500">ปิดยอด / ต่อดอก</div>
            <div className="num mt-0.5 text-base font-semibold text-zinc-950 dark:text-zinc-50">
              {customer.completedCount} / {customer.totalRenewals}
            </div>
          </div>
          <div className="pl-3">
            <div className="text-zinc-500">ส่งช้า</div>
            <div className="num mt-0.5 text-base font-semibold text-zinc-950 dark:text-zinc-50">
              {customer.lateCount} ครั้ง
            </div>
          </div>
        </div>

        {/* กำลังกู้ */}
        {customer.activeLoans.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-zinc-500">
              กำลังกู้อยู่ ({customer.activeLoans.length})
            </div>
            <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {customer.activeLoans.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectLoan(l);
                  }}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.02]"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="num text-xs text-zinc-400">{l.id}</span>
                      <LoanStatusBadge loan={l} />
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {formatThaiShortDate(l.borrowDate)} → {formatThaiShortDate(l.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                      {formatBaht(l.totalExpected)}
                    </div>
                    <div className="num text-xs text-zinc-500">ต้น {formatBaht(l.principal)}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ประวัติย้อนหลัง */}
        {customer.historyLoans.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-zinc-500">
              ประวัติที่ผ่านมา ({customer.historyLoans.length})
            </div>
            <div className="divide-y divide-zinc-200/70 overflow-hidden rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {customer.historyLoans.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectLoan(l);
                  }}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.02]"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="num text-xs text-zinc-400">{l.id}</span>
                      <LoanStatusBadge loan={l} />
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-500">
                      {formatThaiShortDate(l.borrowDate)} →{' '}
                      {formatThaiShortDate(l.actualDate || l.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-xs font-medium text-zinc-900 dark:text-zinc-200">
                      ต้น {formatBaht(l.principal)}
                    </div>
                    {l.paidInterest > 0 && (
                      <div className="num text-xs text-emerald-700 dark:text-emerald-400">
                        +{formatBaht(l.paidInterest)}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
