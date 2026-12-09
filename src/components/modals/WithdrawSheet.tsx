// ─────────────────────────────────────────────────────────────
// components/modals/WithdrawSheet.tsx — บันทึกการเบิกเงินออก (status: "เบิก")
// ─────────────────────────────────────────────────────────────
import React, { useEffect, useRef, useState } from 'react';
import {
  cn,
  formatBaht,
  formatToInputDate,
  parseInputDate,
  startOfDay,
} from '../../lib/format';
import { BottomSheet } from '../ui/BottomSheet';

interface WithdrawSheetProps {
  open: boolean;
  availableCash: number;
  safeWithdrawable: number;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: { amount: number; note: string; date: Date }) => Promise<boolean>;
}

const WITHDRAW_PRESETS = [500, 1000, 1500, 2000, 3000];
const NOTE_PRESETS = ['ตัดเก็บกำไร', 'ค่าใช้จ่ายส่วนตัว', 'เบิกสำรอง'];

export function WithdrawSheet({
  open,
  availableCash,
  safeWithdrawable,
  isSubmitting,
  onClose,
  onSubmit,
}: WithdrawSheetProps) {
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState<Date>(() => startOfDay(new Date()));
  const [localBusy, setLocalBusy] = useState(false);
  const submitLockRef = useRef(false);

  useEffect(() => {
    if (!open) {
      submitLockRef.current = false;
      setLocalBusy(false);
      return;
    }
    setAmountStr('');
    setNote('');
    setDate(startOfDay(new Date()));
  }, [open]);

  const busy = isSubmitting || localBusy;
  const amount = Math.max(0, Number(amountStr) || 0);
  const canSubmit = amount > 0 && !busy;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || submitLockRef.current) return;
    submitLockRef.current = true;
    setLocalBusy(true);
    try {
      const ok = await onSubmit({ amount, note, date });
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
      subtitle={`เงินสด ${formatBaht(availableCash)} · เบิกปลอดภัย ${formatBaht(safeWithdrawable)}`}
      title="บันทึกการเบิกเงิน"
      footer={
        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleConfirm}
          className="h-12 w-full rounded-xl bg-zinc-950 text-sm font-bold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          {busy
            ? 'กำลังบันทึก…'
            : amount > 0
              ? `ยืนยันเบิกออก ${formatBaht(amount)}`
              : 'ระบุจำนวนเงิน'}
        </button>
      }
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        <div>
          <label
            htmlFor="withdraw-amount"
            className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400"
          >
            จำนวนเงิน (บาท)
          </label>
          <div className="flex h-12 items-center rounded-xl border border-hairline bg-elevated px-3.5 focus-within:border-zinc-900 dark:focus-within:border-zinc-300">
            <span className="text-lg font-medium text-zinc-400">฿</span>
            <input
              id="withdraw-amount"
              type="number"
              inputMode="numeric"
              min="1"
              required
              placeholder="0"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="num ml-2 w-full bg-transparent text-2xl font-bold text-zinc-950 outline-none dark:text-zinc-50"
            />
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {WITHDRAW_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setAmountStr(String(amt))}
                className={cn(
                  'num h-9 rounded-lg px-3 text-xs font-semibold transition-colors',
                  amount === amt
                    ? 'bg-zinc-950 font-bold text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border border-hairline bg-surface text-zinc-700 hover:bg-subtle dark:text-zinc-200'
                )}
              >
                {formatBaht(amt)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="withdraw-note"
            className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400"
          >
            หมายเหตุ
          </label>
          <input
            id="withdraw-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="เช่น ตัดเก็บกำไร…"
            className="h-11 w-full rounded-xl border border-hairline bg-elevated px-3.5 text-base text-zinc-950 outline-none focus:border-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-300"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {NOTE_PRESETS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setNote(item)}
                className="h-9 rounded-lg bg-subtle px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-200/80 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-hairline pt-3.5">
          <label
            htmlFor="withdraw-date"
            className="text-xs font-semibold text-zinc-600 dark:text-zinc-400"
          >
            วันที่เบิก
          </label>
          <input
            id="withdraw-date"
            type="date"
            value={formatToInputDate(date)}
            onChange={(e) => {
              const parsed = parseInputDate(e.target.value);
              if (parsed) setDate(parsed);
            }}
            className="num h-11 rounded-xl border border-hairline bg-elevated px-3 text-sm font-medium text-zinc-950 dark:text-zinc-100"
          />
        </div>
      </form>
    </BottomSheet>
  );
}

export default WithdrawSheet;
