// ─────────────────────────────────────────────────────────────
// components/modals/NewLoanSheet.tsx — สร้างรายการปล่อยกู้ใหม่ใน 5 วินาทีด้วยนิ้วเดียว
// สูตรมาตรฐาน: 3 วัน (15%) / 5 วัน (25%) / 7 วัน (35%) + ปุ่มลัดลูกค้าเก่า
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, Plus } from 'lucide-react';
import type { CustomerSummary } from '../../types/loan';
import {
  addDays,
  cn,
  diffCalendarDays,
  formatBaht,
  formatThaiShortDate,
  formatToInputDate,
  parseInputDate,
  startOfDay,
} from '../../lib/format';
import {
  PRINCIPAL_PRESETS,
  STANDARD_LOAN_PLANS,
  calculateInterest,
  getStandardRateForDays,
} from '../../lib/loanCalc';
import { BottomSheet } from '../ui/BottomSheet';

export interface NewLoanPrefill {
  name?: string;
  principal?: number;
  daysBorrowed?: number;
}

interface NewLoanSheetProps {
  open: boolean;
  prefill?: NewLoanPrefill | null;
  customers: CustomerSummary[];
  availableCash: number;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    principal: number;
    borrowDate: Date;
    dueDate: Date;
    daysBorrowed: number;
    interestRate: number;
    note?: string;
  }) => Promise<boolean>;
}

export function NewLoanSheet({
  open,
  prefill,
  customers,
  availableCash,
  isSubmitting,
  onClose,
  onCreate,
}: NewLoanSheetProps) {
  const [name, setName] = useState('');
  const [principalStr, setPrincipalStr] = useState('1000');
  const [daysBorrowed, setDaysBorrowed] = useState(7);
  const [interestRate, setInterestRate] = useState(35);
  const [borrowDate, setBorrowDate] = useState<Date>(() => startOfDay(new Date()));
  const [showCustomTerm, setShowCustomTerm] = useState(false);

  useEffect(() => {
    if (!open) return;
    const initDays = prefill?.daysBorrowed || 7;
    setName(prefill?.name || '');
    setPrincipalStr(String(prefill?.principal || 1000));
    setDaysBorrowed(initDays);
    setInterestRate(getStandardRateForDays(initDays));
    setBorrowDate(startOfDay(new Date()));
    setShowCustomTerm(![3, 5, 7].includes(initDays));
  }, [open, prefill]);

  const principal = Math.max(0, Number(principalStr) || 0);
  const dueDate = useMemo(() => addDays(borrowDate, daysBorrowed), [borrowDate, daysBorrowed]);
  const expectedInterest = calculateInterest(principal, interestRate);
  const totalReturn = principal + expectedInterest;

  const quickCustomers = useMemo(
    () => customers.filter((c) => !c.hasScam).slice(0, 8),
    [customers]
  );

  const autocompleteMatches = useMemo(() => {
    const q = name.trim().toLowerCase();
    if (!q) return [];
    return customers
      .filter((c) => c.name.toLowerCase().includes(q) && c.name.toLowerCase() !== q)
      .slice(0, 5);
  }, [customers, name]);

  const matchedCustomer = useMemo(
    () => customers.find((c) => c.name.toLowerCase() === name.trim().toLowerCase()),
    [customers, name]
  );

  const selectCustomer = (c: CustomerSummary) => {
    setName(c.name);
    if (c.lastPrincipal >= 300) setPrincipalStr(String(c.lastPrincipal));
    if (c.lastDaysBorrowed > 0) {
      setDaysBorrowed(c.lastDaysBorrowed);
      setInterestRate(getStandardRateForDays(c.lastDaysBorrowed));
      setShowCustomTerm(![3, 5, 7].includes(c.lastDaysBorrowed));
    }
  };

  const selectDays = (d: number) => {
    const safeDays = Math.max(1, d);
    setDaysBorrowed(safeDays);
    setInterestRate(getStandardRateForDays(safeDays));
  };

  const canSubmit = name.trim().length > 0 && principal > 0 && !isSubmitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const ok = await onCreate({
      name: name.trim(),
      principal,
      borrowDate,
      dueDate,
      daysBorrowed,
      interestRate,
    });
    if (ok) onClose();
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      subtitle={`เงินสดพร้อมปล่อยในบัญชี ${formatBaht(availableCash)}`}
      title="ปล่อยกู้รายการใหม่"
      footer={
        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-extrabold text-white shadow-md shadow-emerald-600/25 hover:bg-emerald-500 disabled:opacity-45 dark:bg-emerald-500 dark:text-slate-950"
        >
          <Plus className="h-5 w-5 stroke-[2.8]" />
          <span>
            {isSubmitting
              ? 'กำลังบันทึก…'
              : name.trim()
                ? `ปล่อยกู้ ${name.trim()} ${formatBaht(principal)}`
                : 'กรอกชื่อผู้กู้เพื่อบันทึก'}
          </span>
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 1. ชื่อผู้กู้ + ชิปเลือกลูกค้าเก่า */}
        <div>
          <label
            htmlFor="new-loan-name"
            className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            ชื่อผู้กู้ (Facebook / ชื่อเล่น)
          </label>
          <input
            id="new-loan-name"
            type="text"
            required
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="พิมพ์ชื่อ หรือแตะเลือกลูกค้าด้านล่าง…"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-base font-bold text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
          />

          {autocompleteMatches.length > 0 && (
            <div className="mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
              {autocompleteMatches.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => selectCustomer(c)}
                  className="flex w-full items-center justify-between border-b border-slate-100 px-3.5 py-2.5 text-left text-sm last:border-none hover:bg-slate-50 dark:border-slate-700/60 dark:hover:bg-slate-700/50"
                >
                  <span className="font-bold text-slate-900 dark:text-white">{c.name}</span>
                  <span className={cn('text-xs font-semibold', c.hasScam ? 'text-rose-600' : 'text-slate-500 dark:text-slate-400')}>
                    {c.hasScam ? '⚠ เคยบิด!' : `ล่าสุด ${formatBaht(c.lastPrincipal)} (${c.lastDaysBorrowed} วัน)`}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedCustomer?.hasScam && (
            <div className="mt-2 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>ระวัง! ลูกค้าคนนี้เคยมีประวัติโดนบิด {formatBaht(matchedCustomer.scamPrincipal)}</span>
            </div>
          )}
          {matchedCustomer && !matchedCustomer.hasScam && matchedCustomer.activeLoans.length > 0 && (
            <div className="mt-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              มีสัญญากำลังกู้อยู่แล้ว {matchedCustomer.activeLoans.length} รายการ (ต้นรวม {formatBaht(matchedCustomer.activePrincipal)})
            </div>
          )}

          {!name.trim() && quickCustomers.length > 0 && (
            <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1">
              {quickCustomers.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => selectCustomer(c)}
                  className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2. ยอดเงินต้น (500 – 5,000 บาท) */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="new-loan-principal" className="text-xs font-bold text-slate-600 dark:text-slate-300">
              ยอดเงินต้น (บาท)
            </label>
            {principal > availableCash && availableCash > 0 && (
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                เกินเงินสดในบัญชี ({formatBaht(availableCash)})
              </span>
            )}
          </div>

          <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-emerald-500 focus-within:bg-white dark:border-slate-700 dark:bg-slate-800/80">
            <span className="text-xl font-extrabold text-slate-400">฿</span>
            <input
              id="new-loan-principal"
              type="number"
              inputMode="numeric"
              min="100"
              step="100"
              required
              value={principalStr}
              onChange={(e) => setPrincipalStr(e.target.value)}
              className="num ml-2 w-full bg-transparent text-2xl font-extrabold text-slate-900 outline-none dark:text-white"
            />
          </div>

          <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            {PRINCIPAL_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setPrincipalStr(String(amt))}
                className={cn(
                  'num min-h-10 rounded-xl text-xs font-extrabold transition-colors',
                  principal === amt
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                )}
              >
                {amt.toLocaleString('th-TH')}
              </button>
            ))}
          </div>
        </div>

        {/* 3. เลือกระยะเวลา & สูตรดอกเบี้ยมาตรฐาน */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              ระยะเวลา & สูตรดอกเบี้ย
            </span>
            <button
              type="button"
              onClick={() => setShowCustomTerm((v) => !v)}
              className="flex items-center gap-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400"
            >
              <span>กำหนดเอง</span>
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showCustomTerm && 'rotate-180')} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {STANDARD_LOAN_PLANS.map((plan) => {
              const active = daysBorrowed === plan.days && interestRate === plan.rate;
              return (
                <button
                  key={plan.days}
                  type="button"
                  onClick={() => {
                    setDaysBorrowed(plan.days);
                    setInterestRate(plan.rate);
                  }}
                  className={cn(
                    'flex flex-col items-center rounded-2xl border p-3 text-center transition-all',
                    active
                      ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20 dark:border-emerald-400 dark:bg-emerald-500/15'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70'
                  )}
                >
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white">{plan.label}</span>
                  <span className="num text-xs font-bold text-emerald-600 dark:text-emerald-400">ดอก {plan.rate}%</span>
                  <span className="num mt-1 text-xs font-semibold text-slate-500 dark:text-slate-300">
                    +{formatBaht(calculateInterest(principal, plan.rate))}
                  </span>
                </button>
              );
            })}
          </div>

          {showCustomTerm && (
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">จำนวนวันยืม</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="90"
                  value={daysBorrowed}
                  onChange={(e) => selectDays(Number(e.target.value) || 1)}
                  className="num w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-500">อัตราดอกเบี้ย (%)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  value={interestRate}
                  onChange={(e) => setInterestRate(Math.max(0, Number(e.target.value) || 0))}
                  className="num w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          )}
        </div>

        {/* 4. วันยืม → วันครบกำหนด */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="new-loan-borrow-date" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              วันที่โอนให้ยืม
            </label>
            <input
              id="new-loan-borrow-date"
              type="date"
              value={formatToInputDate(borrowDate)}
              onChange={(e) => {
                const parsed = parseInputDate(e.target.value);
                if (parsed) setBorrowDate(parsed);
              }}
              className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="new-loan-due-date" className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              วันครบกำหนด (ก่อน 16:00)
            </label>
            <input
              id="new-loan-due-date"
              type="date"
              value={formatToInputDate(dueDate)}
              onChange={(e) => {
                const parsed = parseInputDate(e.target.value);
                if (parsed) selectDays(Math.max(1, diffCalendarDays(parsed, borrowDate)));
              }}
              className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        {/* 5. สรุปภาพรวมก่อนบันทึก */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3.5 text-center dark:border-emerald-500/25 dark:bg-emerald-500/10">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">โอนออก</div>
            <div className="num mt-0.5 text-base font-extrabold text-slate-900 dark:text-white">{formatBaht(principal)}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">รับคืนรวม</div>
            <div className="num mt-0.5 text-base font-extrabold text-emerald-700 dark:text-emerald-300">{formatBaht(totalReturn)}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">ครบกำหนด</div>
            <div className="mt-0.5 text-sm font-extrabold text-slate-900 dark:text-white">{formatThaiShortDate(dueDate, true)}</div>
          </div>
        </div>
      </form>
    </BottomSheet>
  );
}
