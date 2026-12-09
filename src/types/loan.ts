// ─────────────────────────────────────────────────────────────
// types/loan.ts — โครงสร้างข้อมูลหลักทั้งหมดของแอปติดตามการปล่อยกู้
// ─────────────────────────────────────────────────────────────

export type LoanStatusAction = 'ชำระแล้ว' | 'ต่อดอก' | 'โดนบิด';

export type AppTab = 'today' | 'loans' | 'stats' | 'settings';

export type ThemeMode = 'light' | 'dark' | 'system';

export type LoanFilterTab =
  | 'active'
  | 'customers'
  | 'renewed'
  | 'paid'
  | 'defaulted'
  | 'withdrawn';

export type LoanSortBy = 'due-asc' | 'overdue-desc' | 'amount-desc' | 'latest' | 'name';

export interface CapitalHistoryEntry {
  capital: number;
  bankBalance?: number;
  at: string;
}

export interface CapitalConfig {
  capital: number;
  updatedAt?: string;
  history?: CapitalHistoryEntry[];
}

export interface PenaltyRecord {
  date: string;
  amount: number;
}

export interface LoanRecord {
  id: string;
  name: string;
  principal: number;
  borrowDate: string;      // dd/MM/yyyy หรือ d/M/yyyy จากชีต
  dueDate: string;         // dd/MM/yyyy หรือ d/M/yyyy จากชีต
  actualDate: string;
  daysBorrowed: number;
  daysLate: number;
  interestRate: number;    // % ต่อรอบ เช่น 15, 25, 35
  expectedInterest: number;
  penalty: number;
  totalExpected: number;
  status: string;
  paidAmount: number;
  paidPrincipal: number;
  paidInterest: number;
  isPaid: boolean;
  isOverdue: boolean;
  isScam: boolean;
  isRenewed: boolean;
  isWithdrawn: boolean;
  historicalRenewalInterest: number;
  historicalRenewalCount: number;
  penaltyHistory: PenaltyRecord[];
  note: string;
}

export interface DashboardSummary {
  available: number;        // เงินสดในบัญชีตอนนี้ (วงเงินปัจจุบัน - เงินที่ปล่อยอยู่ข้างนอก)
  totalLimit: number;       // วงเงินพอร์ตปัจจุบัน (ทุน + ดอกรับแล้ว - โดนบิด - เบิก)
  profitPct: number;        // % การเติบโตของพอร์ตเทียบทุน
  grossProfit: number;      // ดอกเบี้ย + ค่าปรับที่รับจริงสะสมทั้งหมด
  realProfit: number;       // กำไรจริงสุทธิธุรกิจ (ดอกรับจริง - ต้นโดนบิด, ไม่หักเบิกใช้ส่วนตัว)
  netProfit: number;        // กำไรที่ยังอยู่ในพอร์ต (ดอกรับจริง - ต้นโดนบิด - เบิกออก)
  withdrawn: number;        // ยอดเบิกเงินออกสะสม
  totalExpected: number;    // ยอดรอรับรวมข้างนอก (ต้น + ดอกของรายการยังไม่ชำระ)
  totalPaid: number;        // ยอดรับคืนรวมสะสม (ต้นที่ปิด + ดอกที่รับ)
  totalUnpaid: number;      // ยอดรอรับรวมข้างนอก
  totalBorrowed: number;    // เงินต้นปล่อยกู้สะสมทั้งหมด
  totalInterest: number;    // ดอกเบี้ยรวม (รับแล้ว + รอรับ)
  paidPrincipal: number;    // ต้นที่เก็บคืนแล้ว
  paidInterest: number;     // ดอก+ค่าปรับที่รับแล้ว
  unpaidPrincipal: number;  // เงินต้นที่ปล่อยอยู่ข้างนอกตอนนี้
  unpaidInterest: number;   // ดอกเบี้ยรอเก็บข้างนอกตอนนี้
  scamPrincipal: number;    // หนี้เสีย (ต้นที่โดนบิดรวม)
  activeCount: number;      // จำนวนสัญญากำลังกู้
  scamCount: number;        // จำนวนสัญญาโดนบิด
}

export interface AppData {
  summary: DashboardSummary;
  loans: LoanRecord[];
}

export interface PenaltyEstimate {
  type: 'none' | 'hourly' | 'daily';
  hoursLate: number;
  daysLate: number;
  suggestedAmount: number;
  label: string;
}

export interface RolloverCalculation {
  payAmount: number;        // ยอดที่ต้องโอนเพื่อต่อดอก (ดอก + ค่าปรับ)
  renewFromDate: Date;      // วันเริ่มนับรอบใหม่ (ส่งเป็น renewFromDate ให้ GAS)
  newDueDate: Date;         // วันครบกำหนดรอบใหม่
  basis: 'due-date' | 'penalty-date';
}

export interface CustomerSummary {
  name: string;
  activeLoans: LoanRecord[];
  historyLoans: LoanRecord[];
  activePrincipal: number;
  totalEarnedInterest: number;
  totalRenewals: number;
  completedCount: number;
  lateCount: number;
  hasScam: boolean;
  scamPrincipal: number;
  lastPrincipal: number;
  lastDaysBorrowed: number;
  lastBorrowDate: string;
  tier: 'vip' | 'regular' | 'new' | 'blacklist';
}
