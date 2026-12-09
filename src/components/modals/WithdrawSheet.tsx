// ─────────────────────────────────────────────────────────────
// components/modals/WithdrawSheet.tsx — บันทึกการเบิกเงินออก (status: "เบิก")
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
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

  useEffect(() => {
    if (!open) return;
    setAmountStr('');
    setNote('');
    setDate(startOfDay(new Date()));
  }, [open]);

  const amount = Math.max(0, Number(amountStr) || 0);
  const canSubmit = amount > 0 && !isSubmitting;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const ok = await onSubmit({ amount, note, date });
    if (ok) onClose();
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
          className="h-10 w-full rounded-lg bg-zinc-950 text-sm font-semibold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950"
        >
          {isSubmitting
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
            className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            จำนวนเงิน (บาท)
          </label>
          <div className="flex h-11 items-center rounded-lg border border-zinc-200 bg-white px-3 focus-within:border-zinc-900 dark:border-zinc-700 dark:bg-[#1f1f1f] dark:focus-within:border-zinc-300">
            <span className="text-base text-zinc-400">฿</span>
            <input
              id="withdraw-amount"
              type="number"
              inputMode="numeric"
              min="1"
              required
              placeholder="0"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="num ml-2 w-full bg-transparent text-xl font-semibold text-zinc-950 outline-none dark:text-zinc-50"
            />
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {WITHDRAW_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setAmountStr(String(amt))}
                className={cn(
                  'num h-7 rounded-md px-2.5 text-xs font-medium',
                  amount === amt
                    ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#1a1a1a] dark:text-zinc-300'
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
            className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            หมายเหตุ
          </label>
          <input
            id="withdraw-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="เช่น ตัดเก็บกำไร…"
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-[#1f1f1f]"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {NOTE_PRESETS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setNote(item)}
                className="h-7 rounded-md bg-zinc-100 px-2.5 text-xs text-zinc-600 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-300"
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200/80 pt-3.5 dark:border-zinc-800">
          <label
            htmlFor="withdraw-date"
            className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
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
            className="num h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium dark:border-zinc-700 dark:bg-[#1f1f1f]"
          />
        </div>
      </form>
    </BottomSheet>
  );
}
