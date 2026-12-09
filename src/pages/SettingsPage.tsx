// ─────────────────────────────────────────────────────────────
// pages/SettingsPage.tsx — ตั้งค่าระบบสไตล์ Linear Preferences (สะอาด เรียบ คม)
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { ChevronRight, RefreshCw } from 'lucide-react';
import type {
  CapitalConfig,
  DashboardSummary,
  LoanRecord,
  ThemeMode,
} from '../types/loan';
import { groupLoansForToday } from '../lib/analytics';
import { cn, formatBaht } from '../lib/format';
import { isReminderTemplatePlaceholder } from '../lib/reminder';
import {
  getNotificationPermission,
  isPushSupported,
  isStandalonePwa,
  registerServiceWorker,
  sendTestNotification,
  subscribeToPush,
  unsubscribeFromPush,
} from '../services/pushService';
import { Badge } from '../components/ui/StatusBadge';

interface SettingsPageProps {
  loans: LoanRecord[];
  summary: DashboardSummary;
  capitalCfg: CapitalConfig;
  reminderTemplate: string;
  themeMode: ThemeMode;
  isSyncing: boolean;
  lastSynced: Date | null;
  onChangeTheme: (mode: ThemeMode) => void;
  onOpenReconcile: () => void;
  onOpenWithdraw: () => void;
  onOpenTemplateEditor: () => void;
  onRefresh: () => void;
  onToast: (text: string, type?: 'success' | 'error') => void;
}

export function SettingsPage({
  loans,
  summary,
  capitalCfg,
  reminderTemplate,
  themeMode,
  isSyncing,
  lastSynced,
  onChangeTheme,
  onOpenReconcile,
  onOpenWithdraw,
  onOpenTemplateEditor,
  onRefresh,
  onToast,
}: SettingsPageProps) {
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [busyPush, setBusyPush] = useState(false);

  const pushSupported = isPushSupported();
  const standalone = isStandalonePwa();

  useEffect(() => {
    setNotifPerm(getNotificationPermission());
    registerServiceWorker().then(async (reg) => {
      if (!reg) return;
      const sub = await reg.pushManager.getSubscription();
      setIsSubscribed(Boolean(sub));
    });
  }, []);

  const handleTogglePush = async () => {
    setBusyPush(true);
    if (isSubscribed) {
      await unsubscribeFromPush();
      setIsSubscribed(false);
      onToast('ปิดการแจ้งเตือนแล้ว');
    } else {
      const sub = await subscribeToPush();
      setNotifPerm(getNotificationPermission());
      if (sub) {
        setIsSubscribed(true);
        onToast('เปิดรับการแจ้งเตือนสำเร็จ');
      } else {
        onToast('เปิดแจ้งเตือนไม่สำเร็จ กรุณาเช็คสิทธิ์บน iPhone', 'error');
      }
    }
    setBusyPush(false);
  };

  const handleTestPush = async (slot: 'morning' | 'afternoon' | 'evening') => {
    const q = groupLoansForToday(loans);
    const fmtList = (arr: LoanRecord[]) =>
      arr
        .slice(0, 3)
        .map((l) => `${l.name} ${formatBaht(l.totalExpected)}`)
        .join(', ') + (arr.length > 3 ? ` +${arr.length - 3} ราย` : '');

    if (slot === 'morning') {
      const total = q.dueToday.length + q.overdue.length;
      const body =
        total === 0
          ? 'วันนี้ไม่มียอดที่ต้องติดตาม'
          : [
              q.dueToday.length > 0 ? `นัดวันนี้: ${fmtList(q.dueToday)}` : '',
              q.overdue.length > 0 ? `ค้างชำระ ${q.overdue.length} ราย` : '',
            ]
              .filter(Boolean)
              .join('\n');
      await sendTestNotification('LoanTrack · สรุปยอดวันนี้ (06:00)', body);
    } else if (slot === 'afternoon') {
      const body =
        q.dueToday.length === 0
          ? 'ยอดครบกำหนดวันนี้ชำระครบแล้ว'
          : `${q.dueToday.length} รายยังไม่ส่งยอด: ${fmtList(q.dueToday)}`;
      await sendTestNotification('LoanTrack · เตือนตามยอด 16:00', body);
    } else {
      const body =
        q.dueTomorrow.length === 0
          ? 'ไม่มีรายการครบกำหนดพรุ่งนี้'
          : `พรุ่งนี้มีนัด ${q.dueTomorrow.length} ราย: ${fmtList(q.dueTomorrow)}`;
      await sendTestNotification('LoanTrack · เตรียมคิวพรุ่งนี้ (18:00)', body);
    }
    onToast('ส่งแจ้งเตือนทดสอบแล้ว');
  };

  const missingBankInfo = isReminderTemplatePlaceholder(reminderTemplate);

  return (
    <div className="max-w-2xl space-y-6">
      {/* 1. บัญชีเงินทุน */}
      <section className="space-y-2">
        <h2 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          ทุนและบัญชีธนาคาร
        </h2>
        <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#141414]">
          <div className="grid grid-cols-3 divide-x divide-zinc-200 py-3.5 text-xs dark:divide-zinc-800">
            <div className="px-4">
              <div className="text-zinc-500">ทุนตั้งต้น</div>
              <div className="num mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {formatBaht(capitalCfg.capital)}
              </div>
            </div>
            <div className="px-4">
              <div className="text-zinc-500">พอร์ตปัจจุบัน</div>
              <div className="num mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {formatBaht(summary.totalLimit)}
              </div>
            </div>
            <div className="px-4">
              <div className="text-zinc-500">เงินในบัญชี</div>
              <div className="num mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                {formatBaht(summary.available)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenReconcile}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:text-zinc-100 dark:hover:bg-white/[0.02]"
          >
            <span>เทียบยอดเงินสดให้ตรงกับแอปธนาคาร</span>
            <ChevronRight className="h-4 w-4 text-zinc-400" />
          </button>

          <button
            type="button"
            onClick={onOpenWithdraw}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:text-zinc-100 dark:hover:bg-white/[0.02]"
          >
            <span>บันทึกการเบิกเงิน / ถอนกำไรออก</span>
            <ChevronRight className="h-4 w-4 text-zinc-400" />
          </button>
        </div>
      </section>

      {/* 2. ข้อความทวงหนี้ */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            ข้อความทวงหนี้ Messenger
          </h2>
          {missingBankInfo ? (
            <Badge tone="amber">ยังไม่ใส่เลขบัญชี</Badge>
          ) : (
            <Badge tone="emerald">ตั้งค่าแล้ว</Badge>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#141414]">
          <div className="line-clamp-3 rounded-lg bg-zinc-50 p-3 text-xs leading-relaxed whitespace-pre-line text-zinc-600 dark:bg-[#1f1f1f] dark:text-zinc-300">
            {reminderTemplate}
          </div>
          <button
            type="button"
            onClick={onOpenTemplateEditor}
            className="mt-3 h-9 w-full rounded-lg bg-zinc-950 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            แก้ไขข้อความทวงหนี้และช่องทางโอนเงิน
          </button>
        </div>
      </section>

      {/* 3. การแจ้งเตือน Push */}
      <section className="space-y-2">
        <h2 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          แจ้งเตือนอัตโนมัติ (06:00 · 16:00 · 18:00)
        </h2>

        <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#141414]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                Web Push Notification
              </div>
              <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {!pushSupported
                  ? 'ต้องติดตั้งลงหน้าจอโฮม iPhone (Add to Home Screen) ก่อนจึงเปิดได้'
                  : isSubscribed
                    ? 'เปิดรับการแจ้งเตือนอยู่'
                    : notifPerm === 'denied'
                      ? 'ถูกปิดกั้นใน Settings ของเครื่อง'
                      : 'ปิดอยู่'}
              </div>
            </div>

            {pushSupported && notifPerm !== 'denied' && (
              <button
                type="button"
                disabled={busyPush}
                onClick={handleTogglePush}
                className={cn(
                  'h-8 shrink-0 rounded-lg px-3 text-xs font-semibold',
                  isSubscribed
                    ? 'border border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300'
                    : 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                )}
              >
                {isSubscribed ? 'ปิดแจ้งเตือน' : 'เปิดแจ้งเตือน'}
              </button>
            )}
          </div>

          {!standalone && (
            <p className="border-t border-zinc-100 pt-2.5 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              สำหรับ iPhone: เปิดใน Safari → แตะปุ่มแชร์ → เลือก "เพิ่มไปยังหน้าจอโฮม"
            </p>
          )}

          {isSubscribed && (
            <div className="grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => handleTestPush('morning')}
                className="h-8 rounded-lg bg-zinc-100 text-xs font-medium text-zinc-800 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-200"
              >
                ทดสอบ 06:00
              </button>
              <button
                type="button"
                onClick={() => handleTestPush('afternoon')}
                className="h-8 rounded-lg bg-zinc-100 text-xs font-medium text-zinc-800 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-200"
              >
                ทดสอบ 16:00
              </button>
              <button
                type="button"
                onClick={() => handleTestPush('evening')}
                className="h-8 rounded-lg bg-zinc-100 text-xs font-medium text-zinc-800 hover:bg-zinc-200/80 dark:bg-zinc-800 dark:text-zinc-200"
              >
                ทดสอบ 18:00
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. การแสดงผลและการซิงค์ */}
      <section className="space-y-2">
        <h2 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          การแสดงผลและข้อมูล
        </h2>

        <div className="divide-y divide-zinc-200/80 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#141414]">
          <div className="flex items-center justify-between px-4 py-3.5">
            <span className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
              ธีมสีหน้าจอ
            </span>
            <div className="flex gap-1 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
              {(
                [
                  { id: 'light', label: 'สว่าง' },
                  { id: 'dark', label: 'มืด' },
                  { id: 'system', label: 'ตามระบบ' },
                ] as const
              ).map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  className={cn(
                    'rounded-md px-2.5 py-1 text-xs font-medium',
                    themeMode === id
                      ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-700 dark:text-white'
                      : 'text-zinc-500 dark:text-zinc-400'
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                ซิงค์ข้อมูล Google Sheets
              </div>
              <div className="num mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {lastSynced
                  ? `ล่าสุด ${lastSynced.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                  : 'ยังไม่ได้ซิงค์'}
              </div>
            </div>
            <button
              type="button"
              disabled={isSyncing}
              onClick={onRefresh}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-xs font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
              <span>{isSyncing ? 'กำลังซิงค์…' : 'ซิงค์ตอนนี้'}</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
