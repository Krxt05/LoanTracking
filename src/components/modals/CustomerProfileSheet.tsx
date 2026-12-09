// ─────────────────────────────────────────────────────────────
// components/modals/CustomerProfileSheet.tsx — ประวัติลูกค้ารายบุคคล (โทน Monochrome Ledger)
// ─────────────────────────────────────────────────────────────
import { useRef } from 'react';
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
  const lastCustomerRef = useRef<CustomerSummary | null>(customer);
  if (customer) lastCustomerRef.current = customer;
  const viewCustomer = customer ?? lastCustomerRef.current;

  if (!viewCustomer) return null;

  return (
    <BottomSheet
      open={Boolean(customer)}
      onClose={onClose}
      subtitle={`ประวัติสัญญาทั้งหมด ${viewCustomer.activeLoans.length + viewCustomer.historyLoans.length} รายการ`}
      title={viewCustomer.name}
      headerRight={<CustomerTierBadge tier={viewCustomer.tier} />}
      footer={
        !viewCustomer.hasScam ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onQuickLend(viewCustomer);
            }}
            className="h-12 w-full rounded-xl bg-zinc-950 text-sm font-bold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            ปล่อยกู้ให้ {viewCustomer.name} ({formatBaht(viewCustomer.lastPrincipal)} ·{' '}
            {viewCustomer.lastDaysBorrowed} วัน)
          </button>
        ) : undefined
      }
    >
      <div className="space-y-5">
        {/* Hairline 3-column summary */}
        <div className="grid grid-cols-3 divide-x divide-hairline border-b border-hairline pb-4 text-xs">
          <div className="pr-3">
            <div className="text-zinc-500 dark:text-zinc-400">กำไรสะสม</div>
            <div className="num mt-1 text-base font-bold text-emerald-700 dark:text-emerald-400">
              +{formatBaht(viewCustomer.totalEarnedInterest)}
            </div>
          </div>
          <div className="px-3">
            <div className="text-zinc-500 dark:text-zinc-400">ปิดยอด / ต่อดอก</div>
            <div className="num mt-1 text-base font-bold text-zinc-950 dark:text-zinc-50">
              {viewCustomer.completedCount} / {viewCustomer.totalRenewals}
            </div>
          </div>
          <div className="pl-3">
            <div className="text-zinc-500 dark:text-zinc-400">ส่งช้า</div>
            <div className="num mt-1 text-base font-bold text-zinc-950 dark:text-zinc-50">
              {viewCustomer.lateCount} ครั้ง
            </div>
          </div>
        </div>

        {/* กำลังกู้ */}
        {viewCustomer.activeLoans.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              กำลังกู้อยู่ ({viewCustomer.activeLoans.length})
            </div>
            <div className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline bg-surface">
              {viewCustomer.activeLoans.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectLoan(l);
                  }}
                  className="flex min-h-[54px] w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-subtle/60"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="num text-xs text-zinc-400">{l.id}</span>
                      <LoanStatusBadge loan={l} />
                    </div>
                    <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {formatThaiShortDate(l.borrowDate)} → {formatThaiShortDate(l.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-base font-bold text-zinc-950 dark:text-zinc-50">
                      {formatBaht(l.totalExpected)}
                    </div>
                    <div className="num text-xs text-zinc-500 dark:text-zinc-400">
                      ต้น {formatBaht(l.principal)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ประวัติย้อนหลัง */}
        {viewCustomer.historyLoans.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              ประวัติที่ผ่านมา ({viewCustomer.historyLoans.length})
            </div>
            <div className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline bg-surface">
              {viewCustomer.historyLoans.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectLoan(l);
                  }}
                  className="flex min-h-[54px] w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-subtle/60"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="num text-xs text-zinc-400">{l.id}</span>
                      <LoanStatusBadge loan={l} />
                    </div>
                    <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {formatThaiShortDate(l.borrowDate)} →{' '}
                      {formatThaiShortDate(l.actualDate || l.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-xs font-semibold text-zinc-900 dark:text-zinc-200">
                      ต้น {formatBaht(l.principal)}
                    </div>
                    {l.paidInterest > 0 && (
                      <div className="num text-xs font-bold text-emerald-700 dark:text-emerald-400">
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

export default CustomerProfileSheet;
