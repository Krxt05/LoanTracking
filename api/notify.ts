// api/notify.ts - Vercel Serverless Function
// ดึงข้อมูลจาก Google Sheets แล้วส่ง Push Notification ไปยังอุปกรณ์ที่ subscribe ไว้
// ถูก trigger โดย vercel.json cron schedule (06:00, 16:00, 18:00 ตามเวลาไทย Asia/Bangkok)

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { kv } from '@vercel/kv';
import Papa from 'papaparse';
import webpush from 'web-push';

const KV_KEY = 'push_subscriptions';
const CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRYsFTD4K-tyIFIJry2YLJtnv6gUxZy9VZCvRZcOeGrD9X7inE8udy-cJU_ajJEWcouDSswJZYdAjE8/pub?gid=164801172&single=true&output=csv';

if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    'mailto:admin@loantrack.app',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

/** คืนค่า timestamp เที่ยงคืน UTC ของวันที่ปัจจุบันในเขตเวลา Asia/Bangkok */
function getBangkokTodayUtcMs(): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(new Date())
    .split('-');
  return Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

function parseSheetDateUtcMs(dateStr: string): number | null {
  if (!dateStr) return null;
  const parts = dateStr.trim().replace(/-/g, '/').split('/');
  if (parts.length !== 3) return null;
  const d = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  let y = parseInt(parts[2], 10);
  if (Number.isNaN(d) || Number.isNaN(m) || Number.isNaN(y)) return null;
  if (y > 2400) y -= 543;
  return Date.UTC(y, m - 1, d);
}

function parseNum(val: unknown): number {
  if (!val) return 0;
  return parseFloat(String(val).replace(/,/g, '')) || 0;
}

function formatBaht(n: number): string {
  return '฿' + n.toLocaleString('th-TH', { maximumFractionDigits: 0 });
}

function formatNameList(loans: { name: string; totalExpected: number }[], limit = 3): string {
  const shown = loans.slice(0, limit).map((l) => `${l.name} ${formatBaht(l.totalExpected)}`);
  const extra = loans.length - limit;
  return shown.join(', ') + (extra > 0 ? ` +${extra} ราย` : '');
}

async function fetchLoanData() {
  const resp = await fetch(`${CSV_URL}&_=${Date.now()}`);
  const text = await resp.text();

  const parsed = Papa.parse<string[]>(text, { header: false, skipEmptyLines: true });
  const rows = parsed.data;
  if (!rows || rows.length < 4) return [];

  const todayMs = getBangkokTodayUtcMs();
  const tomorrowMs = todayMs + 86_400_000;

  const loans = [];
  for (let i = 3; i < rows.length; i++) {
    const row = rows[i];
    if (!row?.[0]?.trim() || !row?.[1]?.trim()) continue;
    const status = String(row[12] || '').trim();
    const statusLower = status.toLowerCase();
    const isPaid =
      statusLower.includes('ชำระแล้ว') ||
      statusLower.includes('paid') ||
      statusLower.includes('ปิดยอด');
    const isScam = statusLower.includes('บิด');
    const isRenewed = status.includes('ต่อดอก');
    const isWithdrawn = status.includes('เบิก');

    if (isPaid || isScam || isRenewed || isWithdrawn) continue;

    const dueMs = parseSheetDateUtcMs(String(row[4] || ''));
    if (dueMs === null) continue;

    const isDueToday = dueMs === todayMs;
    const isOverdue = dueMs < todayMs;
    const isDueTomorrow = dueMs === tomorrowMs;

    if (isDueToday || isOverdue || isDueTomorrow) {
      const calcLate = isOverdue ? Math.max(1, Math.round((todayMs - dueMs) / 86_400_000)) : 0;
      loans.push({
        name: String(row[1] || '').trim(),
        totalExpected: parseNum(row[11]),
        dueDate: String(row[4] || '').trim(),
        isDueToday,
        isOverdue,
        isDueTomorrow,
        daysLate: Math.max(parseNum(row[7]), calcLate),
      });
    }
  }
  return loans;
}

async function sendToAll(payload: object) {
  const stored = (await kv.get<Record<string, webpush.PushSubscription>>(KV_KEY)) ?? {};
  const entries = Object.entries(stored);

  const staleEndpoints: string[] = [];
  const results = await Promise.allSettled(
    entries.map(async ([endpoint, sub]) => {
      try {
        await webpush.sendNotification(sub, JSON.stringify(payload));
      } catch (err: any) {
        if (err?.statusCode === 410 || err?.statusCode === 404) {
          staleEndpoints.push(endpoint);
        }
        throw err;
      }
    })
  );

  // ลบ subscription ที่หมดอายุออกจาก KV อัตโนมัติ
  if (staleEndpoints.length > 0) {
    for (const ep of staleEndpoints) delete stored[ep];
    await kv.set(KV_KEY, stored);
  }

  const success = results.filter((r) => r.status === 'fulfilled').length;
  const failed = results.filter((r) => r.status === 'rejected').length;
  return { success, fail: failed, pruned: staleEndpoints.length };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const secret = req.headers['x-cron-secret'];
  if (secret !== process.env.CRON_SECRET) {
    const bodySecret = (req.body as any)?.secret;
    if (bodySecret !== process.env.CRON_SECRET && req.method !== 'GET') {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  try {
    const loans = await fetchLoanData();
    const dueToday = loans.filter((l) => l.isDueToday);
    const overdue = loans.filter((l) => l.isOverdue);
    const dueTomorrow = loans.filter((l) => l.isDueTomorrow);

    const type = String(req.query.type || req.body?.type || 'morning');
    let payload: object | null = null;

    if (type === 'morning') {
      const total = dueToday.length + overdue.length;
      if (total === 0) {
        payload = {
          title: 'LoanTrack · สรุปยอดวันนี้',
          body: 'วันนี้ไม่มียอดที่ต้องติดตาม',
          icon: '/icon.png',
          url: '/',
        };
      } else {
        const todayTotal = dueToday.reduce((s, l) => s + l.totalExpected, 0);
        const overdueTotal = overdue.reduce((s, l) => s + l.totalExpected, 0);
        const lines: string[] = [];
        if (dueToday.length > 0) {
          lines.push(`นัดวันนี้  ${formatNameList(dueToday)}  รวม ${formatBaht(todayTotal)}`);
        }
        if (overdue.length > 0) {
          const maxDays = Math.max(...overdue.map((l) => l.daysLate));
          lines.push(
            `ค้างชำระ  ${overdue.length} ราย  [+${maxDays} วัน]  รวม ${formatBaht(overdueTotal)}`
          );
        }
        payload = {
          title: 'LoanTrack · สรุปยอดวันนี้',
          body: lines.join('\n'),
          icon: '/icon.png',
          url: '/',
        };
      }
    } else if (type === 'afternoon') {
      if (dueToday.length === 0) {
        payload = {
          title: 'LoanTrack · รายการรอติดตาม',
          body: 'ยอดทั้งหมดชำระครบแล้ว',
          icon: '/icon.png',
          url: '/',
        };
      } else {
        const total = dueToday.reduce((s, l) => s + l.totalExpected, 0);
        payload = {
          title: 'LoanTrack · รายการรอติดตาม',
          body: `${dueToday.length} ราย ยังไม่ชำระ  รวม ${formatBaht(total)}\n${formatNameList(dueToday)}`,
          icon: '/icon.png',
          url: '/',
        };
      }
    } else if (type === 'evening') {
      if (dueTomorrow.length === 0) {
        return res
          .status(200)
          .json({ success: true, type, skipped: true, reason: 'no loans due tomorrow' });
      }
      const total = dueTomorrow.reduce((s, l) => s + l.totalExpected, 0);
      payload = {
        title: 'LoanTrack · ครบกำหนดพรุ่งนี้',
        body: `${dueTomorrow.length} ราย นัดชำระพรุ่งนี้  รวม ${formatBaht(total)}\n${formatNameList(dueTomorrow)}`,
        icon: '/icon.png',
        url: '/',
      };
    }

    if (!payload) {
      return res.status(400).json({ error: `Unknown type: ${type}` });
    }

    const result = await sendToAll(payload);

    return res.status(200).json({
      success: true,
      type,
      dueToday: dueToday.length,
      overdue: overdue.length,
      dueTomorrow: dueTomorrow.length,
      notification: payload,
      sent: result,
    });
  } catch (err: any) {
    console.error('Notify error:', err);
    return res.status(500).json({ error: err.message });
  }
}
