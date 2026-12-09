// ─────────────────────────────────────────────────────────────
// lib/analytics.ts — Pure functions สำหรับจัดคิวทวงหนี้ ประวัติรายคน และดอกสำรองกันความเสี่ยง
// ─────────────────────────────────────────────────────────────
import type { CustomerSummary, DashboardSummary, LoanRecord } from '../types/loan';
import { addDays, diffCalendarDays, parseSheetDate, startOfDay } from './format';
import { isLoanActive } from './loanCalc';

export {
  buildDailyCashflowSeries,
  buildMonthlySummary,
  buildPortfolioSeries,
  buildWeeklySummary,
  type DailyCashflowPoint,
  type PeriodProfitRow,
  type PortfolioPoint,
} from './chartSeries';

export interface TodayQueues {
  overdue: LoanRecord[];
  dueToday: LoanRecord[];
  dueTomorrow: LoanRecord[];
  upcoming: LoanRecord[];
}

/** แยกและจัดเรียงคิวงานทวงหนี้ประจำวัน */
export function groupLoansForToday(loans: LoanRecord[], now: Date = new Date()): TodayQueues {
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);

  const overdue: LoanRecord[] = [];
  const dueToday: LoanRecord[] = [];
  const dueTomorrow: LoanRecord[] = [];
  const upcoming: LoanRecord[] = [];

  for (const loan of loans) {
    if (!isLoanActive(loan)) continue;
    const due = parseSheetDate(loan.dueDate);
    if (!due) {
      upcoming.push(loan);
      continue;
    }

    const diff = diffCalendarDays(due, today);
    if (diff < 0 || loan.isOverdue) {
      overdue.push(loan);
    } else if (diff === 0) {
      dueToday.push(loan);
    } else if (due.getTime() === tomorrow.getTime()) {
      dueTomorrow.push(loan);
    } else {
      upcoming.push(loan);
    }
  }

  overdue.sort((a, b) => b.daysLate - a.daysLate || b.totalExpected - a.totalExpected);
  dueToday.sort((a, b) => b.totalExpected - a.totalExpected);
  dueTomorrow.sort((a, b) => b.totalExpected - a.totalExpected);
  upcoming.sort((a, b) => {
    const da = parseSheetDate(a.dueDate)?.getTime() ?? Infinity;
    const db = parseSheetDate(b.dueDate)?.getTime() ?? Infinity;
    return da - db;
  });

  return { overdue, dueToday, dueTomorrow, upcoming };
}

/** สร้างโปรไฟล์สรุปรายคน (ไม่รวมแถว "เบิก") */
export function buildCustomerSummaries(loans: LoanRecord[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  for (const l of loans) {
    if (l.isWithdrawn) continue;
    const key = l.name.trim();
    if (!key) continue;

    let entry = map.get(key);
    if (!entry) {
      entry = {
        name: key,
        activeLoans: [],
        historyLoans: [],
        activePrincipal: 0,
        totalEarnedInterest: 0,
        totalRenewals: 0,
        completedCount: 0,
        lateCount: 0,
        hasScam: false,
        scamPrincipal: 0,
        lastPrincipal: l.principal || 1000,
        lastDaysBorrowed: l.daysBorrowed || 7,
        lastBorrowDate: l.borrowDate,
        tier: 'new',
      };
      map.set(key, entry);
    }

    if (isLoanActive(l)) {
      entry.activeLoans.push(l);
      entry.activePrincipal += l.principal;
    } else {
      entry.historyLoans.push(l);
    }

    if (l.isPaid || l.isRenewed) entry.totalEarnedInterest += l.paidInterest;
    if (l.isRenewed) entry.totalRenewals += 1;
    if (l.isPaid) entry.completedCount += 1;
    if (l.daysLate > 0 || l.penalty > 0) entry.lateCount += 1;
    if (l.isScam) {
      entry.hasScam = true;
      entry.scamPrincipal += l.principal;
    }

    if (l.principal > 0) entry.lastPrincipal = l.principal;
    if (l.daysBorrowed > 0) entry.lastDaysBorrowed = l.daysBorrowed;
    if (l.borrowDate) entry.lastBorrowDate = l.borrowDate;
  }

  return Array.from(map.values())
    .map((c) => {
      const score = c.completedCount + c.totalRenewals;
      const tier: CustomerSummary['tier'] = c.hasScam
        ? 'blacklist'
        : score >= 5
          ? 'vip'
          : score >= 2
            ? 'regular'
            : 'new';
      return { ...c, historyLoans: [...c.historyLoans].reverse(), tier };
    })
    .sort((a, b) => {
      if ((a.activeLoans.length > 0) !== (b.activeLoans.length > 0)) {
        return a.activeLoans.length > 0 ? -1 : 1;
      }
      return b.totalEarnedInterest - a.totalEarnedInterest;
    });
}

export interface ReserveItem {
  loan: LoanRecord;
  locked: number;
  excess: number;
  recoveryPct: number;
  remaining: number;
  renewalsNeeded: number;
  isBreakEven: boolean;
}

export interface ScamAnalysisItem {
  id: string;
  name: string;
  principal: number;
  interestAbsorbed: number;
  renewalCount: number;
  netLoss: number;
}

export interface ReserveAnalysis {
  totalLocked: number;
  safeWithdrawable: number;
  coverageRatio: number;
  items: ReserveItem[];
  scamItems: ScamAnalysisItem[];
  totalScamPrincipal: number;
  totalInterestAbsorbed: number;
  totalNetLoss: number;
}

/** คำนวณดอกสำรองกันความเสี่ยง และยอดเงินสดที่เบิกไปใช้ได้ปลอดภัย */
export function computeReserveAnalysis(
  loans: LoanRecord[],
  summary: DashboardSummary
): ReserveAnalysis {
  const latestActiveByName = new Map<string, LoanRecord>();
  for (const l of loans) {
    if (isLoanActive(l) && l.historicalRenewalCount > 0) {
      const prev = latestActiveByName.get(l.name);
      if (!prev || l.historicalRenewalCount >= prev.historicalRenewalCount) {
        latestActiveByName.set(l.name, l);
      }
    }
  }

  const items: ReserveItem[] = Array.from(latestActiveByName.values())
    .map((l) => {
      const isBreakEven = l.historicalRenewalInterest >= l.principal;
      const locked = Math.min(l.historicalRenewalInterest, l.principal);
      const excess = Math.max(0, l.historicalRenewalInterest - l.principal);
      const recoveryPct =
        l.principal > 0 ? Math.min(100, (l.historicalRenewalInterest / l.principal) * 100) : 0;
      const remaining = Math.max(0, l.principal - l.historicalRenewalInterest);
      const renewalsNeeded =
        l.expectedInterest > 0 ? Math.ceil(remaining / l.expectedInterest) : 0;
      return { loan: l, locked, excess, recoveryPct, remaining, renewalsNeeded, isBreakEven };
    })
    .sort((a, b) => {
      if (a.isBreakEven !== b.isBreakEven) return a.isBreakEven ? 1 : -1;
      return a.recoveryPct - b.recoveryPct;
    });

  const totalLocked = items.reduce((s, i) => s + i.locked, 0);
  const safeWithdrawable = Math.max(0, summary.available - totalLocked);
  const totalCollected = items.reduce((s, i) => s + i.loan.historicalRenewalInterest, 0);
  const totalRiskPrincipal = items.reduce((s, i) => s + i.loan.principal, 0);
  const coverageRatio = totalRiskPrincipal > 0 ? (totalCollected / totalRiskPrincipal) * 100 : 0;

  const scamItems: ScamAnalysisItem[] = loans
    .filter((l) => l.isScam)
    .map((l) => ({
      id: l.id,
      name: l.name,
      principal: l.principal,
      interestAbsorbed: l.historicalRenewalInterest,
      renewalCount: l.historicalRenewalCount,
      netLoss: l.principal - l.historicalRenewalInterest,
    }));

  const totalScamPrincipal = scamItems.reduce((s, i) => s + i.principal, 0);
  const totalInterestAbsorbed = scamItems.reduce((s, i) => s + i.interestAbsorbed, 0);

  return {
    totalLocked,
    safeWithdrawable,
    coverageRatio,
    items,
    scamItems,
    totalScamPrincipal,
    totalInterestAbsorbed,
    totalNetLoss: totalScamPrincipal - totalInterestAbsorbed,
  };
}
