// ─────────────────────────────────────────────────────────────
// pages/LoansPage.tsx — สมุดทะเบียนลูกหนี้ (Desktop = Data Table แบบ Stripe / Mobile = Hairline Ledger)
// ─────────────────────────────────────────────────────────────
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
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
  const deferredQuery = useDeferredValue(query);
  const [sortBy, setSortBy] = useState<LoanSortBy>('due-asc');

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const counts = useMemo(() => {
    let active = 0;
    let renewed = 0;
    let paid = 0;
    let defaulted = 0;
    let withdrawn = 0;
    for (const l of loans) {
      if (l.isWithdrawn) withdrawn += 1;
      else if (l.isScam) defaulted += 1;
      else if (l.isPaid) paid += 1;
      else if (l.isRenewed) renewed += 1;
      else active += 1;
    }
    return {
      active,
      customers: customers.length,
      renewed,
      paid,
      defaulted,
      withdrawn,
    };
  }, [loans, customers.length]);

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

    const q = deferredQuery.trim().toLowerCase();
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
  }, [loans, filter, deferredQuery, sortBy]);

  const filteredCustomers = useMemo(() => {
    if (filter !== 'customers') return [];
    const q = deferredQuery.trim().toLowerCase();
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
  }, [customers, filter, deferredQuery, sortBy]);

  const filterTabs: { id: LoanFilterTab; label: string; count: number }[] = [
    { id: 'active', label: 'กำลังกู้', count: counts.active },
    { id: 'customers', label: 'รายคน', count: counts.customers },
    { id: 'renewed', label: 'ต่อดอก', count: counts.renewed },
    { id: 'paid', label: 'ชำระแล้ว', count: counts.paid },
    { id: 'defaulted', label: 'โดนบิด', count: counts.defaulted },
    { id: 'withdrawn', label: 'เบิกออก', count: counts.withdrawn },
  ];

  const filterSummary = useMemo(() => {
    if (filter === 'customers' || filteredLoans.length === 0) return null;
    if (filter === 'renewed') {
      const totalInterest = filteredLoans.reduce((s, l) => s + (l.paidInterest || l.expectedInterest), 0);
      return { label: 'รับดอกต่อรวม', amount: `+${formatBaht(totalInterest)}`, tone: 'emerald' as const };
    }
    if (filter === 'withdrawn') {
      const totalWithdrawn = filteredLoans.reduce((s, l) => s + l.principal, 0);
      return { label: 'ยอดเบิกรวม', amount: formatBaht(totalWithdrawn), tone: 'neutral' as const };
    }
    if (filter === 'defaulted') {
      const totalScam = filteredLoans.reduce((s, l) => s + l.principal, 0);
      return { label: 'ต้นโดนบิดรวม', amount: formatBaht(totalScam), tone: 'rose' as const };
    }
    const totalPrincipal = filteredLoans.reduce((s, l) => s + l.principal, 0);
    return { label: 'ต้นรวม', amount: formatBaht(totalPrincipal), tone: 'neutral' as const };
  }, [filter, filteredLoans]);

  return (
    <div className="space-y-4">
      {/* แถบตัวกรองแบบ Underline Tab กดง่ายบนมือถือ (สูง >= 44px) */}
      <div className="no-scrollbar flex items-center gap-5 overflow-x-auto border-b border-hairline">
        {filterTabs.map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={cn(
                'relative flex min-h-[44px] shrink-0 items-center gap-1.5 pt-1 pb-3 text-sm transition-colors',
                active
                  ? 'font-bold text-zinc-950 dark:text-zinc-50'
                  : 'font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  'num text-xs',
                  active
                    ? 'font-semibold text-zinc-700 dark:text-zinc-300'
                    : 'text-zinc-400 dark:text-zinc-500'
                )}
              >
                {t.count}
              </span>
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-zinc-950 dark:bg-zinc-100" />
              )}
            </button>
          );
        })}
      </div>

      {/* ค้นหา + เรียงลำดับ + สรุปยอด (สูง 44px บนมือถือ) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-1 items-center gap-2 sm:max-w-md">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400 stroke-[1.8]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาชื่อ หรือรหัส L050…"
              className="h-11 w-full rounded-xl border border-hairline bg-surface pr-9 pl-10 text-base text-zinc-950 outline-none focus:border-zinc-900 md:h-10 md:text-sm dark:text-zinc-100 dark:focus:border-zinc-300"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:bg-subtle hover:text-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as LoanSortBy)}
            aria-label="เรียงลำดับ"
            className="h-11 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-zinc-700 outline-none focus:border-zinc-900 md:h-10 dark:text-zinc-200 dark:focus:border-zinc-300"
          >
            <option value="due-asc">ใกล้ครบก่อน</option>
            <option value="overdue-desc">ค้างนานสุด</option>
            <option value="amount-desc">ยอดมากสุด</option>
            <option value="latest">บันทึกล่าสุด</option>
            <option value="name">ชื่อ ก-ฮ</option>
          </select>
        </div>

        {filterSummary && (
          <div className="num text-xs text-zinc-500 dark:text-zinc-400">
            {filteredLoans.length} รายการ · {filterSummary.label}{' '}
            <span
              className={cn(
                'font-bold',
                filterSummary.tone === 'emerald'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : filterSummary.tone === 'rose'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-zinc-950 dark:text-zinc-100'
              )}
            >
              {filterSummary.amount}
            </span>
          </div>
        )}
      </div>

      {/* แสดงผล: หมวดรายคน vs หมวดสัญญา */}
      {filter === 'customers' ? (
        <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface">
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
          {/* มือถือ: รายการแบบ Hairline Ledger ต่อเนื่อง */}
          <div className="divide-y divide-hairline overflow-hidden rounded-2xl border border-hairline bg-surface md:hidden">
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
          <div className="hidden overflow-hidden rounded-2xl border border-hairline bg-surface md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-hairline bg-subtle/60 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <th className="py-3 pr-3 pl-4 font-semibold">รหัส</th>
                  <th className="px-3 py-3 font-semibold">ผู้กู้</th>
                  <th className="px-3 py-3 font-semibold">สถานะ</th>
                  <th className="px-3 py-3 text-right font-semibold">เงินต้น</th>
                  <th className="px-3 py-3 text-right font-semibold">ดอกเบี้ย</th>
                  <th className="px-3 py-3 text-right font-semibold">กำหนดชำระ</th>
                  <th className="px-3 py-3 text-right font-semibold">ยอดรวม</th>
                  <th className="py-3 pr-4 pl-3 text-right font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-sm">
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
                      <td className="num py-3.5 pr-3 pl-4 text-xs text-zinc-400">{loan.id}</td>
                      <td className="px-3 py-3.5 font-semibold text-zinc-950 dark:text-zinc-100">
                        {loan.name}
                        {loan.historicalRenewalCount > 0 && active && (
                          <span className="ml-2 text-xs font-normal text-zinc-400">
                            ต่อ {loan.historicalRenewalCount}x
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        <LoanStatusBadge loan={loan} />
                      </td>
                      <td className="num px-3 py-3.5 text-right text-zinc-700 dark:text-zinc-300">
                        {formatBaht(loan.principal)}
                      </td>
                      <td className="num px-3 py-3.5 text-right font-medium text-emerald-700 dark:text-emerald-400">
                        {loan.isWithdrawn || loan.isScam
                          ? '—'
                          : `+${formatBaht(loan.expectedInterest)}`}
                      </td>
                      <td
                        className={cn(
                          'num px-3 py-3.5 text-right text-xs',
                          loan.isOverdue
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        )}
                      >
                        {loan.isWithdrawn
                          ? formatThaiShortDate(loan.borrowDate)
                          : formatThaiShortDate(loan.dueDate)}
                      </td>
                      <td
                        className={cn(
                          'num px-3 py-3.5 text-right font-bold',
                          loan.isScam
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-zinc-950 dark:text-zinc-50'
                        )}
                      >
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
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-surface text-zinc-500 hover:bg-subtle hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                          >
                            <Send className="h-3.5 w-3.5 stroke-[1.8]" />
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

export default LoansPage;
