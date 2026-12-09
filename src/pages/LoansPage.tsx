// ─────────────────────────────────────────────────────────────
// pages/LoansPage.tsx — หน้า "ลูกหนี้": ทะเบียนสัญญากู้ทั้งหมด & สมุดประวัติรายคน
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type {
  CustomerSummary,
  LoanFilterTab,
  LoanRecord,
  LoanSortBy,
} from '../types/loan';
import { cn, formatBaht, parseSheetDate } from '../lib/format';
import { isLoanActive } from '../lib/loanCalc';
import { CustomerCard } from '../components/loans/CustomerCard';
import { LoanRowCard } from '../components/loans/LoanRowCard';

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
    { id: 'withdrawn', label: 'เบิกเงิน', count: counts.withdrawn },
  ];

  const totalFilteredPrincipal = filteredLoans.reduce((s, l) => s + l.principal, 0);

  return (
    <div className="space-y-3.5">
      {/* ช่องค้นหา + เรียงลำดับ */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาชื่อผู้กู้ หรือรหัส L050…"
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-9 pl-10 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-[#131a26] dark:text-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="ล้างคำค้นหา"
              className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as LoanSortBy)}
          aria-label="เรียงลำดับรายการ"
          className="rounded-2xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 outline-none dark:border-slate-800 dark:bg-[#131a26] dark:text-slate-200"
        >
          <option value="due-asc">ใกล้ครบก่อน</option>
          <option value="overdue-desc">ค้างนานสุด</option>
          <option value="amount-desc">ยอดมากสุด</option>
          <option value="latest">บันทึกล่าสุด</option>
          <option value="name">ชื่อ ก-ฮ</option>
        </select>
      </div>

      {/* แถบตัวกรอง */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {filterTabs.map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors',
                active
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#131a26] dark:text-slate-300'
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  'num rounded-full px-1.5 py-0.2 text-[10px]',
                  active
                    ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                )}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* แถบสรุปยอดรวมของหมวดที่เลือก */}
      {filter !== 'customers' && filteredLoans.length > 0 && (
        <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
          <span>แสดง {filteredLoans.length} รายการ</span>
          <span className="num font-bold text-slate-700 dark:text-slate-200">
            ยอดต้นรวม {formatBaht(totalFilteredPrincipal)}
          </span>
        </div>
      )}

      {/* รายการผลลัพธ์ */}
      {filter === 'customers' ? (
        <div className="space-y-2">
          {filteredCustomers.map((customer) => (
            <CustomerCard
              key={customer.name}
              customer={customer}
              onSelect={onSelectCustomer}
              onQuickLend={onQuickLendCustomer}
            />
          ))}
          {filteredCustomers.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-400">
              ไม่พบรายชื่อลูกค้าที่ค้นหา
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filteredLoans.map((loan) => (
            <LoanRowCard
              key={loan.id}
              loan={loan}
              onSelect={onSelectLoan}
              onRemind={onRemindLoan}
            />
          ))}
          {filteredLoans.length === 0 && (
            <div className="py-12 text-center text-xs text-slate-400">
              ไม่มีรายการในหมวดหมู่นี้
            </div>
          )}
        </div>
      )}
    </div>
  );
}
