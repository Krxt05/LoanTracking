// ─────────────────────────────────────────────────────────────
// services/appCache.ts — Stale-While-Revalidate localStorage Cache
// ช่วยให้เปิดแอปบน iPhone แล้วเห็นตัวเลขจริงทันที (<50ms) โดยไม่ต้องรอ CSV
// ─────────────────────────────────────────────────────────────
import type { LoanRecord } from '../types/loan';
import { parseSheetDate, startOfDay } from '../lib/format';

const APP_DATA_CACHE_KEY = 'lt_appdata_cache_v1';

export interface CachedLoansSnapshot {
  version: 1;
  savedAt: number;
  loans: LoanRecord[];
}

/**
 * ปรับสถานะค้างชำระ (isOverdue / daysLate) ของข้อมูลจากแคชให้ตรงกับวันที่ปัจจุบันเสมอ
 * กรณีเปิดแอปข้ามวันก่อนที่ CSV รอบใหม่จะโหลดเสร็จหรือเปิดขณะออฟไลน์
 */
export function rehydrateLoansForToday(
  loans: LoanRecord[],
  now: Date = new Date()
): LoanRecord[] {
  const todayMs = startOfDay(now).getTime();
  let mutated = false;

  const next = loans.map((loan) => {
    if (loan.isPaid || loan.isScam || loan.isRenewed || loan.isWithdrawn) {
      return loan;
    }
    const parsedDue = parseSheetDate(loan.dueDate);
    if (!parsedDue) return loan;

    const isOverdue = parsedDue.getTime() < todayMs;
    let daysLate = loan.daysLate;
    if (isOverdue) {
      const calcDaysLate = Math.max(1, Math.ceil((todayMs - parsedDue.getTime()) / 86_400_000));
      if (daysLate === 0 || calcDaysLate > daysLate) {
        daysLate = calcDaysLate;
      }
    } else if (daysLate !== 0) {
      daysLate = 0;
    }

    if (isOverdue !== loan.isOverdue || daysLate !== loan.daysLate) {
      mutated = true;
      return { ...loan, isOverdue, daysLate };
    }
    return loan;
  });

  return mutated ? next : loans;
}

export function readCachedLoansSnapshot(): CachedLoansSnapshot | null {
  try {
    const raw = localStorage.getItem(APP_DATA_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedLoansSnapshot;
    if (
      parsed &&
      parsed.version === 1 &&
      typeof parsed.savedAt === 'number' &&
      Array.isArray(parsed.loans)
    ) {
      return {
        version: 1,
        savedAt: parsed.savedAt,
        loans: rehydrateLoansForToday(parsed.loans),
      };
    }
  } catch {
    // แคชเสียหายหรืออ่านไม่ได้ ให้ข้ามไปดึงจากเครือข่ายปกติ
  }
  return null;
}

export function writeCachedLoansSnapshot(loans: LoanRecord[], savedAt: number = Date.now()): void {
  try {
    const payload: CachedLoansSnapshot = {
      version: 1,
      savedAt,
      loans,
    };
    localStorage.setItem(APP_DATA_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // กรณี storage เต็มหรือโหมด Private ที่จำกัด quota
  }
}
