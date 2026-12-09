// ─────────────────────────────────────────────────────────────
// services/dataService.ts — เชื่อมต่อ Google Sheets CSV และ Google Apps Script
//
// สัญญา Backend (ห้ามเปลี่ยนโครงสร้าง request/column):
//   CSV column index (row[i], เริ่มแถว i = 3):
//     0 = ID, 1 = ชื่อ, 2 = เงินต้น, 3 = วันยืม, 4 = วันครบกำหนด, 5 = วันที่จ่ายจริง,
//     6 = จำนวนวัน, 7 = วันค้าง, 8 = อัตราดอก, 9 = ดอกปกติ, 10 = ค่าปรับ,
//     11 = ยอดรวม, 12 = สถานะ, 13 = ยอดจ่าย, 14 = ต้นที่จ่าย, 15 = ดอกที่จ่าย
// ─────────────────────────────────────────────────────────────
import Papa from 'papaparse';
import type {
  AppData,
  LoanRecord,
  LoanStatusAction,
  PenaltyRecord,
} from '../types/loan';
import { parseNumeric, parseSheetDate, startOfDay } from '../lib/format';
import { computeSummary } from '../lib/loanCalc';
import { DEFAULT_CAPITAL } from './kvClient';

export {
  DEFAULT_CAPITAL,
  fetchCapital,
  fetchReminderTemplate,
  saveCapital,
  saveReminderTemplate,
} from './kvClient';

export const CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRYsFTD4K-tyIFIJry2YLJtnv6gUxZy9VZCvRZcOeGrD9X7inE8udy-cJU_ajJEWcouDSswJZYdAjE8/pub?gid=164801172&single=true&output=csv';

export const GOOGLE_SCRIPT_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycby-lRM0gDRdqvyVYbIj4_-PrGOoxO_BDKbdJ012PhWGWIkzruVehHl1Td6ArovHnQs/exec';

function extractNoteFromRow(row: string[]): string {
  const col21 = String(row[21] ?? '').trim();
  if (col21 && col21.toLowerCase() !== 'false') return col21;

  const col16 = String(row[16] ?? '').trim();
  if (!col16 || col16.toLowerCase() === 'false' || col16.toLowerCase() === 'true') {
    return '';
  }
  const asNum = Number(col16.replace(/,/g, ''));
  return Number.isFinite(asNum) ? '' : col16;
}

export async function fetchAppData(capital: number = DEFAULT_CAPITAL): Promise<AppData | null> {
  const fetchProcess = () =>
    new Promise<AppData | null>((resolve) => {
      Papa.parse<string[]>(`${CSV_URL}&_=${Date.now()}`, {
        download: true,
        header: false,
        skipEmptyLines: true,
        complete: (results) => {
          try {
            const data = results.data;
            if (!data || data.length < 3) return resolve(null);

            const loans: LoanRecord[] = [];
            const today = startOfDay(new Date());

            const cycleAccumulatedInterest: Record<string, number> = {};
            const cycleAccumulatedCount: Record<string, number> = {};
            const personPenaltyHistory: Record<string, PenaltyRecord[]> = {};

            for (let i = 3; i < data.length; i++) {
              const row = data[i];
              if (!row || !String(row[0] || '').trim() || !String(row[1] || '').trim()) {
                continue;
              }

              const name = String(row[1] || '').trim();
              const status = String(row[12] || '').trim();
              const statusLower = status.toLowerCase();

              const isPaid =
                statusLower.includes('ชำระแล้ว') ||
                statusLower.includes('paid') ||
                statusLower.includes('ปิดยอด');
              const isScam = statusLower.includes('บิด');
              const isRenewed = status.includes('ต่อดอก');
              const isWithdrawn = status.includes('เบิก');

              const dueDateStr = String(row[4] || '').trim();
              const parsedDueDate = parseSheetDate(dueDateStr);
              const paidInterest = parseNumeric(row[15]);
              const penaltyAmount = parseNumeric(row[10]);

              if (!personPenaltyHistory[name]) personPenaltyHistory[name] = [];
              if ((isPaid || isRenewed) && penaltyAmount > 0) {
                personPenaltyHistory[name].push({
                  date: String(row[5] || '').trim() || dueDateStr,
                  amount: penaltyAmount,
                });
              }

              let isOverdue = false;
              if (!isPaid && !isScam && !isRenewed && !isWithdrawn && parsedDueDate) {
                isOverdue = parsedDueDate.getTime() < today.getTime();
              }

              let daysLate = parseNumeric(row[7]);
              if (isOverdue && parsedDueDate) {
                const calcDaysLate = Math.ceil(
                  (today.getTime() - parsedDueDate.getTime()) / 86_400_000
                );
                if (daysLate === 0 || calcDaysLate > daysLate) {
                  daysLate = Math.max(1, calcDaysLate);
                }
              }

              let historicalRenewalInterest = cycleAccumulatedInterest[name] || 0;
              let historicalRenewalCount = cycleAccumulatedCount[name] || 0;

              if (isRenewed) {
                historicalRenewalInterest += paidInterest;
                historicalRenewalCount += 1;
              }

              loans.push({
                id: String(row[0] || '').trim(),
                name,
                principal: parseNumeric(row[2]),
                borrowDate: String(row[3] || '').trim(),
                dueDate: dueDateStr,
                actualDate: String(row[5] || '').trim(),
                daysBorrowed: parseNumeric(row[6]),
                daysLate,
                interestRate: parseNumeric(row[8]),
                expectedInterest: parseNumeric(row[9]),
                penalty: penaltyAmount,
                totalExpected: parseNumeric(row[11]),
                status,
                paidAmount: parseNumeric(row[13]),
                paidPrincipal: parseNumeric(row[14]),
                paidInterest,
                isPaid,
                isOverdue,
                isScam,
                isRenewed,
                isWithdrawn,
                historicalRenewalInterest,
                historicalRenewalCount,
                penaltyHistory: [...personPenaltyHistory[name]],
                note: extractNoteFromRow(row),
              });

              if (isPaid || isScam) {
                cycleAccumulatedInterest[name] = 0;
                cycleAccumulatedCount[name] = 0;
                personPenaltyHistory[name] = [];
              } else {
                cycleAccumulatedInterest[name] = historicalRenewalInterest;
                cycleAccumulatedCount[name] = historicalRenewalCount;
              }
            }

            resolve({ summary: computeSummary(loans, capital), loans });
          } catch (err) {
            console.error('CSV parse error:', err);
            resolve(null);
          }
        },
        error: (error) => {
          console.error('PapaParse network error:', error);
          resolve(null);
        },
      });
    });

  const timeoutPromise = new Promise<null>((resolve) => {
    setTimeout(() => resolve(null), 10_000);
  });

  return Promise.race([fetchProcess(), timeoutPromise]);
}

export async function updateLoanStatus(
  id: string,
  action: LoanStatusAction,
  actionDate?: string,
  penalty?: number,
  renewFromDate?: string
): Promise<boolean> {
  if (!GOOGLE_SCRIPT_WEB_APP_URL) return false;

  try {
    const urlWithParams = new URL(GOOGLE_SCRIPT_WEB_APP_URL);
    urlWithParams.searchParams.append('id', id);
    urlWithParams.searchParams.append('action', action);
    if (actionDate) urlWithParams.searchParams.append('actionDate', actionDate);
    urlWithParams.searchParams.append('penalty', (penalty ?? 0).toString());
    if (renewFromDate) urlWithParams.searchParams.append('renewFromDate', renewFromDate);

    const response = await fetch(urlWithParams.toString(), { method: 'GET' });
    const result = await response.json();
    return Boolean(result?.success);
  } catch (error) {
    console.error('Failed to update status:', error);
    return false;
  }
}

export async function editExistingLoan(
  id: string,
  editData: {
    principal: number;
    borrowDate?: string;
    dueDate: string;
    daysBorrowed: number;
    interestRate: number;
    expectedInterest?: number;
  }
): Promise<boolean> {
  if (!GOOGLE_SCRIPT_WEB_APP_URL) return false;

  try {
    const urlWithParams = new URL(GOOGLE_SCRIPT_WEB_APP_URL);
    urlWithParams.searchParams.append('id', id);
    urlWithParams.searchParams.append('action', 'EDIT_LOAN');
    urlWithParams.searchParams.append('principal', editData.principal.toString());
    if (editData.borrowDate) urlWithParams.searchParams.append('borrowDate', editData.borrowDate);
    urlWithParams.searchParams.append('dueDate', editData.dueDate);
    urlWithParams.searchParams.append('daysBorrowed', editData.daysBorrowed.toString());
    urlWithParams.searchParams.append('interestRate', editData.interestRate.toString());
    if (editData.expectedInterest !== undefined) {
      urlWithParams.searchParams.append('expectedInterest', editData.expectedInterest.toString());
    }

    const response = await fetch(urlWithParams.toString(), { method: 'GET' });
    const result = await response.json();
    return Boolean(result?.success);
  } catch (error) {
    console.error('Failed to edit loan:', error);
    return false;
  }
}

export async function createNewLoan(loanData: {
  name: string;
  principal: number;
  borrowDate: string;
  dueDate: string;
  daysBorrowed: number;
  interestRate: number;
  status?: string;
  note?: string;
}): Promise<{ success: boolean; id?: string }> {
  if (!GOOGLE_SCRIPT_WEB_APP_URL) return { success: false };

  try {
    await fetch(GOOGLE_SCRIPT_WEB_APP_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'NEW',
        action: 'NEW_LOAN',
        loanData,
      }),
    });
    return { success: true, id: 'L' + Date.now().toString().slice(-6) };
  } catch (error) {
    console.error('Error creating new loan:', error);
    return { success: false };
  }
}
