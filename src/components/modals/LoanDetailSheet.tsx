// ─────────────────────────────────────────────────────────────
// components/modals/LoanDetailSheet.tsx — ดูรายละเอียดสัญญา แก้ไขข้อมูล และสั่งการด่วน
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  MessageCircle,
  RefreshCw,
  Skull,
  UserCheck,
} from 'lucide-react';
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
    const num = Number(val) || 0;
    setExpectedInterest(calculateInterest(num, interestRate));
  };

  const handleRateEdit = (rate: number) => {
    setInterestRate(rate);
    const num = Number(principalStr) || 0;
    setExpectedInterest(calculateInterest(num, rate));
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
            aria-label="แก้ไขสัญญา"
            className="flex h-9 items-center gap-1 rounded-full bg-slate-100 px-3 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>{isEditing ? 'ยกเลิก' : 'แก้ไข'}</span>
          </button>
        ) : undefined
      }
      footer={
        isEditing ? (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSave}
            className="min-h-12 w-full rounded-2xl bg-slate-900 text-sm font-extrabold text-white disabled:opacity-50 dark:bg-white dark:text-slate-950"
          >
            {isSubmitting ? 'กำลังบันทึกการแก้ไข…' : 'บันทึกการแก้ไขสัญญา'}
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
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 text-sm font-extrabold text-white"
              >
                <RefreshCw className="h-4 w-4" />
                <span>ต่อดอก ({formatBaht(loan.expectedInterest)})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettle(loan, 'ชำระแล้ว');
                }}
                className="flex min-h-12 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-sm font-extrabold text-white dark:bg-emerald-500 dark:text-slate-950"
              >
                <Check className="h-4 w-4 stroke-[2.6]" />
                <span>ปิดยอด ({formatBaht(loan.totalExpected)})</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReminder(loan);
                }}
                className="col-span-2 flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#0866FF]" />
                <span>ข้อความทวง Messenger</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettle(loan, 'โดนบิด');
                }}
                className="flex min-h-10 items-center justify-center gap-1 rounded-xl bg-rose-500/12 text-xs font-bold text-rose-700 dark:text-rose-300"
              >
                <Skull className="h-3.5 w-3.5" />
                <span>โดนบิด</span>
              </button>
            </div>
          </div>
        ) : undefined
      }
    >
      {isEditing ? (
        <div className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              เงินต้น (บาท)
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={principalStr}
              onChange={(e) => handlePrincipalEdit(e.target.value)}
              className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-lg font-extrabold dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                อัตราดอกเบี้ย (%)
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={interestRate}
                onChange={(e) => handleRateEdit(Number(e.target.value) || 0)}
                className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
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
                className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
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
                className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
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
                className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* ยอดหลัก + สถานะ */}
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {loan.isWithdrawn
                  ? 'จำนวนเงินที่เบิก'
                  : loan.isPaid || loan.isRenewed
                    ? 'ยอดที่รับชำระแล้ว'
                    : 'ยอดรวมที่ต้องเก็บ'}
              </div>
              <div className="num mt-0.5 text-3xl font-extrabold text-slate-900 dark:text-white">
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

          {/* ปุ่มดูประวัติลูกค้ารายนี้ทั้งหมด */}
          {!loan.isWithdrawn && onOpenCustomer && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCustomer(loan.name);
              }}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <span className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ดูประวัติทั้งหมดของ {loan.name}
              </span>
              <span className="text-slate-400">→</span>
            </button>
          )}

          {/* แจกแจงตัวเลข */}
          {!loan.isWithdrawn && (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/60 px-4 py-1 text-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/40">
              <div className="flex justify-between py-2.5">
                <span className="text-slate-500 dark:text-slate-400">เงินต้น</span>
                <span className="num font-bold">{formatBaht(loan.principal)}</span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-slate-500 dark:text-slate-400">
                  ดอกเบี้ย ({loan.daysBorrowed} วัน · {loan.interestRate}%)
                </span>
                <span className="num font-bold text-emerald-600 dark:text-emerald-400">
                  +{formatBaht(loan.expectedInterest)}
                </span>
              </div>
              {loan.penalty > 0 && (
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">ค่าปรับที่บันทึก</span>
                  <span className="num font-bold text-amber-600 dark:text-amber-400">
                    +{formatBaht(loan.penalty)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-2.5">
                <span className="text-slate-500 dark:text-slate-400">วันยืม → วันครบกำหนด</span>
                <span className="num font-semibold">
                  {formatThaiShortDate(loan.borrowDate)} → {formatThaiShortDate(loan.dueDate)}
                </span>
              </div>
              {loan.actualDate && (
                <div className="flex justify-between py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">วันที่ชำระจริง</span>
                  <span className="num font-semibold">{formatThaiShortDate(loan.actualDate)}</span>
                </div>
              )}
            </div>
          )}

          {/* ประวัติต่อดอกสะสมรอบปัจจุบัน */}
          {loan.historicalRenewalCount > 0 && (
            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-3.5 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10">
              <div className="flex items-center justify-between font-bold text-indigo-800 dark:text-indigo-200">
                <span>ต่อดอกต่อเนื่องในรอบนี้ {loan.historicalRenewalCount} ครั้ง</span>
                <span className="num">รับดอกสะสม +{formatBaht(loan.historicalRenewalInterest)}</span>
              </div>
            </div>
          )}

          {loan.note && (
            <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="font-bold">หมายเหตุ</div>
              <div className="mt-0.5">{loan.note}</div>
            </div>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
