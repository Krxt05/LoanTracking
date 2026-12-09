// ─────────────────────────────────────────────────────────────
// pages/LoansPage.tsx — สมุดทะเบียนลูกหนี้ (Desktop = Data Table แบบ Stripe / Mobile = Clean Ledger)
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { Search, Send, X } from 'lucide-react';
import type {
  CustomerSummary,
  LoanFilterTab,
  LoanRecord,
  LoanSortBy,
} from '../types/loan';
import { cn, formatBaht, formatThaiShortDate, parseSheetDate } from '../lib/format';
import { isLoanActive } from '../lib/loanCalc';
import { CustomerCard } from '../components/loans/CustomerCard';
import { LoanRowCard } from '../components/loans/LoanRowCard';
import { LoanStatusBadge } from '../components/ui/StatusBadge';

interface LoansPageProps {
  loans: LoanRecord[];
  customers: CustomerSummary[];
  initialFilter?: LoanFilterTab;
  onSelectLoan: (loan: LoanRecord) => void;
  onRemindLoan: (loan: LoanRecord) => void;
  onSelectCustomer: (customer: CustomerSummary) => void;
  onQuickLendCustomer: (customer: CustomerSummary) => void;
}

export function LoansPage({
  loans,
  customers,
  initialFilter = 'active',
  onSelectLoan,
  onRemindLoan,
  onSelectCustomer,
  onQuickLendCustomer,
}: LoansPageProps) {
  const [filter, setFilter] = useState<LoanFilterTab>(initialFilter);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<LoanSortBy>('due-asc');

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const counts = useMemo(
    () => ({
      active: loans.filter(isLoanActive).length,
      customers: customers.length,
      renewed: loans.filter((l) => l.isRenewed).length,
      paid: loans.filter((l) => l.isPaid).length,
      defaulted: loans.filter((l) => l.isScam).length,
      withdrawn: loans.filter((l) => l.isWithdrawn).length,
    }),
    [loans, customers]
  );

  const filteredLoans = useMemo(() => {
    if (filter === 'customers') return [];
    let list = loans.filter((l) => {
      if (filter === 'active') return isLoanActive(l);
      if (filter === 'renewed') return l.isRenewed;
      if (filter === 'paid') return l.isPaid;
      if (filter === 'defaulted') return l.isScam;
      if (filter === 'withdrawn') return l.isWithdrawn;
      return true;
    });

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (l) => l.name.toLowerCase().includes(q) || l.id.toLowerCase().includes(q)
      );
    }

    const cloned = [...list];
    switch (sortBy) {
      case 'due-asc':
        return cloned.sort((a, b) => {
          const da = parseSheetDate(a.dueDate)?.getTime() ?? Infinity;
          const db = parseSheetDate(b.dueDate)?.getTime() ?? Infinity;
          return da - db;
        });
      case 'overdue-desc':
        return cloned.sort((a, b) => b.daysLate - a.daysLate || b.principal - a.principal);
      case 'amount-desc':
        return cloned.sort((a, b) => b.principal - a.principal);
      case 'name':
        return cloned.sort((a, b) => a.name.localeCompare(b.name, 'th'));
      case 'latest':
      default:
        return cloned.reverse();
    }
  }, [loans, filter, query, sortBy]);

  const filteredCustomers = useMemo(() => {
    if (filter !== 'customers') return [];
    const q = query.trim().toLowerCase();
    const base = q
      ? customers.filter((c) => c.name.toLowerCase().includes(q))
      : customers;

    if (sortBy === 'amount-desc') {
      return [...base].sort((a, b) => b.totalEarnedInterest - a.totalEarnedInterest);
    }
    if (sortBy === 'name') {
      return [...base].sort((a, b) => a.name.localeCompare(b.name, 'th'));
    }
    return base;
  }, [customers, filter, query, sortBy]);

  const filterTabs: { id: LoanFilterTab; label: string; count: number }[] = [
    { id: 'active', label: 'กำลังกู้', count: counts.active },
    { id: 'customers', label: 'รายคน', count: counts.customers },
    { id: 'renewed', label: 'ต่อดอก', count: counts.renewed },
    { id: 'paid', label: 'ชำระแล้ว', count: counts.paid },
    { id: 'defaulted', label: 'โดนบิด', count: counts.defaulted },
    { id: 'withdrawn', label: 'เบิกออก', count: counts.withdrawn },
  ];

  const totalFilteredPrincipal = filteredLoans.reduce((s, l) => s + l.principal, 0);

  return (
    <div className="space-y-4">
      {/* แถบตัวกรองแบบ Underline Tab (สไตล์ Linear / Stripe) */}
      <div className="no-scrollbar flex items-center gap-5 overflow-x-auto border-b border-zinc-200 dark:border-zinc-800">
        {filterTabs.map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={cn(
                'relative flex shrink-0 items-center gap-1.5 pb-3 text-sm transition-colors',
                active
                  ? 'font-semibold text-zinc-950 dark:text-zinc-50'
                  : 'font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              )}
            >
              <span>{t.label}</span>
              <span className="num text-xs text-zinc-400 dark:text-zinc-500">{t.count}</span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-zinc-950 dark:bg-zinc-100" />
              )}
            </button>
          );
        })}
      </div>

      {/* ค้นหา + เรียงลำดับ + สรุปยอด */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-1 items-center gap-2 sm:max-w-md">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400 stroke-[1.75]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อ หรือรหัส L050…"
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white pr-8 pl-9 text-sm text-zinc-950 outline-none focus:border-zinc-900 dark:border-zinc-800 dark:bg-[#141414] dark:text-zinc-100 dark:focus:border-zinc-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute top-1/2 right-2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 hover:text-zinc-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as LoanSortBy)}
            aria-label="เรียงลำดับ"
            className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 outline-none dark:border-zinc-800 dark:bg-[#141414] dark:text-zinc-300"
          >
            <option value="due-asc">ใกล้ครบก่อน</option>
            <option value="overdue-desc">ค้างนานสุด</option>
            <option value="amount-desc">ยอดมากสุด</option>
            <option value="latest">บันทึกล่าสุด</option>
            <option value="name">ชื่อ ก-ฮ</option>
          </select>
        </div>

        {filter !== 'customers' && filteredLoans.length > 0 && (
          <div className="num text-xs text-zinc-500 dark:text-zinc-400">
            {filteredLoans.length} รายการ · ต้นรวม{' '}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {formatBaht(totalFilteredPrincipal)}
            </span>
          </div>
        )}
      </div>

      {/* แสดงผล: หมวดรายคน vs หมวดสัญญา */}
      {filter === 'customers' ? (
        <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#141414]">
          {filteredCustomers.map((customer) => (
            <CustomerCard
              key={customer.name}
              customer={customer}
              onSelect={onSelectCustomer}
              onQuickLend={onQuickLendCustomer}
            />
          ))}
          {filteredCustomers.length === 0 && (
            <div className="py-12 text-center text-xs text-zinc-400">
              ไม่พบรายชื่อลูกค้าที่ค้นหา
            </div>
          )}
        </div>
      ) : (
        <>
          {/* มือถือ: รายการแบบ Ledger ต่อเนื่อง */}
          <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white md:hidden dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#141414]">
            {filteredLoans.map((loan) => (
              <LoanRowCard
                key={loan.id}
                loan={loan}
                onSelect={onSelectLoan}
                onRemind={onRemindLoan}
              />
            ))}
            {filteredLoans.length === 0 && (
              <div className="py-12 text-center text-xs text-zinc-400">
                ไม่มีรายการในหมวดหมู่นี้
              </div>
            )}
          </div>

          {/* จอใหญ่ Desktop: ตารางข้อมูลความหนาแน่นสูงสไตล์ Stripe Dashboard */}
          <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white md:block dark:border-zinc-800 dark:bg-[#141414]">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/70 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
                  <th className="py-2.5 pr-3 pl-4 font-medium">รหัส</th>
                  <th className="px-3 py-2.5 font-medium">ผู้กู้</th>
                  <th className="px-3 py-2.5 font-medium">สถานะ</th>
                  <th className="px-3 py-2.5 text-right font-medium">เงินต้น</th>
                  <th className="px-3 py-2.5 text-right font-medium">ดอกเบี้ย</th>
                  <th className="px-3 py-2.5 text-right font-medium">กำหนดชำระ</th>
                  <th className="px-3 py-2.5 text-right font-medium">ยอดรวม</th>
                  <th className="py-2.5 pr-4 pl-3 text-right font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 text-sm dark:divide-zinc-800/80">
                {filteredLoans.map((loan) => {
                  const active = isLoanActive(loan);
                  const displayTotal =
                    loan.isScam || loan.isWithdrawn
                      ? loan.principal
                      : loan.isPaid || loan.isRenewed
                        ? loan.paidAmount || loan.totalExpected
                        : loan.totalExpected;
                  return (
                    <tr
                      key={loan.id}
                      onClick={() => onSelectLoan(loan)}
                      className="cursor-pointer transition-colors hover:bg-zinc-50/90 dark:hover:bg-white/[0.025]"
                    >
                      <td className="num py-3 pr-3 pl-4 text-xs text-zinc-400">{loan.id}</td>
                      <td className="px-3 py-3 font-medium text-zinc-950 dark:text-zinc-100">
                        {loan.name}
                        {loan.historicalRenewalCount > 0 && active && (
                          <span className="ml-2 text-xs font-normal text-zinc-400">
                            ต่อ {loan.historicalRenewalCount}x
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <LoanStatusBadge loan={loan} />
                      </td>
                      <td className="num px-3 py-3 text-right text-zinc-700 dark:text-zinc-300">
                        {formatBaht(loan.principal)}
                      </td>
                      <td className="num px-3 py-3 text-right text-emerald-700 dark:text-emerald-400">
                        {loan.isWithdrawn || loan.isScam
                          ? '—'
                          : `+${formatBaht(loan.expectedInterest)}`}
                      </td>
                      <td
                        className={cn(
                          'num px-3 py-3 text-right text-xs',
                          loan.isOverdue
                            ? 'font-medium text-red-600 dark:text-red-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        )}
                      >
                        {loan.isWithdrawn
                          ? formatThaiShortDate(loan.borrowDate)
                          : formatThaiShortDate(loan.dueDate)}
                      </td>
                      <td className="num px-3 py-3 text-right font-semibold text-zinc-950 dark:text-zinc-50">
                        {formatBaht(displayTotal)}
                      </td>
                      <td className="py-3 pr-4 pl-3 text-right">
                        {active && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemindLoan(loan);
                            }}
                            aria-label={`ทวง ${loan.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
                          >
                            <Send className="h-3.5 w-3.5 stroke-[1.75]" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredLoans.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-14 text-center text-xs text-zinc-400">
                      ไม่มีรายการในหมวดหมู่นี้
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
