// ─────────────────────────────────────────────────────────────
// components/modals/ReconcileSheet.tsx — ปรับยอดเงินสดในแอปให้ตรงกับบัญชีธนาคารจริง (/api/capital)
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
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
      subtitle="ปรับทุนตั้งต้นให้ตรงกับยอดเงินสดในแอปธนาคาร โดยไม่กระทบกำไร"
      title="เช็คยอดเงินสดกับบัญชีจริง"
      footer={
        <button
          type="button"
          disabled={!isValid || diff === 0 || isSaving || nextCapital <= 0}
          onClick={handleApply}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-extrabold text-white disabled:opacity-45 dark:bg-emerald-500 dark:text-slate-950"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>
            {isSaving
              ? 'กำลังบันทึก…'
              : diff === 0 && isValid
                ? 'ยอดเงินตรงกับบัญชีอยู่แล้ว'
                : 'ปรับยอดให้ตรงกับบัญชีจริง'}
          </span>
        </button>
      }
    >
      <div className="space-y-4">
        <div>
          <label
            htmlFor="actual-bank-balance"
            className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300"
          >
            ยอดเงินสดในบัญชีธนาคารตอนนี้ (บาท)
          </label>
          <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-emerald-500 focus-within:bg-white dark:border-slate-700 dark:bg-slate-800">
            <span className="text-xl font-extrabold text-slate-400">฿</span>
            <input
              id="actual-bank-balance"
              type="text"
              inputMode="decimal"
              value={bankInput}
              onChange={(e) => setBankInput(e.target.value.replace(/[^0-9.]/g, ''))}
              className="num ml-2 w-full bg-transparent text-2xl font-extrabold text-slate-900 outline-none dark:text-white"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-1 text-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex justify-between py-2.5">
            <span className="text-slate-500 dark:text-slate-400">แอปคำนวณว่ามี</span>
            <span className="num font-bold">{formatBaht(summary.available)}</span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-slate-500 dark:text-slate-400">ส่วนต่าง</span>
            <span
              className={cn(
                'num font-bold',
                diff === 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              )}
            >
              {isValid ? formatBaht(diff, { signed: true }) : '—'}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-slate-500 dark:text-slate-400">ทุนตั้งต้น</span>
            <span className="num font-bold">
              {diff === 0 || !isValid
                ? formatBaht(capitalCfg.capital)
                : `${formatBaht(capitalCfg.capital)} → ${formatBaht(nextCapital)}`}
            </span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-slate-500 dark:text-slate-400">กำไรจริงสุทธิ (ไม่ถูกแก้ไข)</span>
            <span className="num font-bold text-emerald-600 dark:text-emerald-400">
              {formatBaht(summary.realProfit, { signed: true })}
            </span>
          </div>
        </div>

        {lastHistory && (
          <div className="text-xs text-slate-500 dark:text-slate-400">
            เทียบยอดล่าสุดเมื่อ{' '}
            {new Date(lastHistory.at).toLocaleDateString('th-TH', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}{' '}
            น.
            {lastHistory.bankBalance !== undefined
              ? ` (ยอดธนาคาร ${formatBaht(lastHistory.bankBalance)})`
              : ''}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
