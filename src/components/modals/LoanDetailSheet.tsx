// ─────────────────────────────────────────────────────────────
// components/modals/LoanDetailSheet.tsx — รายละเอียดสัญญาและแก้ไขข้อมูล (โทน Monochrome)
// ─────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { LoanRecord, LoanStatusAction } from '../../types/loan';
import {
  addDays,
  diffCalendarDays,
  formatBaht,
  formatThaiShortDate,
  formatToInputDate,
  parseInputDate,
  parseSheetDate,
  startOfDay,
} from '../../lib/format';
import { calculateInterest, isLoanActive } from '../../lib/loanCalc';
import { BottomSheet } from '../ui/BottomSheet';
import { LoanStatusBadge } from '../ui/StatusBadge';

interface LoanDetailSheetProps {
  loan: LoanRecord | null;
  isSubmitting: boolean;
  onClose: () => void;
  onOpenSettle: (loan: LoanRecord, action: LoanStatusAction) => void;
  onOpenReminder: (loan: LoanRecord) => void;
  onOpenCustomer?: (borrowerName: string) => void;
  onSaveEdit: (
    id: string,
    edit: {
      principal: number;
      borrowDate: Date;
      dueDate: Date;
      daysBorrowed: number;
      interestRate: number;
      expectedInterest: number;
    }
  ) => Promise<boolean>;
}

export function LoanDetailSheet({
  loan,
  isSubmitting,
  onClose,
  onOpenSettle,
  onOpenReminder,
  onOpenCustomer,
  onSaveEdit,
}: LoanDetailSheetProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [principalStr, setPrincipalStr] = useState('1000');
  const [borrowDate, setBorrowDate] = useState<Date>(new Date());
  const [dueDate, setDueDate] = useState<Date>(new Date());
  const [daysBorrowed, setDaysBorrowed] = useState(7);
  const [interestRate, setInterestRate] = useState(35);
  const [expectedInterest, setExpectedInterest] = useState(350);
  const [localBusy, setLocalBusy] = useState(false);
  const submitLockRef = useRef(false);

  const lastLoanRef = useRef<LoanRecord | null>(loan);
  if (loan) lastLoanRef.current = loan;
  const viewLoan = loan ?? lastLoanRef.current;

  useEffect(() => {
    setIsEditing(false);
    submitLockRef.current = false;
    setLocalBusy(false);
    if (!loan) return;
    const bDate = parseSheetDate(loan.borrowDate) ?? startOfDay(new Date());
    const dDate = parseSheetDate(loan.dueDate) ?? addDays(bDate, loan.daysBorrowed || 7);
    setPrincipalStr(String(loan.principal));
    setBorrowDate(bDate);
    setDueDate(dDate);
    setDaysBorrowed(loan.daysBorrowed || 7);
    setInterestRate(loan.interestRate || 35);
    setExpectedInterest(loan.expectedInterest);
  }, [loan]);

  if (!viewLoan) return null;

  const active = isLoanActive(viewLoan);
  const isTempId = viewLoan.id.startsWith('TMP_');
  const busy = isSubmitting || localBusy;

  const handlePrincipalEdit = (val: string) => {
    setPrincipalStr(val);
    setExpectedInterest(calculateInterest(Number(val) || 0, interestRate));
  };

  const handleRateEdit = (rate: number) => {
    setInterestRate(rate);
    setExpectedInterest(calculateInterest(Number(principalStr) || 0, rate));
  };

  const handleSave = async () => {
    if (!loan || busy || submitLockRef.current) return;
    submitLockRef.current = true;
    setLocalBusy(true);
    try {
      const p = Math.max(1, Number(principalStr) || 0);
      const ok = await onSaveEdit(loan.id, {
        principal: p,
        borrowDate,
        dueDate,
        daysBorrowed,
        interestRate,
        expectedInterest,
      });
      if (ok) {
        setIsEditing(false);
        onClose();
      }
    } finally {
      submitLockRef.current = false;
      setLocalBusy(false);
    }
  };

  return (
    <BottomSheet
      open={Boolean(loan)}
      onClose={onClose}
      subtitle={isTempId ? 'กำลังซิงค์รหัสสัญญากับชีต…' : `รหัสสัญญา ${viewLoan.id}`}
      title={viewLoan.name}
      headerRight={
        !viewLoan.isWithdrawn && !isTempId ? (
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className="h-9 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-zinc-700 hover:bg-subtle dark:text-zinc-200"
          >
            {isEditing ? 'ยกเลิก' : 'แก้ไข'}
          </button>
        ) : undefined
      }
      footer={
        isEditing ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="h-12 w-full rounded-xl bg-zinc-950 text-sm font-bold text-white disabled:opacity-45 dark:bg-zinc-100 dark:text-zinc-950"
          >
            {busy ? 'กำลังบันทึก…' : 'บันทึกการแก้ไข'}
          </button>
        ) : active ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isTempId}
                onClick={() => {
                  onClose();
                  onOpenSettle(viewLoan, 'ต่อดอก');
                }}
                className="h-12 rounded-xl bg-subtle text-sm font-semibold text-zinc-900 hover:bg-zinc-200/80 disabled:opacity-45 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                ต่อดอก (<span className="num">{formatBaht(viewLoan.expectedInterest)}</span>)
              </button>
              <button
                type="button"
                disabled={isTempId}
                onClick={() => {
                  onClose();
                  onOpenSettle(viewLoan, 'ชำระแล้ว');
                }}
                className="h-12 rounded-xl bg-zinc-950 text-sm font-bold text-white hover:bg-zinc-800 disabled:opacity-45 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                ปิดยอด (<span className="num">{formatBaht(viewLoan.totalExpected)}</span>)
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReminder(viewLoan);
                }}
                className="col-span-2 h-11 rounded-xl border border-hairline bg-surface text-xs font-semibold text-zinc-800 hover:bg-subtle dark:text-zinc-200"
              >
                ส่งข้อความทวง Messenger
              </button>
              <button
                type="button"
                disabled={isTempId}
                onClick={() => {
                  onClose();
                  onOpenSettle(viewLoan, 'โดนบิด');
                }}
                className="h-11 rounded-xl border border-hairline bg-surface text-xs font-semibold text-red-600 hover:bg-red-500/10 disabled:opacity-45 dark:text-red-400"
              >
                โดนบิด
              </button>
            </div>
          </div>
        ) : undefined
      }
    >
      {isEditing ? (
        <div className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              เงินต้น (บาท)
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={principalStr}
              onChange={(e) => handlePrincipalEdit(e.target.value)}
              className="num h-11 w-full rounded-xl border border-hairline bg-elevated px-3.5 text-lg font-bold text-zinc-950 outline-none focus:border-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-300"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                อัตราดอกเบี้ย (%)
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={interestRate}
                onChange={(e) => handleRateEdit(Number(e.target.value) || 0)}
                className="num h-11 w-full rounded-xl border border-hairline bg-elevated px-3.5 text-base font-semibold text-zinc-950 outline-none focus:border-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-300"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                ดอกเบี้ย (บาท)
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={expectedInterest}
                onChange={(e) => {
                  const amt = Number(e.target.value) || 0;
                  setExpectedInterest(amt);
                  const p = Number(principalStr) || 1;
                  setInterestRate(Number(((amt / p) * 100).toFixed(2)));
                }}
                className="num h-11 w-full rounded-xl border border-hairline bg-elevated px-3.5 text-base font-semibold text-zinc-950 outline-none focus:border-zinc-900 dark:text-zinc-50 dark:focus:border-zinc-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                วันที่ยืม
              </label>
              <input
                type="date"
                value={formatToInputDate(borrowDate)}
                onChange={(e) => {
                  const d = parseInputDate(e.target.value);
                  if (d) {
                    setBorrowDate(d);
                    setDueDate(addDays(d, daysBorrowed));
                  }
                }}
                className="num h-11 w-full rounded-xl border border-hairline bg-elevated px-3 text-sm font-medium text-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                วันครบกำหนด
              </label>
              <input
                type="date"
                value={formatToInputDate(dueDate)}
                onChange={(e) => {
                  const d = parseInputDate(e.target.value);
                  if (d) {
                    setDueDate(d);
                    const diff = Math.max(1, diffCalendarDays(d, borrowDate));
                    setDaysBorrowed(diff);
                    handleRateEdit(diff * 5);
                  }
                }}
                className="num h-11 w-full rounded-xl border border-hairline bg-elevated px-3 text-sm font-medium text-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {viewLoan.isWithdrawn
                  ? 'ยอดเบิกออก'
                  : viewLoan.isPaid || viewLoan.isRenewed
                    ? 'ยอดชำระแล้ว'
                    : 'ยอดรอเรียกเก็บ'}
              </div>
              <div className="num mt-1 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl dark:text-zinc-50">
                {formatBaht(
                  viewLoan.isWithdrawn || viewLoan.isScam
                    ? viewLoan.principal
                    : viewLoan.isPaid || viewLoan.isRenewed
                      ? viewLoan.paidAmount || viewLoan.totalExpected
                      : viewLoan.totalExpected
                )}
              </div>
            </div>
            <LoanStatusBadge loan={viewLoan} />
          </div>

          {!viewLoan.isWithdrawn && onOpenCustomer && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCustomer(viewLoan.name);
              }}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs font-semibold text-zinc-800 hover:bg-subtle dark:text-zinc-200"
            >
              <span>ดูประวัติการกู้ทั้งหมดของ {viewLoan.name}</span>
              <ChevronRight className="h-4 w-4 text-zinc-400" />
            </button>
          )}

          {!viewLoan.isWithdrawn && (
            <div className="divide-y divide-hairline border-y border-hairline text-xs">
              <div className="flex justify-between py-3">
                <span className="text-zinc-500 dark:text-zinc-400">เงินต้น</span>
                <span className="num font-bold text-zinc-950 dark:text-zinc-100">
                  {formatBaht(viewLoan.principal)}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span className="text-zinc-500 dark:text-zinc-400">
                  ดอกเบี้ย ({viewLoan.daysBorrowed} วัน · {viewLoan.interestRate}%)
                </span>
                <span className="num font-bold text-emerald-700 dark:text-emerald-400">
                  +{formatBaht(viewLoan.expectedInterest)}
                </span>
              </div>
              {viewLoan.penalty > 0 && (
                <div className="flex justify-between py-3">
                  <span className="text-zinc-500 dark:text-zinc-400">ค่าปรับ</span>
                  <span className="num font-bold text-amber-700 dark:text-amber-400">
                    +{formatBaht(viewLoan.penalty)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-3">
                <span className="text-zinc-500 dark:text-zinc-400">ระยะสัญญา</span>
                <span className="num font-medium text-zinc-800 dark:text-zinc-200">
                  {formatThaiShortDate(viewLoan.borrowDate)} → {formatThaiShortDate(viewLoan.dueDate)}
                </span>
              </div>
              {viewLoan.actualDate && (
                <div className="flex justify-between py-3">
                  <span className="text-zinc-500 dark:text-zinc-400">วันที่ทำรายการจริง</span>
                  <span className="num font-medium text-zinc-800 dark:text-zinc-200">
                    {formatThaiShortDate(viewLoan.actualDate)}
                  </span>
                </div>
              )}
              {viewLoan.historicalRenewalCount > 0 && (
                <div className="flex justify-between py-3">
                  <span className="text-zinc-500 dark:text-zinc-400">ต่อดอกสะสมรอบนี้</span>
                  <span className="num font-semibold text-zinc-900 dark:text-zinc-100">
                    {viewLoan.historicalRenewalCount} ครั้ง (+{formatBaht(viewLoan.historicalRenewalInterest)})
                  </span>
                </div>
              )}
            </div>
          )}

          {viewLoan.note && (
            <div className="rounded-xl border border-hairline bg-subtle/60 p-3 text-xs text-zinc-700 dark:text-zinc-300">
              <span className="font-bold">หมายเหตุ: </span>
              {viewLoan.note}
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}

export default LoanDetailSheet;
