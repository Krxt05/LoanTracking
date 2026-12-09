// ─────────────────────────────────────────────────────────────
// components/modals/NewLoanSheet.tsx — ฟอร์มปล่อยกู้ใหม่ (เรียบ คม ปุ่มใหญ่กดนิ้วเดียว)
// ─────────────────────────────────────────────────────────────
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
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
  onCreate: (input: { name: string; principal: number; borrowDate: Date; dueDate: Date; daysBorrowed: number; interestRate: number; note?: string }) => Promise<boolean>;
}

export function NewLoanSheet({ open, prefill, customers, availableCash, isSubmitting, onClose, onCreate }: NewLoanSheetProps) {
  const [name, setName] = useState('');
  const [principalStr, setPrincipalStr] = useState('1000');
  const [daysBorrowed, setDaysBorrowed] = useState(7);
  const [interestRate, setInterestRate] = useState(35);
  const [borrowDate, setBorrowDate] = useState<Date>(() => startOfDay(new Date()));
  const [note, setNote] = useState('');
  const [showCustomTerm, setShowCustomTerm] = useState(false);
  const [localBusy, setLocalBusy] = useState(false);
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (!open) {
      submitLockRef.current = false;
      setLocalBusy(false);
      return;
    }
    const initDays = prefill?.daysBorrowed || 7;
    setName(prefill?.name || '');
    setPrincipalStr(String(prefill?.principal || 1000));
    setDaysBorrowed(initDays);
    setInterestRate(getStandardRateForDays(initDays));
    setBorrowDate(startOfDay(new Date()));
    setNote('');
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

  const busy = isSubmitting || localBusy;
  const canSubmit = name.trim().length > 0 && principal > 0 && !busy;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || submitLockRef.current) return;
    submitLockRef.current = true;
    setLocalBusy(true);
    try {
      const ok = await onCreate({
        name: name.trim(),
        principal,
        borrowDate,
        dueDate,
        daysBorrowed,
        interestRate,
        note: note.trim() || undefined,
      });
      if (ok) onClose();
    } finally {
      submitLockRef.current = false;
      setLocalBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      subtitle={`เงินสดในบัญชี ${formatBaht(availableCash)}`}
      title="ปล่อยกู้รายการใหม่"
      footer={
        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleSubmit}
          className="flex h-12 w-full items-center justify-center rounded-xl bg-zinc-950 text-sm font-bold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          {busy
            ? 'กำลังบันทึก…'
            : name.trim()
              ? `บันทึกปล่อยกู้ ${name.trim()} · ${formatBaht(principal)}`
              : 'กรอกชื่อผู้กู้เพื่อบันทึก'}
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 1. ผู้กู้ */}
        <div>
          <label htmlFor="new-loan-name" className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            ผู้กู้
          </label>
          <input
            id="new-loan-name"
            type="text"
            required
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ชื่อเล่น หรือชื่อเฟซบุ๊ก…"
            className="h-11 w-full rounded-xl border border-hairline bg-elevated px-3.5 text-base font-semibold text-zinc-950 outline-none focus:border-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-300"
          />

          {autocompleteMatches.length > 0 && (
            <div className="mt-1.5 divide-y divide-hairline overflow-hidden rounded-xl border border-hairline bg-elevated shadow-md">
              {autocompleteMatches.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => selectCustomer(c)}
                  className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-subtle"
                >
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{c.name}</span>
                  <span
                    className={cn(
                      'num text-xs',
                      c.hasScam ? 'font-semibold text-red-600 dark:text-red-400' : 'text-zinc-400'
                    )}
                  >
                    {c.hasScam ? 'เคยบิด' : `${formatBaht(c.lastPrincipal)} · ${c.lastDaysBorrowed}ว`}
                  </span>
                </button>
              ))}
            </div>
          )}

          {matchedCustomer?.hasScam && (
            <div className="mt-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:bg-red-500/16 dark:text-red-300">
              คำเตือน: ลูกค้ารายนี้มีประวัติโดนบิด {formatBaht(matchedCustomer.scamPrincipal)}
            </div>
          )}
          {matchedCustomer && !matchedCustomer.hasScam && matchedCustomer.activeLoans.length > 0 && (
            <div className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              กำลังกู้อยู่แล้ว {matchedCustomer.activeLoans.length} สัญญา (ต้น{' '}
              <span className="num font-semibold">{formatBaht(matchedCustomer.activePrincipal)}</span>)
            </div>
          )}

          {!name.trim() && quickCustomers.length > 0 && (
            <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
              {quickCustomers.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => selectCustomer(c)}
                  className="h-9 shrink-0 rounded-lg border border-hairline bg-subtle/80 px-3 text-xs font-semibold text-zinc-700 hover:bg-subtle dark:text-zinc-200"
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2. เงินต้น */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor="new-loan-principal" className="font-semibold text-zinc-600 dark:text-zinc-400">
              เงินต้น (บาท)
            </label>
            {principal > availableCash && availableCash > 0 && (
              <span className="num font-medium text-amber-700 dark:text-amber-400">
                เกินเงินในบัญชี ({formatBaht(availableCash)})
              </span>
            )}
          </div>

          <div className="flex h-12 items-center rounded-xl border border-hairline bg-elevated px-3.5 focus-within:border-zinc-900 dark:focus-within:border-zinc-300">
            <span className="text-lg font-medium text-zinc-400">฿</span>
            <input
              id="new-loan-principal"
              type="number"
              inputMode="numeric"
              min="100"
              step="100"
              required
              value={principalStr}
              onChange={(e) => setPrincipalStr(e.target.value)}
              className="num ml-2 w-full bg-transparent text-2xl font-bold text-zinc-950 outline-none dark:text-zinc-50"
            />
          </div>

          <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            {PRINCIPAL_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setPrincipalStr(String(amt))}
                className={cn(
                  'num h-10 rounded-xl text-xs font-semibold transition-colors',
                  principal === amt
                    ? 'bg-zinc-950 font-bold text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border border-hairline bg-surface text-zinc-700 hover:bg-subtle dark:text-zinc-200'
                )}
              >
                {amt.toLocaleString('th-TH')}
              </button>
            ))}
          </div>
        </div>

        {/* 3. ระยะเวลาและสูตรดอกเบี้ย */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-600 dark:text-zinc-400">ระยะเวลาสัญญา</span>
            <button
              type="button"
              onClick={() => setShowCustomTerm((v) => !v)}
              className="flex min-h-[28px] items-center gap-1 font-semibold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <span>กำหนดเอง / หมายเหตุ</span>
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
                    'rounded-xl border px-3 py-3 text-left transition-colors',
                    active
                      ? 'border-zinc-950 bg-zinc-950 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                      : 'border-hairline bg-surface text-zinc-900 hover:bg-subtle dark:text-zinc-100'
                  )}
                >
                  <div className="text-sm font-bold">{plan.label}</div>
                  <div
                    className={cn(
                      'num mt-0.5 text-xs font-medium',
                      active ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500 dark:text-zinc-400'
                    )}
                  >
                    {plan.rate}% · +{formatBaht(calculateInterest(principal, plan.rate))}
                  </div>
                </button>
              );
            })}
          </div>

          {showCustomTerm && (
            <div className="mt-2.5 space-y-2.5 rounded-xl border border-hairline bg-subtle/60 p-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400">จำนวนวัน</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="90"
                    value={daysBorrowed}
                    onChange={(e) => selectDays(Number(e.target.value) || 1)}
                    className="num h-10 w-full rounded-lg border border-hairline bg-elevated px-3 text-base font-semibold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400">ดอกเบี้ย (%)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="1"
                    value={interestRate}
                    onChange={(e) => setInterestRate(Math.max(0, Number(e.target.value) || 0))}
                    className="num h-10 w-full rounded-lg border border-hairline bg-elevated px-3 text-base font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400">หมายเหตุ (ไม่บังคับ)</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="บันทึกเพิ่มเติมของสัญญานี้…"
                  className="h-10 w-full rounded-lg border border-hairline bg-elevated px-3 text-base text-zinc-900 outline-none dark:text-zinc-100"
                />
              </div>
            </div>
          )}
        </div>

        {/* 4. วันที่ */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="new-loan-borrow-date" className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              วันยืม
            </label>
            <input
              id="new-loan-borrow-date"
              type="date"
              value={formatToInputDate(borrowDate)}
              onChange={(e) => {
                const parsed = parseInputDate(e.target.value);
                if (parsed) setBorrowDate(parsed);
              }}
              className="num h-11 w-full rounded-xl border border-hairline bg-elevated px-3 text-sm font-medium text-zinc-950 dark:text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="new-loan-due-date" className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              วันครบ (ก่อน 16:00)
            </label>
            <input
              id="new-loan-due-date"
              type="date"
              value={formatToInputDate(dueDate)}
              onChange={(e) => {
                const parsed = parseInputDate(e.target.value);
                if (parsed) selectDays(Math.max(1, diffCalendarDays(parsed, borrowDate)));
              }}
              className="num h-11 w-full rounded-xl border border-hairline bg-elevated px-3 text-sm font-medium text-zinc-950 dark:text-zinc-100"
            />
          </div>
        </div>

        {/* 5. สรุปสัญญา */}
        <div className="grid grid-cols-3 divide-x divide-hairline border-t border-hairline pt-3.5 text-xs">
          <div className="pr-2">
            <div className="text-zinc-500 dark:text-zinc-400">โอนออก</div>
            <div className="num mt-0.5 text-base font-bold text-zinc-950 dark:text-zinc-50">
              {formatBaht(principal)}
            </div>
          </div>
          <div className="px-3">
            <div className="text-zinc-500 dark:text-zinc-400">รับคืนรวม</div>
            <div className="num mt-0.5 text-base font-bold text-emerald-700 dark:text-emerald-400">
              {formatBaht(totalReturn)}
            </div>
          </div>
          <div className="pl-3">
            <div className="text-zinc-500 dark:text-zinc-400">กำหนดคืน</div>
            <div className="mt-0.5 text-sm font-bold text-zinc-950 dark:text-zinc-50">
              {formatThaiShortDate(dueDate, true)}
            </div>
          </div>
        </div>
      </form>
    </BottomSheet>
  );
}

export default NewLoanSheet;
