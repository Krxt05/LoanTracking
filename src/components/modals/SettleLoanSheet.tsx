// ─────────────────────────────────────────────────────────────
// components/modals/SettleLoanSheet.tsx — บันทึก ปิดยอด / ต่อดอก / โดนบิด แบบนิ้วเดียว
// คำนวณค่าปรับ 20฿/ชม. (หลัง 16:00) และ 200฿/วัน + วันครบใหม่ของการต่อดอกอัตโนมัติ
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, RefreshCw, Skull } from 'lucide-react';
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
    const suggested = estimateLoanPenalty(loan, new Date()).suggestedAmount;
    setPenaltyStr(String(suggested));
    setBasisOverride(undefined);
    setConfirmScam(false);
  }, [loan, initialAction]);

  if (!loan) return null;

  const penalty = Math.max(0, Math.round(Number(penaltyStr) || 0));
  const rollover = calculateRollover(loan, penalty, actionDate, basisOverride);
  const closeTotal = loan.principal + loan.expectedInterest + penalty;

  const quickPenalties = [
    { label: 'ไม่ปรับ (฿0)', value: 0 },
    ...(penEst && penEst.suggestedAmount > 0
      ? [{ label: `ตามจริง (${formatBaht(penEst.suggestedAmount)})`, value: penEst.suggestedAmount }]
      : []),
    { label: '+1 ชม. (฿20)', value: HOURLY_PENALTY_BAHT },
    { label: '+2 ชม. (฿40)', value: HOURLY_PENALTY_BAHT * 2 },
    { label: '+3 ชม. (฿60)', value: HOURLY_PENALTY_BAHT * 3 },
    { label: '+1 วัน (฿200)', value: DAILY_PENALTY_BAHT },
    { label: '+2 วัน (฿400)', value: DAILY_PENALTY_BAHT * 2 },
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
      title="บันทึกรับยอด / ต่อดอก"
      footer={
        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleSubmit}
          className={cn(
            'flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold text-white shadow-md disabled:opacity-50',
            action === 'ชำระแล้ว' && 'bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950',
            action === 'ต่อดอก' && 'bg-indigo-600 hover:bg-indigo-500',
            action === 'โดนบิด' &&
              (confirmScam ? 'bg-rose-600 hover:bg-rose-500' : 'bg-rose-500/90 hover:bg-rose-600')
          )}
        >
          {isSubmitting ? (
            <span>กำลังบันทึกไป Google Sheets…</span>
          ) : action === 'ชำระแล้ว' ? (
            <>
              <Check className="h-5 w-5 stroke-[2.6]" />
              <span>ยืนยันรับปิดยอด {formatBaht(closeTotal)}</span>
            </>
          ) : action === 'ต่อดอก' ? (
            <>
              <RefreshCw className="h-5 w-5 stroke-[2.4]" />
              <span>
                ยืนยันต่อดอก {formatBaht(rollover.payAmount)} (ครบใหม่{' '}
                {formatThaiShortDate(rollover.newDueDate)})
              </span>
            </>
          ) : confirmScam ? (
            <>
              <AlertTriangle className="h-5 w-5" />
              <span>แตะอีกครั้งเพื่อยืนยันว่า "โดนบิด" จริง</span>
            </>
          ) : (
            <>
              <Skull className="h-5 w-5" />
              <span>บันทึกเป็นหนี้เสีย (โดนบิด)</span>
            </>
          )}
        </button>
      }
    >
      <div className="space-y-4">
        {/* 1. เลือกประเภทการดำเนินการ */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800/80">
          {(
            [
              { id: 'ชำระแล้ว', label: 'ปิดยอด', activeCls: 'bg-emerald-600 text-white' },
              { id: 'ต่อดอก', label: 'ต่อดอก', activeCls: 'bg-indigo-600 text-white' },
              { id: 'โดนบิด', label: 'โดนบิด', activeCls: 'bg-rose-600 text-white' },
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
                'min-h-10 rounded-xl text-xs font-extrabold transition-colors',
                action === tab.id
                  ? `${tab.activeCls} shadow-xs`
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {action !== 'โดนบิด' ? (
          <>
            {/* 2. สรุปตัวเลขที่จะได้รับ */}
            <div
              className={cn(
                'rounded-2xl border p-4',
                action === 'ชำระแล้ว'
                  ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                  : 'border-indigo-200 bg-indigo-50/60 dark:border-indigo-500/30 dark:bg-indigo-500/10'
              )}
            >
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                {action === 'ชำระแล้ว'
                  ? 'ยอดโอนปิดบัญชีทั้งหมด (ต้น + ดอก + ค่าปรับ)'
                  : 'ยอดโอนเพื่อต่อดอกรอบนี้ (เฉพาะดอก + ค่าปรับ)'}
              </div>
              <div className="num mt-1 text-3xl font-extrabold text-slate-900 dark:text-white">
                {formatBaht(action === 'ชำระแล้ว' ? closeTotal : rollover.payAmount)}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                {action === 'ชำระแล้ว' && <span>เงินต้น {formatBaht(loan.principal)}</span>}
                <span>ดอก {formatBaht(loan.expectedInterest)}</span>
                {penalty > 0 && (
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    + ค่าปรับ {formatBaht(penalty)}
                  </span>
                )}
              </div>
            </div>

            {/* 3. ค่าปรับอัตโนมัติ + ปุ่มลัด */}
            <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    ค่าปรับล่าช้า (20฿/ชม. หลัง 16:00 · ข้ามวัน 200฿/วัน)
                  </div>
                  {penEst && (
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      ระบบประเมิน: {penEst.label}
                    </div>
                  )}
                </div>
                <div className="flex w-28 items-center rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800">
                  <span className="text-xs font-bold text-slate-400">฿</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={penaltyStr}
                    onChange={(e) => setPenaltyStr(e.target.value)}
                    aria-label="จำนวนค่าปรับ"
                    className="num ml-1 w-full bg-transparent text-right text-base font-extrabold text-slate-900 outline-none dark:text-white"
                  />
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {quickPenalties.map((qp) => (
                  <button
                    key={qp.value}
                    type="button"
                    onClick={() => setPenaltyStr(String(qp.value))}
                    className={cn(
                      'rounded-full px-2.5 py-1 text-xs font-bold transition-colors',
                      penalty === qp.value
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                        : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    )}
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. กฎการคำนวณวันครบใหม่เมื่อเลือก "ต่อดอก" */}
            {action === 'ต่อดอก' && (
              <div className="rounded-2xl border border-indigo-200/80 bg-white p-3.5 dark:border-indigo-500/30 dark:bg-slate-900/50">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    วันครบกำหนดรอบใหม่ (+{loan.daysBorrowed || 7} วัน)
                  </span>
                  <span className="num text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                    {formatThaiShortDate(rollover.newDueDate, true)}
                  </span>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBasisOverride('due-date')}
                    className={cn(
                      'rounded-xl border px-2.5 py-2 text-left text-xs transition-colors',
                      rollover.basis === 'due-date'
                        ? 'border-indigo-600 bg-indigo-50 font-bold text-indigo-800 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                    )}
                  >
                    <div>ต่อจากวันครบเดิม</div>
                    <div className="num mt-0.5 text-[11px] opacity-80">
                      เริ่ม {formatThaiShortDate(loan.dueDate)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBasisOverride('penalty-date')}
                    className={cn(
                      'rounded-xl border px-2.5 py-2 text-left text-xs transition-colors',
                      rollover.basis === 'penalty-date'
                        ? 'border-indigo-600 bg-indigo-50 font-bold text-indigo-800 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                    )}
                  >
                    <div>นับจากวันที่โดนปรับ</div>
                    <div className="num mt-0.5 text-[11px] opacity-80">
                      เริ่ม {formatThaiShortDate(actionDate)}
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* 5. วันที่รับยอดจริง */}
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="settle-action-date"
                className="text-xs font-bold text-slate-600 dark:text-slate-300"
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
                className="num rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </>
        ) : (
          /* โหมดบันทึกโดนบิด */
          <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-300">
              <Skull className="h-6 w-6" />
            </div>
            <div className="text-base font-extrabold text-rose-800 dark:text-rose-200">
              บันทึกว่า {loan.name} บิดหนี้ {formatBaht(loan.principal)}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-rose-700/90 dark:text-rose-300/90">
              เงินต้น {formatBaht(loan.principal)} จะถูกหักออกจากกำไรจริงและวงเงินพอร์ตทันที
              {loan.historicalRenewalInterest > 0 && (
                <>
                  <br />
                  (ลูกค้ารายนี้เคยจ่ายดอกต่อสัญญามาแล้ว{' '}
                  <strong>{formatBaht(loan.historicalRenewalInterest)}</strong>{' '}
                  จึงขาดทุนสุทธิจริง{' '}
                  <strong>
                    {formatBaht(Math.max(0, loan.principal - loan.historicalRenewalInterest))}
                  </strong>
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
