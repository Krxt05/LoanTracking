// ─────────────────────────────────────────────────────────────
// services/writeQueue.ts — คิวบันทึกข้อมูลปลอดภัยพร้อมป้องกันการส่งซ้ำ (Anti-Duplicate)
// ─────────────────────────────────────────────────────────────
import type { LoanRecord, LoanStatusAction } from '../types/loan';
import { applyOptimisticSettle, createOptimisticLoan } from '../lib/optimistic';

const WRITE_QUEUE_KEY = 'lt_write_queue_v1';
const CONFIRMED_OPS_KEY = 'lt_confirmed_ops_v1';
export const CONFIRMED_OP_TTL_MS = 90_000;

export type WritePayload =
  | {
      kind: 'settle';
      loanId: string;
      loanName: string;
      action: LoanStatusAction;
      actionDateStr: string;
      actionDateIso: string;
      penalty: number;
      renewFromDateStr?: string;
      renewFromDateIso?: string;
      optimisticRenewedId?: string;
    }
  | {
      kind: 'new_loan';
      optimisticId: string;
      loanData: {
        name: string;
        principal: number;
        borrowDate: string;
        dueDate: string;
        daysBorrowed: number;
        interestRate: number;
        note?: string;
      };
      expectedInterest: number;
      baselineMatchCount: number;
    }
  | {
      kind: 'withdraw';
      optimisticId: string;
      loanData: {
        name: string;
        principal: number;
        borrowDate: string;
        dueDate: string;
        daysBorrowed: 0;
        interestRate: 0;
        status: 'เบิก';
      };
      baselineMatchCount: number;
    }
  | {
      kind: 'edit_loan';
      loanId: string;
      loanName: string;
      editData: {
        principal: number;
        borrowDate: string;
        dueDate: string;
        daysBorrowed: number;
        interestRate: number;
        expectedInterest: number;
      };
    };

export type QueuedItemState = 'queued_offline' | 'sending' | 'failed';

export interface QueuedWriteOp {
  opId: string;
  dedupeKey: string;
  createdAt: number;
  lastAttemptAt?: number;
  attempts: number;
  ambiguousInFlight?: boolean;
  state: QueuedItemState;
  label: string;
  payload: WritePayload;
}

export interface ConfirmedWriteOp {
  opId: string;
  confirmedAt: number;
  payload: WritePayload;
}

export function readWriteQueue(): QueuedWriteOp[] {
  try {
    const raw = localStorage.getItem(WRITE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // หากแอปเคยถูกปิดกลางคันขณะ state === 'sending' ให้เปลี่ยนเป็น 'failed'
    // เพื่อบังคับตรวจ CSV ก่อนลองส่งใหม่ ป้องกันการบันทึกซ้ำเบิ้ล
    return (parsed as QueuedWriteOp[]).map((item) =>
      item.state === 'sending'
        ? { ...item, state: 'failed', ambiguousInFlight: true }
        : item
    );
  } catch {
    return [];
  }
}

export function saveWriteQueue(queue: QueuedWriteOp[]): void {
  try {
    if (queue.length === 0) {
      localStorage.removeItem(WRITE_QUEUE_KEY);
    } else {
      localStorage.setItem(WRITE_QUEUE_KEY, JSON.stringify(queue));
    }
  } catch {
    // ignore
  }
}

export function readConfirmedOps(nowMs: number = Date.now()): ConfirmedWriteOp[] {
  try {
    const raw = localStorage.getItem(CONFIRMED_OPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as ConfirmedWriteOp[]).filter(
      (op) => nowMs - op.confirmedAt < CONFIRMED_OP_TTL_MS
    );
  } catch {
    return [];
  }
}

export function saveConfirmedOps(ops: ConfirmedWriteOp[]): void {
  try {
    if (ops.length === 0) {
      localStorage.removeItem(CONFIRMED_OPS_KEY);
    } else {
      localStorage.setItem(CONFIRMED_OPS_KEY, JSON.stringify(ops));
    }
  } catch {
    // ignore
  }
}

/** นับจำนวนแถวที่ตรงกับรายการปล่อยกู้ใหม่ในฐานข้อมูลปัจจุบัน (ใช้วัดว่าเขียนเข้าชีตแล้วหรือยัง) */
export function countMatchingLoanRows(
  loans: LoanRecord[],
  match: { name: string; principal: number; borrowDate: string; dueDate: string }
): number {
  const targetName = match.name.trim().toLowerCase();
  let count = 0;
  for (const l of loans) {
    if (l.isWithdrawn) continue;
    // ไม่นับแถว optimistic ชั่วคราวที่ยังไม่ได้มาจากชีตจริง
    if (l.id.startsWith('TMP_')) continue;
    if (
      l.name.trim().toLowerCase() === targetName &&
      Math.round(l.principal) === Math.round(match.principal) &&
      l.borrowDate === match.borrowDate &&
      l.dueDate === match.dueDate
    ) {
      count += 1;
    }
  }
  return count;
}

/** นับจำนวนแถวเบิกเงินที่ตรงกันในชีตจริง */
export function countMatchingWithdrawRows(
  loans: LoanRecord[],
  match: { name: string; principal: number; borrowDate: string }
): number {
  const targetName = match.name.trim().toLowerCase();
  let count = 0;
  for (const l of loans) {
    if (!l.isWithdrawn || l.id.startsWith('TMP_')) continue;
    if (
      l.name.trim().toLowerCase() === targetName &&
      Math.round(l.principal) === Math.round(match.principal) &&
      l.borrowDate === match.borrowDate
    ) {
      count += 1;
    }
  }
  return count;
}

/**
 * ตรวจสอบกับข้อมูล CSV ล่าสุดว่า operation นี้ถูกบันทึกลง Google Sheets ไปแล้วหรือยัง
 * ใช้ป้องกันการส่งซ้ำ (Idempotency / Anti-Duplicate) และใช้เช็คเมื่อ CSV CDN อัปเดตตามทันแล้ว
 */
export function isWritePayloadInCsv(csvLoans: LoanRecord[], payload: WritePayload): boolean {
  switch (payload.kind) {
    case 'settle': {
      const target = csvLoans.find((l) => l.id === payload.loanId);
      if (!target) return false;
      if (payload.action === 'ชำระแล้ว') return target.isPaid;
      if (payload.action === 'ต่อดอก') return target.isRenewed;
      if (payload.action === 'โดนบิด') return target.isScam;
      return false;
    }
    case 'new_loan': {
      const count = countMatchingLoanRows(csvLoans, payload.loanData);
      return count > payload.baselineMatchCount;
    }
    case 'withdraw': {
      const count = countMatchingWithdrawRows(csvLoans, payload.loanData);
      return count > payload.baselineMatchCount;
    }
    case 'edit_loan': {
      const target = csvLoans.find((l) => l.id === payload.loanId);
      if (!target) return false;
      const e = payload.editData;
      return (
        Math.round(target.principal) === Math.round(e.principal) &&
        target.borrowDate === e.borrowDate &&
        target.dueDate === e.dueDate &&
        Math.round(target.daysBorrowed) === Math.round(e.daysBorrowed) &&
        Math.round(target.interestRate * 100) === Math.round(e.interestRate * 100)
      );
    }
  }
}

/** จำลองผลลัพธ์ของ WritePayload ลงบนรายการ loans (Optimistic Overlay) */
export function applyWritePayloadToLoans(
  loans: LoanRecord[],
  payload: WritePayload
): LoanRecord[] {
  switch (payload.kind) {
    case 'settle': {
      const target = loans.find((l) => l.id === payload.loanId);
      if (!target || target.isPaid || target.isRenewed || target.isScam) {
        return loans;
      }
      return applyOptimisticSettle(loans, {
        loanId: payload.loanId,
        action: payload.action,
        actionDate: new Date(payload.actionDateIso),
        penalty: payload.penalty,
        renewFromDate: payload.renewFromDateIso
          ? new Date(payload.renewFromDateIso)
          : undefined,
        renewedId: payload.optimisticRenewedId,
      });
    }
    case 'new_loan': {
      if (loans.some((l) => l.id === payload.optimisticId)) return loans;
      const d = payload.loanData;
      return [
        ...loans,
        createOptimisticLoan({
          id: payload.optimisticId,
          name: d.name,
          principal: d.principal,
          borrowDate: d.borrowDate,
          dueDate: d.dueDate,
          daysBorrowed: d.daysBorrowed,
          interestRate: d.interestRate,
          expectedInterest: payload.expectedInterest,
          totalExpected: d.principal + payload.expectedInterest,
          note: d.note || '',
        }),
      ];
    }
    case 'withdraw': {
      if (loans.some((l) => l.id === payload.optimisticId)) return loans;
      const d = payload.loanData;
      return [
        ...loans,
        createOptimisticLoan({
          id: payload.optimisticId,
          name: d.name,
          principal: d.principal,
          borrowDate: d.borrowDate,
          dueDate: d.dueDate,
          actualDate: d.borrowDate,
          status: 'เบิก',
          isWithdrawn: true,
          totalExpected: d.principal,
        }),
      ];
    }
    case 'edit_loan': {
      const e = payload.editData;
      return loans.map((l) =>
        l.id === payload.loanId
          ? {
              ...l,
              principal: e.principal,
              borrowDate: e.borrowDate,
              dueDate: e.dueDate,
              daysBorrowed: e.daysBorrowed,
              interestRate: e.interestRate,
              expectedInterest: e.expectedInterest,
              totalExpected: e.principal + e.expectedInterest + (l.penalty || 0),
            }
          : l
      );
    }
  }
}

/** รวมข้อมูลฐานจาก CSV เข้ากับรายการที่เพิ่งบันทึกสำเร็จ (รอรอบ CDN) และคิวที่รอส่ง */
export function composeEffectiveLoans(
  baseLoans: LoanRecord[],
  confirmedOps: ConfirmedWriteOp[],
  queuedOps: QueuedWriteOp[]
): LoanRecord[] {
  let result = baseLoans;
  for (const c of confirmedOps) {
    if (!isWritePayloadInCsv(result, c.payload)) {
      result = applyWritePayloadToLoans(result, c.payload);
    }
  }
  for (const q of queuedOps) {
    if (!isWritePayloadInCsv(result, q.payload)) {
      result = applyWritePayloadToLoans(result, q.payload);
    }
  }
  return result;
}

/** คืนชุดรหัสสัญญาที่กำลังรอซิงค์หรือเป็นรหัสชั่วคราว (ป้องกันการกดแก้ไข/ปิดยอดซ้ำซ้อน) */
export function collectPendingLoanIds(
  queuedOps: QueuedWriteOp[],
  confirmedOps: ConfirmedWriteOp[]
): Set<string> {
  const ids = new Set<string>();
  for (const q of queuedOps) {
    if (q.payload.kind === 'settle' || q.payload.kind === 'edit_loan') {
      ids.add(q.payload.loanId);
      if (q.payload.kind === 'settle' && q.payload.optimisticRenewedId) {
        ids.add(q.payload.optimisticRenewedId);
      }
    } else {
      ids.add(q.payload.optimisticId);
    }
  }
  for (const c of confirmedOps) {
    if (c.payload.kind === 'new_loan' || c.payload.kind === 'withdraw') {
      ids.add(c.payload.optimisticId);
    } else if (c.payload.kind === 'settle' && c.payload.optimisticRenewedId) {
      ids.add(c.payload.optimisticRenewedId);
    }
  }
  return ids;
}
