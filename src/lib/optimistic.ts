// ─────────────────────────────────────────────────────────────
// lib/optimistic.ts — Pure functions สำหรับจำลองการอัปเดตรายการกู้ทันทีบนหน้าจอ (Optimistic UI)
// ─────────────────────────────────────────────────────────────
import type { LoanRecord, LoanStatusAction } from '../types/loan';
import { addDays, formatToSheetDate } from './format';

export function createOptimisticLoan(partial: Partial<LoanRecord>): LoanRecord {
  return {
    id: 'N' + Date.now().toString().slice(-6),
    name: '',
    principal: 0,
    borrowDate: '',
    dueDate: '',
    actualDate: '',
    daysBorrowed: 0,
    daysLate: 0,
    interestRate: 0,
    expectedInterest: 0,
    penalty: 0,
    totalExpected: 0,
    status: 'ยังไม่ชำระ',
    paidAmount: 0,
    paidPrincipal: 0,
    paidInterest: 0,
    isPaid: false,
    isOverdue: false,
    isScam: false,
    isRenewed: false,
    isWithdrawn: false,
    historicalRenewalInterest: 0,
    historicalRenewalCount: 0,
    penaltyHistory: [],
    note: '',
    ...partial,
  };
}

export function applyOptimisticSettle(
  prevLoans: LoanRecord[],
  params: {
    loanId: string;
    action: LoanStatusAction;
    actionDate: Date;
    penalty: number;
    renewFromDate?: Date;
    renewedId?: string;
  }
): LoanRecord[] {
  const { loanId, action, actionDate, penalty, renewFromDate, renewedId } = params;
  const nextLoans = [...prevLoans];
  const idx = nextLoans.findIndex((item) => item.id === loanId);
  if (idx === -1) return prevLoans;

  const formattedActionDate = formatToSheetDate(actionDate);
  const target = { ...nextLoans[idx], actualDate: formattedActionDate };
  const pen = Math.max(0, Math.round(penalty));

  if (action === 'ชำระแล้ว') {
    target.isPaid = true;
    target.isOverdue = false;
    target.status = 'ชำระแล้ว';
    target.penalty = pen;
    target.paidPrincipal = target.principal;
    target.paidInterest = target.expectedInterest + pen;
    target.paidAmount = target.principal + target.expectedInterest + pen;
  } else if (action === 'โดนบิด') {
    target.isScam = true;
    target.isOverdue = false;
    target.status = 'โดนบิด';
  } else if (action === 'ต่อดอก') {
    target.isRenewed = true;
    target.isOverdue = false;
    target.status = 'ต่อดอก';
    target.penalty = pen;
    target.paidInterest = target.expectedInterest + pen;
    target.paidAmount = target.expectedInterest + pen;

    const startD = renewFromDate ?? actionDate;
    const days = target.daysBorrowed || 7;
    const newDue = addDays(startD, days);

    nextLoans.push(
      createOptimisticLoan({
        id: renewedId || 'R' + Date.now().toString().slice(-6),
        name: target.name,
        principal: target.principal,
        borrowDate: formatToSheetDate(startD),
        dueDate: formatToSheetDate(newDue),
        daysBorrowed: days,
        interestRate: target.interestRate,
        expectedInterest: target.expectedInterest,
        totalExpected: target.principal + target.expectedInterest,
        historicalRenewalCount: target.historicalRenewalCount + 1,
        historicalRenewalInterest:
          target.historicalRenewalInterest + target.expectedInterest + pen,
      })
    );
  }

  nextLoans[idx] = target;
  return nextLoans;
}
