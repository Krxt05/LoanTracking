// ─────────────────────────────────────────────────────────────
// components/modals/WithdrawSheet.tsx — บันทึกการเบิกเงินสด / ถอนกำไรออก (status: "เบิก")
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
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
      subtitle={`เงินสดในบัญชี ${formatBaht(availableCash)} · เบิกปลอดภัย ${formatBaht(safeWithdrawable)}`}
      title="บันทึกการเบิกเงิน / ถอนกำไร"
      footer={
        <button
          type="button"
          disabled={!canSubmit}
          onClick={handleConfirm}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-sm font-extrabold text-white disabled:opacity-45 dark:bg-white dark:text-slate-950"
        >
          <Wallet className="h-4 w-4" />
          <span>
            {isSubmitting
              ? 'กำลังบันทึก…'
              : amount > 0
                ? `ยืนยันเบิกเงิน ${formatBaht(amount)}`
                : 'ระบุจำนวนเงินที่เบิก'}
          </span>
        </button>
      }
    >
      <form onSubmit={handleConfirm} className="space-y-4">
        <div>
          <label
            htmlFor="withdraw-amount"
            className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            จำนวนเงินที่ถอนออกจากบัญชีพอร์ต (บาท)
          </label>
          <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-amber-500 focus-within:bg-white dark:border-slate-700 dark:bg-slate-800">
            <span className="text-xl font-extrabold text-slate-400">฿</span>
            <input
              id="withdraw-amount"
              type="number"
              inputMode="numeric"
              min="1"
              required
              placeholder="0"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="num ml-2 w-full bg-transparent text-2xl font-extrabold text-slate-900 outline-none dark:text-white"
            />
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {WITHDRAW_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setAmountStr(String(amt))}
                className={cn(
                  'num rounded-xl px-3 py-1.5 text-xs font-extrabold',
                  amount === amt
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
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
            className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            รายการ / หมายเหตุ
          </label>
          <input
            id="withdraw-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="เช่น ตัดเก็บกำไร, ค่าข้าว…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold outline-none dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {NOTE_PRESETS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setNote(item)}
                className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label
            htmlFor="withdraw-date"
            className="text-xs font-bold text-slate-600 dark:text-slate-300"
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
            className="num rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </form>
    </BottomSheet>
  );
}
