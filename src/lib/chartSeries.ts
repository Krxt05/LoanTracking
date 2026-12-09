// ─────────────────────────────────────────────────────────────
// lib/chartSeries.ts — Pure functions สร้างชุดข้อมูลกราฟพอร์ต กระแสเงินสด และสรุปรายสัปดาห์/เดือน
// ─────────────────────────────────────────────────────────────
import type { LoanRecord } from '../types/loan';
import { addDays, parseSheetDate, startOfDay } from './format';
import { isLoanActive } from './loanCalc';

export interface PortfolioPoint {
  ms: number;
  label: string;
  portfolio?: number;
  forecast?: number;
  earned: number;
  scam: number;
  withdrawn: number;
  isForecast: boolean;
  noteNames: string[];
}

/** สร้างซีรีส์กราฟการเติบโตของพอร์ต (ข้อมูลจริง + เส้นประคาดการณ์) */
export function buildPortfolioSeries(
  loans: LoanRecord[],
  capital: number,
  now: Date = new Date()
): PortfolioPoint[] {
  const today = startOfDay(now);
  const byMs = new Map<number, { earned: number; scam: number; withdrawn: number; names: string[] }>();

  const getBucket = (ms: number) => {
    let b = byMs.get(ms);
    if (!b) {
      b = { earned: 0, scam: 0, withdrawn: 0, names: [] };
      byMs.set(ms, b);
    }
    return b;
  };

  for (const l of loans) {
    if (l.isWithdrawn) {
      const d = parseSheetDate(l.actualDate || l.borrowDate);
      if (!d) continue;
      const b = getBucket(d.getTime());
      b.withdrawn += l.principal;
      b.names.push(`เบิก: ${l.name}`);
    } else if (l.isScam) {
      const d = parseSheetDate(l.actualDate || l.dueDate || l.borrowDate);
      if (!d) continue;
      const b = getBucket(d.getTime());
      b.scam += l.principal;
      b.names.push(`บิด: ${l.name}`);
    } else if (l.isPaid || l.isRenewed) {
      const d = parseSheetDate(l.actualDate || l.dueDate);
      if (!d) continue;
      getBucket(d.getTime()).earned += l.paidInterest;
    }
  }

  let running = capital;
  const sortedMs = Array.from(byMs.keys()).sort((a, b) => a - b);
  const historical: PortfolioPoint[] = sortedMs.map((ms) => {
    const b = byMs.get(ms)!;
    running += b.earned - b.scam - b.withdrawn;
    const d = new Date(ms);
    return {
      ms,
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      portfolio: running,
      earned: b.earned,
      scam: b.scam,
      withdrawn: b.withdrawn,
      isForecast: false,
      noteNames: b.names,
    };
  });

  const fcMap = new Map<number, { exp: number; names: string[] }>();
  for (const l of loans) {
    if (!isLoanActive(l)) continue;
    const d = parseSheetDate(l.dueDate);
    if (!d || d.getTime() < today.getTime()) continue;
    const cur = fcMap.get(d.getTime()) ?? { exp: 0, names: [] };
    cur.exp += l.expectedInterest;
    cur.names.push(l.name);
    fcMap.set(d.getTime(), cur);
  }

  const fcSorted = Array.from(fcMap.keys()).sort((a, b) => a - b);
  if (historical.length > 0 && fcSorted.length > 0) {
    historical[historical.length - 1].forecast = historical[historical.length - 1].portfolio;
  }

  let fcRunning = running;
  const forecast: PortfolioPoint[] = fcSorted.map((ms) => {
    const b = fcMap.get(ms)!;
    fcRunning += b.exp;
    const d = new Date(ms);
    return {
      ms,
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      forecast: fcRunning,
      earned: b.exp,
      scam: 0,
      withdrawn: 0,
      isForecast: true,
      noteNames: b.names,
    };
  });

  return [...historical, ...forecast];
}

export interface DailyCashflowPoint {
  fullDate: string;
  label: string;
  ms: number;
  expectedInterest: number;
  receivedInterest: number;
}

/** สร้างข้อมูลกระแสเงินสดรายวัน (ดอกที่คาดว่าจะได้ vs ดอกที่รับจริง) */
export function buildDailyCashflowSeries(loans: LoanRecord[], limit = 21): DailyCashflowPoint[] {
  const map = new Map<number, { fullDate: string; expected: number; received: number }>();

  const touch = (d: Date, rawStr: string) => {
    const ms = d.getTime();
    let item = map.get(ms);
    if (!item) {
      item = { fullDate: rawStr, expected: 0, received: 0 };
      map.set(ms, item);
    }
    return item;
  };

  for (const l of loans) {
    if (l.isWithdrawn) continue;
    const due = parseSheetDate(l.dueDate);
    if (due) touch(due, l.dueDate).expected += l.expectedInterest;

    if ((l.isPaid || l.isRenewed) && l.actualDate) {
      const act = parseSheetDate(l.actualDate);
      if (act) touch(act, l.actualDate).received += l.paidInterest;
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a - b)
    .slice(-limit)
    .map(([ms, v]) => {
      const d = new Date(ms);
      return {
        fullDate: v.fullDate,
        label: `${d.getDate()}/${d.getMonth() + 1}`,
        ms,
        expectedInterest: v.expected,
        receivedInterest: v.received,
      };
    });
}

export interface PeriodProfitRow {
  key: string;
  label: string;
  isCurrent: boolean;
  interest: number;
  scam: number;
  withdrawn: number;
  realProfit: number;
  count: number;
}

/** สรุปกำไรรายสัปดาห์ (จันทร์ - อาทิตย์) */
export function buildWeeklySummary(loans: LoanRecord[], now: Date = new Date()): PeriodProfitRow[] {
  const getMonday = (d: Date): Date => {
    const day = d.getDay();
    return addDays(d, day === 0 ? -6 : 1 - day);
  };
  const keyOf = (m: Date) =>
    `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`;

  const buckets = new Map<string, { mon: Date; interest: number; scam: number; withdrawn: number; count: number }>();
  const touch = (d: Date) => {
    const mon = getMonday(d);
    const k = keyOf(mon);
    let b = buckets.get(k);
    if (!b) {
      b = { mon, interest: 0, scam: 0, withdrawn: 0, count: 0 };
      buckets.set(k, b);
    }
    return b;
  };

  for (const l of loans) {
    if ((l.isPaid || l.isRenewed) && l.actualDate) {
      const d = parseSheetDate(l.actualDate);
      if (d) {
        const b = touch(d);
        b.interest += l.paidInterest;
        b.count += 1;
      }
    } else if (l.isScam) {
      const d = parseSheetDate(l.actualDate || l.dueDate || l.borrowDate);
      if (d) touch(d).scam += l.principal;
    } else if (l.isWithdrawn) {
      const d = parseSheetDate(l.actualDate || l.borrowDate);
      if (d) touch(d).withdrawn += l.principal;
    }
  }

  const currentKey = keyOf(getMonday(startOfDay(now)));
  const fmt = (d: Date) => d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });

  return Array.from(buckets.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, b]) => ({
      key,
      label: `${fmt(b.mon)} – ${fmt(addDays(b.mon, 6))}`,
      isCurrent: key === currentKey,
      interest: b.interest,
      scam: b.scam,
      withdrawn: b.withdrawn,
      realProfit: b.interest - b.scam,
      count: b.count,
    }));
}

/** สรุปกำไรรายเดือน */
export function buildMonthlySummary(loans: LoanRecord[], now: Date = new Date()): PeriodProfitRow[] {
  const buckets = new Map<string, { year: number; month: number; interest: number; scam: number; withdrawn: number; count: number }>();
  const touch = (d: Date) => {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    let b = buckets.get(key);
    if (!b) {
      b = { year: d.getFullYear(), month: d.getMonth(), interest: 0, scam: 0, withdrawn: 0, count: 0 };
      buckets.set(key, b);
    }
    return b;
  };

  for (const l of loans) {
    if ((l.isPaid || l.isRenewed) && l.actualDate) {
      const d = parseSheetDate(l.actualDate);
      if (d) {
        const b = touch(d);
        b.interest += l.paidInterest;
        b.count += 1;
      }
    } else if (l.isScam) {
      const d = parseSheetDate(l.actualDate || l.dueDate || l.borrowDate);
      if (d) touch(d).scam += l.principal;
    } else if (l.isWithdrawn) {
      const d = parseSheetDate(l.actualDate || l.borrowDate);
      if (d) touch(d).withdrawn += l.principal;
    }
  }

  const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  return Array.from(buckets.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, b]) => ({
      key,
      label: new Date(b.year, b.month, 1).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }),
      isCurrent: key === currentKey,
      interest: b.interest,
      scam: b.scam,
      withdrawn: b.withdrawn,
      realProfit: b.interest - b.scam,
      count: b.count,
    }));
}
