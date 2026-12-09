// ─────────────────────────────────────────────────────────────
// lib/loanCalc.ts — Pure functions สำหรับสูตรดอกเบี้ย ค่าปรับ ต่อดอก และสรุปพอร์ต
//
// กฎธุรกิจหลัก:
//   - ดอกเบี้ยมาตรฐาน: 3 วัน = 15%, 5 วัน = 25%, 7 วัน = 35% (ทั่วไป = วัน × 5%)
//   - กำหนดส่งยอด: ก่อน 16:00 น. ของวันครบกำหนด
//   - ค่าปรับส่งช้าในวันครบ (หลัง 16:00 น.): ชั่วโมงละ 20฿ (ปัดเศษชั่วโมงขึ้น)
//   - ค่าปรับเลยวันครบกำหนด (ข้ามวัน): วันละ 200฿
//   - ต่อดอก: จ่ายเฉพาะดอก (+ ค่าปรับถ้ามี)
//       * ปกติ: วันครบใหม่ = วันครบเดิม + จำนวนวันเดิม
//       * ถ้าโดนปรับรายวัน: วันครบใหม่ = วันที่โดนปรับ + จำนวนวันเดิม
// ─────────────────────────────────────────────────────────────
import type {
  DashboardSummary,
  LoanRecord,
  PenaltyEstimate,
  RolloverCalculation,
} from '../types/loan';
import { addDays, diffCalendarDays, parseSheetDate, startOfDay } from './format';

export const STANDARD_LOAN_PLANS = [
  { days: 3, rate: 15, label: '3 วัน' },
  { days: 5, rate: 25, label: '5 วัน' },
  { days: 7, rate: 35, label: '7 วัน' },
] as const;

export const PRINCIPAL_PRESETS = [500, 1000, 1500, 2000, 2500, 3000, 5000] as const;

export const DEADLINE_HOUR = 16; // 16:00 น.
export const HOURLY_PENALTY_BAHT = 20;
export const DAILY_PENALTY_BAHT = 200;

/** คืนอัตราดอกเบี้ย (%) ตามจำนวนวันยืม */
export function getStandardRateForDays(days: number): number {
  if (days === 3) return 15;
  if (days === 5) return 25;
  if (days === 7) return 35;
  return Math.max(0, days * 5);
}

/** คำนวณดอกเบี้ยเป็นบาท */
export function calculateInterest(principal: number, interestRate: number): number {
  if (!Number.isFinite(principal) || !Number.isFinite(interestRate)) return 0;
  return Math.round((Math.max(0, principal) * Math.max(0, interestRate)) / 100);
}

/** เช็คว่ารายการนี้ยังเปิดอยู่ (ต้องตามเก็บ) หรือไม่ */
export function isLoanActive(loan: LoanRecord): boolean {
  return !loan.isPaid && !loan.isScam && !loan.isRenewed && !loan.isWithdrawn;
}

/**
 * ประเมินค่าปรับอัตโนมัติตามเวลาจริงเทียบกับวันครบกำหนดและเส้นตาย 16:00 น.
 */
export function estimateLoanPenalty(loan: LoanRecord, now: Date = new Date()): PenaltyEstimate {
  if (!isLoanActive(loan)) {
    return { type: 'none', hoursLate: 0, daysLate: 0, suggestedAmount: 0, label: 'รายการปิดแล้ว' };
  }

  const due = parseSheetDate(loan.dueDate);
  if (!due) {
    return { type: 'none', hoursLate: 0, daysLate: 0, suggestedAmount: 0, label: 'ไม่ระบุวันครบกำหนด' };
  }

  const lateDays = diffCalendarDays(now, due);

  // เลยวันครบกำหนด (ข้ามวัน) → วันละ 200฿
  if (lateDays > 0) {
    const days = Math.max(lateDays, loan.daysLate || 0);
    return {
      type: 'daily',
      hoursLate: 0,
      daysLate: days,
      suggestedAmount: days * DAILY_PENALTY_BAHT,
      label: `เลยกำหนด ${days} วัน (ปรับวันละ ${DAILY_PENALTY_BAHT}฿)`,
    };
  }

  // ครบกำหนดวันนี้ และเวลาปัจจุบันเลย 16:00 น. → ชั่วโมงละ 20฿
  if (lateDays === 0) {
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const deadlineMinutes = DEADLINE_HOUR * 60;
    if (currentMinutes > deadlineMinutes) {
      const hoursLate = Math.ceil((currentMinutes - deadlineMinutes) / 60);
      return {
        type: 'hourly',
        hoursLate,
        daysLate: 0,
        suggestedAmount: hoursLate * HOURLY_PENALTY_BAHT,
        label: `เลย 16:00 น. มา ${hoursLate} ชม. (ปรับ ชม.ละ ${HOURLY_PENALTY_BAHT}฿)`,
      };
    }
  }

  return {
    type: 'none',
    hoursLate: 0,
    daysLate: 0,
    suggestedAmount: 0,
    label: lateDays === 0 ? 'ครบวันนี้ · ส่งก่อน 16:00 ไม่เสียค่าปรับ' : 'ยังไม่ถึงกำหนด',
  };
}

/**
 * คำนวณยอดและวันครบกำหนดใหม่สำหรับการ "ต่อดอก"
 *   - ปกติ: วันเริ่มรอบใหม่ = วันครบเดิม → วันครบใหม่ = วันครบเดิม + จำนวนวันเดิม
 *   - ถ้าโดนปรับรายวัน: วันเริ่มรอบใหม่ = วันที่โดนปรับ (actionDate) → วันครบใหม่ = วันที่โดนปรับ + จำนวนวันเดิม
 */
export function calculateRollover(
  loan: LoanRecord,
  penaltyAmount: number,
  actionDate: Date = new Date(),
  basisOverride?: 'due-date' | 'penalty-date'
): RolloverCalculation {
  const days = loan.daysBorrowed > 0 ? loan.daysBorrowed : 7;
  const dueDateObj = parseSheetDate(loan.dueDate) ?? startOfDay(actionDate);
  const actionDay = startOfDay(actionDate);

  const isPastDue = diffCalendarDays(actionDay, dueDateObj) > 0;
  const hasDailyPenalty = isPastDue && penaltyAmount >= DAILY_PENALTY_BAHT;

  const basis: 'due-date' | 'penalty-date' =
    basisOverride ?? (hasDailyPenalty ? 'penalty-date' : 'due-date');

  const renewFromDate = basis === 'penalty-date' ? actionDay : dueDateObj;
  const newDueDate = addDays(renewFromDate, days);

  return {
    payAmount: Math.max(0, loan.expectedInterest + penaltyAmount),
    renewFromDate,
    newDueDate,
    basis,
  };
}

/** คำนวณเวลาที่เหลือก่อนถึง 16:00 น. ของวันนี้ */
export function getDeadlineCountdown(now: Date = new Date()): {
  isPastDeadline: boolean;
  hours: number;
  minutes: number;
  currentHourlyPenalty: number;
  text: string;
} {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const deadlineMinutes = DEADLINE_HOUR * 60;

  if (currentMinutes <= deadlineMinutes) {
    const diff = deadlineMinutes - currentMinutes;
    const hours = Math.floor(diff / 60);
    const minutes = diff % 60;
    return {
      isPastDeadline: false,
      hours,
      minutes,
      currentHourlyPenalty: 0,
      text: hours > 0 ? `เหลือเวลา ${hours} ชม. ${minutes} นาที ถึง 16:00` : `เหลืออีก ${minutes} นาที ถึง 16:00!`,
    };
  }

  const past = currentMinutes - deadlineMinutes;
  const hours = Math.floor(past / 60);
  const minutes = past % 60;
  const billedHours = Math.ceil(past / 60);
  return {
    isPastDeadline: true,
    hours,
    minutes,
    currentHourlyPenalty: billedHours * HOURLY_PENALTY_BAHT,
    text: `เลย 16:00 มา ${hours > 0 ? `${hours} ชม. ` : ''}${minutes} นาที (ปรับ +${billedHours * HOURLY_PENALTY_BAHT}฿)`,
  };
}

/**
 * สรุปตัวเลขการเงินของพอร์ตทั้งหมดจากรายการกู้ + ทุนตั้งต้น
 *   วงเงินพอร์ต (totalLimit) = ทุน + ดอกรับแล้ว − โดนบิด − เบิก
 *   เงินสดในบัญชี (available) = วงเงินพอร์ต − ต้นที่ปล่อยอยู่ข้างนอก
 *   กำไรจริง (realProfit)    = ดอกรับแล้ว − ต้นโดนบิด (กำไรจากการดำเนินงานจริง)
 */
export function computeSummary(loans: LoanRecord[], capital: number): DashboardSummary {
  let paidPrincipal = 0;
  let paidInterest = 0;
  let unpaidPrincipal = 0;
  let unpaidInterest = 0;
  let scamPrincipal = 0;
  let withdrawnTotal = 0;
  let activeCount = 0;
  let scamCount = 0;

  for (const l of loans) {
    if (l.isWithdrawn) {
      withdrawnTotal += l.principal;
    } else if (l.isScam) {
      scamPrincipal += l.principal;
      scamCount += 1;
    } else if (l.isPaid) {
      paidPrincipal += l.paidPrincipal;
      paidInterest += l.paidInterest;
    } else if (l.isRenewed) {
      paidInterest += l.paidInterest;
    } else {
      unpaidPrincipal += l.principal;
      unpaidInterest += l.expectedInterest;
      activeCount += 1;
    }
  }

  const realProfit = paidInterest - scamPrincipal;
  const netProfit = realProfit - withdrawnTotal;
  const totalLimit = capital + netProfit;
  const totalExpected = unpaidPrincipal + unpaidInterest;

  return {
    available: totalLimit - unpaidPrincipal,
    totalLimit,
    profitPct: capital > 0 ? (realProfit / capital) * 100 : 0,
    grossProfit: paidInterest,
    realProfit,
    netProfit,
    withdrawn: withdrawnTotal,
    totalExpected,
    totalPaid: paidPrincipal + paidInterest,
    totalUnpaid: totalExpected,
    totalBorrowed: paidPrincipal + unpaidPrincipal + scamPrincipal,
    totalInterest: paidInterest + unpaidInterest,
    paidPrincipal,
    paidInterest,
    unpaidPrincipal,
    unpaidInterest,
    scamPrincipal,
    activeCount,
    scamCount,
  };
}
