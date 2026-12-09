// ─────────────────────────────────────────────────────────────
// components/modals/ReconcileSheet.tsx — เทียบยอดเงินสดกับบัญชีธนาคารจริง (/api/capital)
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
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

  useEffect(() => {
    if (!open) return;
    setBankInput(String(Math.round(summary.available)));
  }, [open, summary.available]);

  const parsedBank = Number(bankInput.replace(/,/g, ''));
  const isValid = bankInput.trim() !== '' && Number.isFinite(parsedBank) && parsedBank >= 0;
  const diff = isValid ? Math.round(parsedBank - summary.available) : 0;
  const nextCapital = Math.round(capitalCfg.capital + diff);
  const lastHistory = capitalCfg.history?.[0];

  const handleApply = async () => {
    if (!isValid || diff === 0) return;
    setIsSaving(true);
    const ok = await onReconcile(parsedBank);
    setIsSaving(false);
    if (ok) onClose();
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
          className="h-10 w-full rounded-lg bg-zinc-950 text-sm font-semibold text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950"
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
            className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            ยอดเงินสดในแอปธนาคารตอนนี้ (บาท)
          </label>
          <div className="flex h-11 items-center rounded-lg border border-zinc-200 bg-white px-3 focus-within:border-zinc-900 dark:border-zinc-700 dark:bg-[#1f1f1f] dark:focus-within:border-zinc-300">
            <span className="text-base text-zinc-400">฿</span>
            <input
              id="actual-bank-balance"
              type="text"
              inputMode="decimal"
              value={bankInput}
              onChange={(e) => setBankInput(e.target.value.replace(/[^0-9.]/g, ''))}
              className="num ml-2 w-full bg-transparent text-xl font-semibold text-zinc-950 outline-none dark:text-zinc-50"
            />
          </div>
        </div>

        <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80 text-xs dark:divide-zinc-800 dark:border-zinc-800">
          <div className="flex justify-between py-2.5">
            <span className="text-zinc-500">แอปคำนวณว่ามี</span>
            <span className="num font-medium text-zinc-950 dark:text-zinc-100">
              {formatBaht(summary.available)}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-zinc-500">ส่วนต่าง</span>
            <span
              className={cn(
                'num font-semibold',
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
          <div className="flex justify-between py-2.5">
            <span className="text-zinc-500">ทุนตั้งต้น</span>
            <span className="num font-medium text-zinc-950 dark:text-zinc-100">
              {diff === 0 || !isValid
                ? formatBaht(capitalCfg.capital)
                : `${formatBaht(capitalCfg.capital)} → ${formatBaht(nextCapital)}`}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-zinc-500">กำไรจริงสุทธิ (คงเดิม)</span>
            <span className="num font-medium text-emerald-700 dark:text-emerald-400">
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
