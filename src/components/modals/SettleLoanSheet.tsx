// ─────────────────────────────────────────────────────────────
// components/modals/SettleLoanSheet.tsx — บันทึกรับยอด / ต่อดอก / โดนบิด (ปุ่มใหญ่ ตัวเลขชัด)
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from 'react';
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
  const [localBusy, setLocalBusy] = useState(false);
  const submitLockRef = useRef(false);

  // เก็บข้อมูลสัญญาล่าสุดไว้ระหว่างเล่น exit animation 170ms ไม่ให้แผ่นหายวับก่อนสไลด์ลง
  const lastLoanRef = useRef<LoanRecord | null>(loan);
  if (loan) lastLoanRef.current = loan;
  const activeLoan = loan ?? lastLoanRef.current;

  const penEst = useMemo(
    () => (activeLoan ? estimateLoanPenalty(activeLoan, new Date()) : null),
    [activeLoan]
  );

  useEffect(() => {
    if (!loan) {
      submitLockRef.current = false;
      setLocalBusy(false);
      return;
    }
    setAction(initialAction);
    setActionDate(new Date());
    setPenaltyStr(String(estimateLoanPenalty(loan, new Date()).suggestedAmount));
    setBasisOverride(undefined);
    setConfirmScam(false);
  }, [loan, initialAction]);

  if (!activeLoan) return null;

  const busy = isSubmitting || localBusy;
  const penalty = Math.max(0, Math.round(Number(penaltyStr) || 0));
  const rollover = calculateRollover(activeLoan, penalty, actionDate, basisOverride);
  const closeTotal = activeLoan.principal + activeLoan.expectedInterest + penalty;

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
    if (!loan || busy || submitLockRef.current) return;
    if (action === 'โดนบิด' && !confirmScam) {
      setConfirmScam(true);
      return;
    }
    submitLockRef.current = true;
    setLocalBusy(true);
    try {
      const ok = await onConfirm({
        loan,
        action,
        actionDate,
        penalty: action === 'โดนบิด' ? 0 : penalty,
        renewFromDate: action === 'ต่อดอก' ? rollover.renewFromDate : undefined,
      });
      if (ok) onClose();
    } finally {
      submitLockRef.current = false;
      setLocalBusy(false);
    }
  };

  return (
    <BottomSheet
      open={Boolean(loan)}
      onClose={onClose}
      subtitle={`${activeLoan.name} · ${activeLoan.id} · ต้น ${formatBaht(activeLoan.principal)}`}
      title="บันทึกการชำระเงิน"
      footer={
        <button
          type="button"
          disabled={busy}
          onClick={handleSubmit}
          className={cn(
            'flex h-12 w-full items-center justify-center rounded-xl text-sm font-bold transition-colors disabled:opacity-45',
            action === 'โดนบิด'
              ? 'bg-red-600 text-white hover:bg-red-500'
              : 'bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200'
          )}
        >
          {busy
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
        {/* Segmented Control (40px touch height) */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-subtle p-1">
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
                'h-10 rounded-lg text-xs font-semibold transition-colors',
                action === tab.id
                  ? 'bg-surface font-bold text-zinc-950 shadow-2xs dark:text-zinc-50'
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
            <div className="border-b border-hairline pb-4">
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {action === 'ชำระแล้ว' ? 'ยอดโอนปิดบัญชีรวม' : 'ยอดโอนเพื่อต่อดอกรอบนี้'}
              </div>
              <div className="num mt-1 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl dark:text-zinc-50">
                {formatBaht(action === 'ชำระแล้ว' ? closeTotal : rollover.payAmount)}
              </div>
              <div className="num mt-1.5 flex flex-wrap gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                {action === 'ชำระแล้ว' && <span>ต้น {formatBaht(activeLoan.principal)}</span>}
                <span>ดอก {formatBaht(activeLoan.expectedInterest)}</span>
                {penalty > 0 && (
                  <span className="font-semibold text-amber-700 dark:text-amber-400">
                    + ค่าปรับ {formatBaht(penalty)}
                  </span>
                )}
              </div>
            </div>

            {/* ค่าปรับ */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    ค่าปรับล่าช้า
                  </div>
                  {penEst && (
                    <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      {penEst.label}
                    </div>
                  )}
                </div>
                <div className="flex h-11 w-32 items-center rounded-xl border border-hairline bg-elevated px-3 focus-within:border-zinc-900 dark:focus-within:border-zinc-300">
                  <span className="text-sm text-zinc-400">฿</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={penaltyStr}
                    onChange={(e) => setPenaltyStr(e.target.value)}
                    aria-label="จำนวนค่าปรับ"
                    className="num ml-1 w-full bg-transparent text-right text-base font-bold text-zinc-950 outline-none dark:text-zinc-50"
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
                      'h-9 rounded-lg px-3 text-xs font-semibold transition-colors',
                      penalty === qp.value
                        ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border border-hairline bg-surface text-zinc-700 hover:bg-subtle dark:text-zinc-200'
                    )}
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* กฎนับวันครบใหม่เมื่อต่อดอก */}
            {action === 'ต่อดอก' && (
              <div className="space-y-2.5 border-t border-hairline pt-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">
                    วันครบกำหนดใหม่ (+{activeLoan.daysBorrowed || 7} วัน)
                  </span>
                  <span className="num text-sm font-bold text-zinc-950 dark:text-zinc-50">
                    {formatThaiShortDate(rollover.newDueDate, true)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBasisOverride('due-date')}
                    className={cn(
                      'rounded-xl border p-3 text-left text-xs transition-colors',
                      rollover.basis === 'due-date'
                        ? 'border-zinc-950 bg-subtle font-bold text-zinc-950 dark:border-zinc-200 dark:text-zinc-50'
                        : 'border-hairline text-zinc-500 hover:bg-subtle/50 dark:text-zinc-400'
                    )}
                  >
                    <div>ต่อจากวันครบเดิม</div>
                    <div className="num mt-0.5 font-normal text-zinc-400">
                      เริ่ม {formatThaiShortDate(activeLoan.dueDate)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBasisOverride('penalty-date')}
                    className={cn(
                      'rounded-xl border p-3 text-left text-xs transition-colors',
                      rollover.basis === 'penalty-date'
                        ? 'border-zinc-950 bg-subtle font-bold text-zinc-950 dark:border-zinc-200 dark:text-zinc-50'
                        : 'border-hairline text-zinc-500 hover:bg-subtle/50 dark:text-zinc-400'
                    )}
                  >
                    <div>นับจากวันที่โดนปรับ</div>
                    <div className="num mt-0.5 font-normal text-zinc-400">
                      เริ่ม {formatThaiShortDate(actionDate)}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* วันที่รับเงิน */}
            <div className="flex items-center justify-between border-t border-hairline pt-3.5">
              <label
                htmlFor="settle-action-date"
                className="text-xs font-semibold text-zinc-600 dark:text-zinc-400"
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
                className="num h-11 rounded-xl border border-hairline bg-elevated px-3 text-sm font-medium text-zinc-950 dark:text-zinc-100"
              />
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-red-500/25 bg-red-500/[0.06] p-4 dark:border-red-400/25 dark:bg-red-500/10">
            <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              ยืนยันบันทึกหนี้เสีย {activeLoan.name} ({formatBaht(activeLoan.principal)})
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              เงินต้น <span className="num font-semibold">{formatBaht(activeLoan.principal)}</span>{' '}
              จะถูกตัดเป็นหนี้เสียและหักออกจากกำไรจริงทันที
              {activeLoan.historicalRenewalInterest > 0 && (
                <>
                  {' '}
                  (เคยรับดอกต่อสัญญามาแล้ว{' '}
                  <span className="num font-semibold">
                    {formatBaht(activeLoan.historicalRenewalInterest)}
                  </span>{' '}
                  ขาดทุนสุทธิ{' '}
                  <span className="num font-semibold">
                    {formatBaht(
                      Math.max(0, activeLoan.principal - activeLoan.historicalRenewalInterest)
                    )}
                  </span>
                  )
                </>
              )}
            </p>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

export default SettleLoanSheet;
