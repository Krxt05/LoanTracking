// ─────────────────────────────────────────────────────────────
// components/modals/ReconcileSheet.tsx — เทียบยอดเงินสดกับบัญชีธนาคารจริง (/api/capital)
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import type { CapitalConfig, DashboardSummary } from '../../types/loan';
import { cn, formatBaht } from '../../lib/format';
import { BottomSheet } from '../ui/BottomSheet';

interface ReconcileSheetProps {
  open: boolean;
  summary: DashboardSummary;
  capitalCfg: CapitalConfig;
  onClose: () => void;
  onReconcile: (actualBankBalance: number) => Promise<boolean>;
}

export function ReconcileSheet({
  open,
  summary,
  capitalCfg,
  onClose,
  onReconcile,
}: ReconcileSheetProps) {
  const [bankInput, setBankInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const saveLockRef = useRef(false);

  useEffect(() => {
    if (!open) {
      saveLockRef.current = false;
      setIsSaving(false);
      return;
    }
    setBankInput(String(Math.round(summary.available)));
  }, [open, summary.available]);

  const parsedBank = Number(bankInput.replace(/,/g, ''));
  const isValid = bankInput.trim() !== '' && Number.isFinite(parsedBank) && parsedBank >= 0;
  const diff = isValid ? Math.round(parsedBank - summary.available) : 0;
  const nextCapital = Math.round(capitalCfg.capital + diff);
  const lastHistory = capitalCfg.history?.[0];

  const handleApply = async () => {
    if (!isValid || diff === 0 || isSaving || saveLockRef.current) return;
    saveLockRef.current = true;
    setIsSaving(true);
    try {
      const ok = await onReconcile(parsedBank);
      if (ok) onClose();
    } finally {
      saveLockRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      subtitle="ปรับทุนตั้งต้นให้ตรงกับยอดจริงในธนาคาร โดยไม่กระทบกำไรสะสม"
      title="เทียบยอดบัญชีธนาคาร"
      footer={
        <button
          type="button"
          disabled={!isValid || diff === 0 || isSaving || nextCapital <= 0}
          onClick={handleApply}
          className="h-12 w-full rounded-xl bg-zinc-950 text-sm font-bold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          {isSaving
            ? 'กำลังบันทึก…'
            : diff === 0 && isValid
              ? 'ยอดตรงกับบัญชีแล้ว'
              : 'บันทึกยอดตามบัญชีจริง'}
        </button>
      }
    >
      <div className="space-y-4">
        <div>
          <label
            htmlFor="actual-bank-balance"
            className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400"
          >
            ยอดเงินสดในแอปธนาคารตอนนี้ (บาท)
          </label>
          <div className="flex h-12 items-center rounded-xl border border-hairline bg-elevated px-3.5 focus-within:border-zinc-900 dark:focus-within:border-zinc-300">
            <span className="text-lg font-medium text-zinc-400">฿</span>
            <input
              id="actual-bank-balance"
              type="text"
              inputMode="decimal"
              value={bankInput}
              onChange={(e) => setBankInput(e.target.value.replace(/[^0-9.]/g, ''))}
              className="num ml-2 w-full bg-transparent text-2xl font-bold text-zinc-950 outline-none dark:text-zinc-50"
            />
          </div>
        </div>

        <div className="divide-y divide-hairline border-y border-hairline text-xs">
          <div className="flex justify-between py-3">
            <span className="text-zinc-500 dark:text-zinc-400">แอปคำนวณว่ามี</span>
            <span className="num font-semibold text-zinc-950 dark:text-zinc-100">
              {formatBaht(summary.available)}
            </span>
          </div>
          <div className="flex justify-between py-3">
            <span className="text-zinc-500 dark:text-zinc-400">ส่วนต่าง</span>
            <span
              className={cn(
                'num font-bold',
                diff === 0
                  ? 'text-zinc-500'
                  : diff > 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
              )}
            >
              {isValid ? formatBaht(diff, { signed: true }) : '—'}
            </span>
          </div>
          <div className="flex justify-between py-3">
            <span className="text-zinc-500 dark:text-zinc-400">ทุนตั้งต้น</span>
            <span className="num font-semibold text-zinc-950 dark:text-zinc-100">
              {diff === 0 || !isValid
                ? formatBaht(capitalCfg.capital)
                : `${formatBaht(capitalCfg.capital)} → ${formatBaht(nextCapital)}`}
            </span>
          </div>
          <div className="flex justify-between py-3">
            <span className="text-zinc-500 dark:text-zinc-400">กำไรจริงสุทธิ (คงเดิม)</span>
            <span className="num font-bold text-emerald-700 dark:text-emerald-400">
              {formatBaht(summary.realProfit, { signed: true })}
            </span>
          </div>
        </div>

        {lastHistory && (
          <div className="text-xs text-zinc-400">
            ปรับล่าสุด{' '}
            {new Date(lastHistory.at).toLocaleDateString('th-TH', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
            {lastHistory.bankBalance !== undefined
              ? ` · ${formatBaht(lastHistory.bankBalance)}`
              : ''}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

export default ReconcileSheet;
