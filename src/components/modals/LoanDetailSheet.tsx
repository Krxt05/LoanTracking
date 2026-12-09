// ─────────────────────────────────────────────────────────────
// components/modals/LoanDetailSheet.tsx — รายละเอียดสัญญาและแก้ไขข้อมูล (โทน Monochrome)
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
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

  useEffect(() => {
    setIsEditing(false);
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

  if (!loan) return null;

  const active = isLoanActive(loan);

  const handlePrincipalEdit = (val: string) => {
    setPrincipalStr(val);
    setExpectedInterest(calculateInterest(Number(val) || 0, interestRate));
  };

  const handleRateEdit = (rate: number) => {
    setInterestRate(rate);
    setExpectedInterest(calculateInterest(Number(principalStr) || 0, rate));
  };

  const handleSave = async () => {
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
  };

  return (
    <BottomSheet
      open={Boolean(loan)}
      onClose={onClose}
      subtitle={`รหัสสัญญา ${loan.id}`}
      title={loan.name}
      headerRight={
        !loan.isWithdrawn ? (
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className="h-8 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {isEditing ? 'ยกเลิก' : 'แก้ไข'}
          </button>
        ) : undefined
      }
      footer={
        isEditing ? (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSave}
            className="h-10 w-full rounded-lg bg-zinc-950 text-sm font-semibold text-white disabled:opacity-45 dark:bg-zinc-100 dark:text-zinc-950"
          >
            {isSubmitting ? 'กำลังบันทึก…' : 'บันทึกการแก้ไข'}
          </button>
        ) : active ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettle(loan, 'ต่อดอก');
                }}
                className="h-10 rounded-lg bg-zinc-100 text-sm font-medium text-zinc-900 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-100"
              >
                ต่อดอก ({formatBaht(loan.expectedInterest)})
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettle(loan, 'ชำระแล้ว');
                }}
                className="h-10 rounded-lg bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
              >
                ปิดยอด ({formatBaht(loan.totalExpected)})
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReminder(loan);
                }}
                className="col-span-2 h-9 rounded-lg border border-zinc-200 bg-white text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#1a1a1a] dark:text-zinc-300"
              >
                ส่งข้อความทวง Messenger
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettle(loan, 'โดนบิด');
                }}
                className="h-9 rounded-lg border border-zinc-200 text-xs font-medium text-red-600 hover:bg-red-50/50 dark:border-zinc-800 dark:text-red-400"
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
            <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
              เงินต้น (บาท)
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={principalStr}
              onChange={(e) => handlePrincipalEdit(e.target.value)}
              className="num h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-base font-semibold dark:border-zinc-700 dark:bg-[#1f1f1f]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                อัตราดอกเบี้ย (%)
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={interestRate}
                onChange={(e) => handleRateEdit(Number(e.target.value) || 0)}
                className="num h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium dark:border-zinc-700 dark:bg-[#1f1f1f]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                className="num h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium dark:border-zinc-700 dark:bg-[#1f1f1f]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                className="num h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium dark:border-zinc-700 dark:bg-[#1f1f1f]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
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
                className="num h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium dark:border-zinc-700 dark:bg-[#1f1f1f]"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {loan.isWithdrawn
                  ? 'ยอดเบิกออก'
                  : loan.isPaid || loan.isRenewed
                    ? 'ยอดชำระแล้ว'
                    : 'ยอดรอเรียกเก็บ'}
              </div>
              <div className="num mt-1 text-3xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                {formatBaht(
                  loan.isWithdrawn || loan.isScam
                    ? loan.principal
                    : loan.isPaid || loan.isRenewed
                      ? loan.paidAmount || loan.totalExpected
                      : loan.totalExpected
                )}
              </div>
            </div>
            <LoanStatusBadge loan={loan} />
          </div>

          {!loan.isWithdrawn && onOpenCustomer && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCustomer(loan.name);
              }}
              className="flex w-full items-center justify-between rounded-lg border border-zinc-200 px-3 py-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
            >
              <span>ดูประวัติการกู้ทั้งหมดของ {loan.name}</span>
              <ChevronRight className="h-4 w-4 text-zinc-400" />
            </button>
          )}

          {!loan.isWithdrawn && (
            <div className="divide-y divide-zinc-200/80 border-y border-zinc-200/80 text-xs dark:divide-zinc-800 dark:border-zinc-800">
              <div className="flex justify-between py-2.5">
                <span className="text-zinc-500">เงินต้น</span>
                <span className="num font-semibold text-zinc-950 dark:text-zinc-100">
                  {formatBaht(loan.principal)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-zinc-500">
                  ดอกเบี้ย ({loan.daysBorrowed} วัน · {loan.interestRate}%)
                </span>
                <span className="num font-semibold text-emerald-700 dark:text-emerald-400">
                  +{formatBaht(loan.expectedInterest)}
                </span>
              </div>
              {loan.penalty > 0 && (
                <div className="flex justify-between py-2.5">
                  <span className="text-zinc-500">ค่าปรับ</span>
                  <span className="num font-semibold text-zinc-950 dark:text-zinc-100">
                    +{formatBaht(loan.penalty)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-2.5">
                <span className="text-zinc-500">ระยะสัญญา</span>
                <span className="num text-zinc-800 dark:text-zinc-200">
                  {formatThaiShortDate(loan.borrowDate)} → {formatThaiShortDate(loan.dueDate)}
                </span>
              </div>
              {loan.actualDate && (
                <div className="flex justify-between py-2.5">
                  <span className="text-zinc-500">วันที่ทำรายการจริง</span>
                  <span className="num text-zinc-800 dark:text-zinc-200">
                    {formatThaiShortDate(loan.actualDate)}
                  </span>
                </div>
              )}
              {loan.historicalRenewalCount > 0 && (
                <div className="flex justify-between py-2.5">
                  <span className="text-zinc-500">ต่อดอกสะสมรอบนี้</span>
                  <span className="num font-medium text-zinc-900 dark:text-zinc-100">
                    {loan.historicalRenewalCount} ครั้ง (+{formatBaht(loan.historicalRenewalInterest)})
                  </span>
                </div>
              )}
            </div>
          )}

          {loan.note && (
            <div className="rounded-lg bg-zinc-50 p-3 text-xs text-zinc-700 dark:bg-[#1f1f1f] dark:text-zinc-300">
              <span className="font-semibold">หมายเหตุ: </span>
              {loan.note}
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
