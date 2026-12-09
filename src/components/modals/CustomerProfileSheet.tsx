// ─────────────────────────────────────────────────────────────
// components/modals/CustomerProfileSheet.tsx — ประวัติการกู้รายบุคคลทั้งหมด
// ─────────────────────────────────────────────────────────────
import { Plus } from 'lucide-react';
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
      subtitle={`สัญญาทั้งหมด ${customer.activeLoans.length + customer.historyLoans.length} รายการ`}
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
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-extrabold text-white shadow-md hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
          >
            <Plus className="h-4 w-4 stroke-[2.6]" />
            <span>
              ปล่อยกู้ให้ {customer.name} (ปกติ {formatBaht(customer.lastPrincipal)} ·{' '}
              {customer.lastDaysBorrowed} วัน)
            </span>
          </button>
        ) : undefined
      }
    >
      <div className="space-y-4">
        {/* สถิติรวมของลูกค้าคนนี้ */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-emerald-50/70 p-3 dark:bg-emerald-500/10">
            <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              กำไรจากคนนี้
            </div>
            <div className="num mt-0.5 text-base font-extrabold text-emerald-700 dark:text-emerald-300">
              +{formatBaht(customer.totalEarnedInterest)}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-800/70">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              ปิดยอด / ต่อดอก
            </div>
            <div className="num mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">
              {customer.completedCount} / {customer.totalRenewals}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-800/70">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              ประวัติส่งช้า
            </div>
            <div className="num mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">
              {customer.lateCount} ครั้ง
            </div>
          </div>
        </div>

        {/* สัญญาที่กำลังกู้อยู่ตอนนี้ */}
        {customer.activeLoans.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-bold text-slate-500 dark:text-slate-400">
              กำลังกู้อยู่ ({customer.activeLoans.length} สัญญา)
            </div>
            <div className="space-y-2">
              {customer.activeLoans.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectLoan(l);
                  }}
                  className="flex w-full items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3 text-left dark:border-emerald-500/30 dark:bg-emerald-500/10"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="num text-xs font-bold text-slate-500">{l.id}</span>
                      <LoanStatusBadge loan={l} />
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                      ยืม {formatThaiShortDate(l.borrowDate)} → ครบ {formatThaiShortDate(l.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-base font-extrabold text-slate-900 dark:text-white">
                      {formatBaht(l.totalExpected)}
                    </div>
                    <div className="num text-[11px] text-slate-500">
                      ต้น {formatBaht(l.principal)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ประวัติย้อนหลัง */}
        {customer.historyLoans.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-bold text-slate-500 dark:text-slate-400">
              ประวัติที่ผ่านมา ({customer.historyLoans.length} รายการ)
            </div>
            <div className="space-y-1.5">
              {customer.historyLoans.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectLoan(l);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200/75 bg-white px-3 py-2.5 text-left hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="num text-xs font-semibold text-slate-400">{l.id}</span>
                      <LoanStatusBadge loan={l} />
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {formatThaiShortDate(l.borrowDate)} →{' '}
                      {formatThaiShortDate(l.actualDate || l.dueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="num text-sm font-bold text-slate-900 dark:text-white">
                      ต้น {formatBaht(l.principal)}
                    </div>
                    {l.paidInterest > 0 && (
                      <div className="num text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        ดอก +{formatBaht(l.paidInterest)}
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
