// ─────────────────────────────────────────────────────────────
// components/modals/SettleLoanSheet.tsx — บันทึกรับยอด / ต่อดอก / โดนบิด (โทน Monochrome คมชัด)
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import type { LoanRecord, LoanStatusAction } from '../../types/loan';
import {
  cn,
  formatBaht,
  formatThaiShortDate,
  formatToInputDate,
  parseInputDate,
} from '../../lib/format';
import {
  DAILY_PENALTY_BAHT,
  HOURLY_PENALTY_BAHT,
  calculateRollover,
  estimateLoanPenalty,
} from '../../lib/loanCalc';
import { BottomSheet } from '../ui/BottomSheet';

interface SettleLoanSheetProps {
  loan: LoanRecord | null;
  initialAction?: LoanStatusAction;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (params: {
    loan: LoanRecord;
    action: LoanStatusAction;
    actionDate: Date;
    penalty: number;
    renewFromDate?: Date;
  }) => Promise<boolean>;
}

export function SettleLoanSheet({
  loan,
  initialAction = 'ชำระแล้ว',
  isSubmitting,
  onClose,
  onConfirm,
}: SettleLoanSheetProps) {
  const [action, setAction] = useState<LoanStatusAction>(initialAction);
  const [actionDate, setActionDate] = useState<Date>(new Date());
  const [penaltyStr, setPenaltyStr] = useState<string>('0');
  const [basisOverride, setBasisOverride] = useState<'due-date' | 'penalty-date' | undefined>(
    undefined
  );
  const [confirmScam, setConfirmScam] = useState(false);

  const penEst = useMemo(
    () => (loan ? estimateLoanPenalty(loan, new Date()) : null),
    [loan]
  );

  useEffect(() => {
    if (!loan) return;
    setAction(initialAction);
    setActionDate(new Date());
    setPenaltyStr(String(estimateLoanPenalty(loan, new Date()).suggestedAmount));
    setBasisOverride(undefined);
    setConfirmScam(false);
  }, [loan, initialAction]);

  if (!loan) return null;

  const penalty = Math.max(0, Math.round(Number(penaltyStr) || 0));
  const rollover = calculateRollover(loan, penalty, actionDate, basisOverride);
  const closeTotal = loan.principal + loan.expectedInterest + penalty;

  const quickPenalties = [
    { label: 'ไม่ปรับ', value: 0 },
    ...(penEst && penEst.suggestedAmount > 0
      ? [{ label: `ตามจริง (${formatBaht(penEst.suggestedAmount)})`, value: penEst.suggestedAmount }]
      : []),
    { label: '+1 ชม. (20)', value: HOURLY_PENALTY_BAHT },
    { label: '+2 ชม. (40)', value: HOURLY_PENALTY_BAHT * 2 },
    { label: '+1 วัน (200)', value: DAILY_PENALTY_BAHT },
    { label: '+2 วัน (400)', value: DAILY_PENALTY_BAHT * 2 },
  ].filter((item, idx, arr) => arr.findIndex((x) => x.value === item.value) === idx);

  const handleSubmit = async () => {
    if (action === 'โดนบิด' && !confirmScam) {
      setConfirmScam(true);
      return;
    }
    const ok = await onConfirm({
      loan,
      action,
      actionDate,
      penalty: action === 'โดนบิด' ? 0 : penalty,
      renewFromDate: action === 'ต่อดอก' ? rollover.renewFromDate : undefined,
    });
    if (ok) onClose();
  };

  return (
    <BottomSheet
      open={Boolean(loan)}
      onClose={onClose}
      subtitle={`${loan.name} · ${loan.id} · ต้น ${formatBaht(loan.principal)}`}
      title="บันทึกการชำระเงิน"
      footer={
        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleSubmit}
          className={cn(
            'flex h-11 w-full items-center justify-center rounded-lg text-sm font-semibold transition-colors disabled:opacity-45',
            action === 'โดนบิด'
              ? 'bg-red-600 text-white hover:bg-red-500'
              : 'bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200'
          )}
        >
          {isSubmitting
            ? 'กำลังบันทึก…'
            : action === 'ชำระแล้ว'
              ? `ยืนยันรับปิดยอด ${formatBaht(closeTotal)}`
              : action === 'ต่อดอก'
                ? `ยืนยันต่อดอก ${formatBaht(rollover.payAmount)} · ครบใหม่ ${formatThaiShortDate(rollover.newDueDate)}`
                : confirmScam
                  ? 'แตะอีกครั้งเพื่อยืนยันหนี้เสีย'
                  : 'บันทึกเป็นหนี้เสีย (โดนบิด)'}
        </button>
      }
    >
      <div className="space-y-4">
        {/* Segmented Control */}
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
          {(
            [
              { id: 'ชำระแล้ว', label: 'ปิดยอด' },
              { id: 'ต่อดอก', label: 'ต่อดอก' },
              { id: 'โดนบิด', label: 'โดนบิด' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setAction(tab.id);
                setConfirmScam(false);
              }}
              className={cn(
                'h-8 rounded-md text-xs font-medium transition-colors',
                action === tab.id
                  ? 'bg-white font-semibold text-zinc-950 shadow-2xs dark:bg-zinc-950 dark:text-zinc-50'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {action !== 'โดนบิด' ? (
          <>
            {/* ยอดเงินที่รับ */}
            <div className="border-b border-zinc-200/80 pb-4 dark:border-zinc-800">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {action === 'ชำระแล้ว' ? 'ยอดโอนปิดบัญชีรวม' : 'ยอดโอนเพื่อต่อดอกรอบนี้'}
              </div>
              <div className="num mt-1 text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                {formatBaht(action === 'ชำระแล้ว' ? closeTotal : rollover.payAmount)}
              </div>
              <div className="num mt-1 flex flex-wrap gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                {action === 'ชำระแล้ว' && <span>ต้น {formatBaht(loan.principal)}</span>}
                <span>ดอก {formatBaht(loan.expectedInterest)}</span>
                {penalty > 0 && (
                  <span className="text-amber-700 dark:text-amber-400">
                    + ค่าปรับ {formatBaht(penalty)}
                  </span>
                )}
              </div>
            </div>

            {/* ค่าปรับ */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    ค่าปรับล่าช้า
                  </div>
                  {penEst && (
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">{penEst.label}</div>
                  )}
                </div>
                <div className="flex h-9 w-28 items-center rounded-lg border border-zinc-200 bg-white px-2.5 dark:border-zinc-700 dark:bg-[#1f1f1f]">
                  <span className="text-xs text-zinc-400">฿</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={penaltyStr}
                    onChange={(e) => setPenaltyStr(e.target.value)}
                    aria-label="จำนวนค่าปรับ"
                    className="num ml-1 w-full bg-transparent text-right text-sm font-semibold text-zinc-950 outline-none dark:text-zinc-50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {quickPenalties.map((qp) => (
                  <button
                    key={qp.value}
                    type="button"
                    onClick={() => setPenaltyStr(String(qp.value))}
                    className={cn(
                      'h-7 rounded-md px-2.5 text-xs font-medium transition-colors',
                      penalty === qp.value
                        ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#1a1a1a] dark:text-zinc-300'
                    )}
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* กฎนับวันครบใหม่เมื่อต่อดอก */}
            {action === 'ต่อดอก' && (
              <div className="space-y-2 border-t border-zinc-200/80 pt-3.5 dark:border-zinc-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    วันครบกำหนดใหม่ (+{loan.daysBorrowed || 7} วัน)
                  </span>
                  <span className="num font-semibold text-zinc-950 dark:text-zinc-50">
                    {formatThaiShortDate(rollover.newDueDate, true)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBasisOverride('due-date')}
                    className={cn(
                      'rounded-lg border px-3 py-2 text-left text-xs transition-colors',
                      rollover.basis === 'due-date'
                        ? 'border-zinc-950 bg-zinc-50 font-semibold text-zinc-950 dark:border-zinc-200 dark:bg-zinc-800 dark:text-zinc-50'
                        : 'border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400'
                    )}
                  >
                    <div>ต่อจากวันครบเดิม</div>
                    <div className="num mt-0.5 text-zinc-400">
                      เริ่ม {formatThaiShortDate(loan.dueDate)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBasisOverride('penalty-date')}
                    className={cn(
                      'rounded-lg border px-3 py-2 text-left text-xs transition-colors',
                      rollover.basis === 'penalty-date'
                        ? 'border-zinc-950 bg-zinc-50 font-semibold text-zinc-950 dark:border-zinc-200 dark:bg-zinc-800 dark:text-zinc-50'
                        : 'border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400'
                    )}
                  >
                    <div>นับจากวันที่โดนปรับ</div>
                    <div className="num mt-0.5 text-zinc-400">
                      เริ่ม {formatThaiShortDate(actionDate)}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* วันที่รับเงิน */}
            <div className="flex items-center justify-between border-t border-zinc-200/80 pt-3.5 dark:border-zinc-800">
              <label
                htmlFor="settle-action-date"
                className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                วันที่รับเงินจริง
              </label>
              <input
                id="settle-action-date"
                type="date"
                value={formatToInputDate(actionDate)}
                onChange={(e) => {
                  const parsed = parseInputDate(e.target.value);
                  if (parsed) setActionDate(parsed);
                }}
                className="num h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-950 dark:border-zinc-700 dark:bg-[#1f1f1f] dark:text-zinc-100"
              />
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#1a1a1a]">
            <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              ยืนยันบันทึกหนี้เสีย {loan.name} ({formatBaht(loan.principal)})
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              เงินต้น {formatBaht(loan.principal)} จะถูกตัดเป็นหนี้เสียและหักออกจากกำไรจริงทันที
              {loan.historicalRenewalInterest > 0 && (
                <>
                  {' '}
                  (เคยรับดอกต่อสัญญามาแล้ว {formatBaht(loan.historicalRenewalInterest)} ขาดทุนสุทธิ{' '}
                  {formatBaht(Math.max(0, loan.principal - loan.historicalRenewalInterest))})
                </>
              )}
            </p>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
