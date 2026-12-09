// ─────────────────────────────────────────────────────────────
// lib/reminder.ts — Pure functions สำหรับสร้างข้อความทวงหนี้ผ่าน Messenger
// หมายเหตุ: ห้ามใส่เลขบัญชีจริงในซอร์สโค้ดเด็ดขาด (repo เป็น public)
//           ข้อความจริงพร้อมเลขบัญชีจะถูกเก็บใน Vercel KV (/api/reminder)
// ─────────────────────────────────────────────────────────────
import type { LoanRecord, PenaltyEstimate } from '../types/loan';

export const DEFAULT_REMINDER_TEMPLATE = `🚨วันนี้มีส่งยอด {ยอด} ก่อน 16.00 นะครับ ช้าปรับชั่วโมงละ20 เลทวันถัดไปปรับวันละ200นะครับ😊 หากไม่สะดวกปิดยอดสามารถต่อดอกได้ครับ (ต่อดอกส่ง {ดอก})
————————————-
(ตั้งค่าเลขบัญชีและชื่อบัญชีได้ที่แท็บ "ตั้งค่า" → ข้อความทวงหนี้)
ส่งยอดบช.นี้นะครับ`;

export const REMINDER_TOKENS = [
  { token: '{ยอด}', desc: 'ยอดปิดรวม (ต้น+ดอก+ค่าปรับ)' },
  { token: '{ต้น}', desc: 'เงินต้น' },
  { token: '{ดอก}', desc: 'ดอกเบี้ยรอบนี้' },
  { token: '{ต่อดอก}', desc: 'ยอดต่อดอกรวมค่าปรับ' },
  { token: '{ค่าปรับ}', desc: 'ค่าปรับปัจจุบัน' },
  { token: '{ชื่อ}', desc: 'ชื่อผู้กู้' },
  { token: '{กำหนด}', desc: 'วันครบกำหนด' },
] as const;

export type ReminderMode = 'standard' | 'late-with-penalty';

/** ดึงส่วนท้ายข้อความ (เช่น เส้นคั่น + เลขบัญชีที่ผู้ใช้บันทึกไว้ใน KV) */
function extractPaymentFooter(template: string): string {
  const dividerIdx = template.indexOf('———');
  if (dividerIdx !== -1) {
    return template.slice(dividerIdx).trim();
  }
  const lines = template.split('\n');
  if (lines.length >= 3) {
    return lines.slice(1).join('\n').trim();
  }
  return '';
}

/** แปลง template ข้อความทวงหนี้ด้วยข้อมูลจริงของสัญญากู้ */
export function renderReminderMessage(
  template: string,
  loan: LoanRecord,
  options?: {
    mode?: ReminderMode;
    penaltyEstimate?: PenaltyEstimate;
    customPenalty?: number;
  }
): string {
  const n = (v: number) => String(Math.round(v));
  const mode = options?.mode ?? 'standard';
  const est = options?.penaltyEstimate;
  const penalty =
    options?.customPenalty !== undefined
      ? options.customPenalty
      : mode === 'late-with-penalty' && est
        ? est.suggestedAmount
        : loan.penalty || 0;

  const closeTotal = loan.principal + loan.expectedInterest + penalty;
  const renewTotal = loan.expectedInterest + penalty;

  if (mode === 'late-with-penalty' && penalty > 0) {
    const footer = extractPaymentFooter(template);
    const reason =
      est?.type === 'daily'
        ? `เลยกำหนดชำระ ${est.daysLate} วัน (ค่าปรับ ${n(penalty)}฿)`
        : est?.type === 'hourly'
          ? `เลยเวลา 16.00 น. ${est.hoursLate} ชม. (ค่าปรับ ${n(penalty)}฿)`
          : `มีค่าปรับล่าช้า ${n(penalty)}฿`;

    const header = `🚨แจ้งยอดค้างชำระคุณ ${loan.name} ครับ\n${reason}\n• ปิดยอดทั้งหมด: ${n(closeTotal)} บาท (ต้น ${n(loan.principal)} + ดอก ${n(loan.expectedInterest)} + ปรับ ${n(penalty)})\n• หรือต่อดอกรอบใหม่: โอน ${n(renewTotal)} บาท (ดอก ${n(loan.expectedInterest)} + ปรับ ${n(penalty)})`;
    return footer ? `${header}\n${footer}` : header;
  }

  return template
    .replace(/\{ยอด\}/g, n(closeTotal))
    .replace(/\{ต้น\}/g, n(loan.principal))
    .replace(/\{ดอก\}/g, n(loan.expectedInterest))
    .replace(/\{ต่อดอก\}/g, n(renewTotal))
    .replace(/\{ค่าปรับ\}/g, n(penalty))
    .replace(/\{ชื่อ\}/g, loan.name)
    .replace(/\{กำหนด\}/g, loan.dueDate);
}

/** เช็คว่าผู้ใช้ตั้งค่าเลขบัญชีแทนข้อความตัวอย่างแล้วหรือยัง */
export function isReminderTemplatePlaceholder(template: string): boolean {
  return template.includes('ใส่เลขบัญชี') || template.includes('ตั้งค่าเลขบัญชี');
}
