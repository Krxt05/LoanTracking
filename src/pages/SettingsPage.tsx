// ─────────────────────────────────────────────────────────────
// pages/SettingsPage.tsx — หน้า "ตั้งค่า": เทียบยอดธนาคาร ข้อความทวง การแจ้งเตือน iPhone & ธีม
// ─────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  ChevronRight,
  Landmark,
  MessageSquareText,
  Moon,
  RefreshCw,
  Smartphone,
  Sun,
  Wallet,
} from 'lucide-react';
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
    onToast('ส่งแจ้งเตือนทดสอบไปยังเครื่องแล้ว');
  };

  const missingBankInfo = isReminderTemplatePlaceholder(reminderTemplate);

  return (
    <div className="space-y-4">
      {/* 1. จัดการเงินทุน & บัญชีธนาคาร */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#131a26]">
        <div className="border-b border-slate-100 px-4 py-3 text-xs font-extrabold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
          ทุน & บัญชีธนาคาร
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          <div className="grid grid-cols-3 gap-2 px-4 py-3.5 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">ทุนตั้งต้น</div>
              <div className="num mt-0.5 text-sm font-extrabold">{formatBaht(capitalCfg.capital)}</div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">พอร์ตปัจจุบัน</div>
              <div className="num mt-0.5 text-sm font-extrabold">{formatBaht(summary.totalLimit)}</div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">เงินในบัญชี</div>
              <div className="num mt-0.5 text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                {formatBaht(summary.available)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenReconcile}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800/40"
          >
            <span className="flex items-center gap-2.5">
              <Landmark className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>เช็คยอดเงินสดให้ตรงกับแอปธนาคาร</span>
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onOpenWithdraw}
            className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800/40"
          >
            <span className="flex items-center gap-2.5">
              <Wallet className="h-4 w-4 text-amber-500" />
              <span>บันทึกเบิกเงิน / ถอนกำไรออก</span>
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      </section>

      {/* 2. ข้อความทวงหนี้ Messenger */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#131a26]">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <span className="text-xs font-extrabold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            ข้อความทวงหนี้ Messenger
          </span>
          {missingBankInfo ? (
            <Badge tone="amber">ยังไม่ใส่เลขบัญชี</Badge>
          ) : (
            <Badge tone="emerald">ตั้งค่าแล้ว</Badge>
          )}
        </div>

        <div className="p-4">
          <div className="line-clamp-3 rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed whitespace-pre-line text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            {reminderTemplate}
          </div>
          <button
            type="button"
            onClick={onOpenTemplateEditor}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-xs font-extrabold text-white dark:bg-white dark:text-slate-950"
          >
            <MessageSquareText className="h-4 w-4" />
            <span>แก้ไขข้อความทวงหนี้ & ช่องทางโอนเงิน</span>
          </button>
        </div>
      </section>

      {/* 3. การแจ้งเตือน Web Push บน iPhone PWA */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#131a26]">
        <div className="border-b border-slate-100 px-4 py-3 text-xs font-extrabold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
          การแจ้งเตือนอัตโนมัติ (06:00 · 16:00 · 18:00)
        </div>

        <div className="space-y-3 p-4">
          {!standalone && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-indigo-50/70 p-3 text-xs text-indigo-900 dark:bg-indigo-500/12 dark:text-indigo-200">
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>เคล็ดลับสำหรับ iPhone:</strong> กดปุ่มแชร์ใน Safari แล้วเลือก{' '}
                <strong>"เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen)</strong> เพื่อให้ใช้งานเต็มจอและรับแจ้งเตือน Push ได้
              </span>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                สถานะ Push Notification
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {!pushSupported
                  ? 'เบราว์เซอร์นี้ยังไม่รองรับ (ต้องเปิดผ่านแอปบนหน้าจอโฮม)'
                  : isSubscribed
                    ? 'เปิดรับแจ้งเตือนอยู่'
                    : notifPerm === 'denied'
                      ? 'ถูกปิดกั้นใน Settings ของเครื่อง'
                      : 'ยังไม่ได้เปิดรับการแจ้งเตือน'}
              </div>
            </div>

            {pushSupported && notifPerm !== 'denied' && (
              <button
                type="button"
                disabled={busyPush}
                onClick={handleTogglePush}
                className={cn(
                  'flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold',
                  isSubscribed
                    ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                    : 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                )}
              >
                {isSubscribed ? (
                  <>
                    <BellOff className="h-3.5 w-3.5" />
                    <span>ปิด</span>
                  </>
                ) : (
                  <>
                    <Bell className="h-3.5 w-3.5" />
                    <span>เปิดแจ้งเตือน</span>
                  </>
                )}
              </button>
            )}
          </div>

          {isSubscribed && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleTestPush('morning')}
                className="rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                ทดสอบ 06:00
              </button>
              <button
                type="button"
                onClick={() => handleTestPush('afternoon')}
                className="rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                ทดสอบ 16:00
              </button>
              <button
                type="button"
                onClick={() => handleTestPush('evening')}
                className="rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
              >
                ทดสอบ 18:00
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. ธีมหน้าจอ & การซิงค์ข้อมูล */}
      <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-[#131a26]">
        <div className="border-b border-slate-100 px-4 py-3 text-xs font-extrabold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
          การแสดงผล & ข้อมูล
        </div>

        <div className="space-y-3.5 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-slate-900 dark:text-white">โหมดสีหน้าจอ</span>
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(
                [
                  { id: 'light', label: 'สว่าง', icon: Sun },
                  { id: 'dark', label: 'มืด', icon: Moon },
                  { id: 'system', label: 'อัตโนมัติ', icon: Smartphone },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  className={cn(
                    'flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold',
                    themeMode === id
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 dark:text-slate-400'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                ซิงค์ข้อมูล Google Sheets
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {lastSynced
                  ? `อัปเดตล่าสุด ${lastSynced.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} น.`
                  : 'ยังไม่ได้ซิงค์'}
              </div>
            </div>
            <button
              type="button"
              disabled={isSyncing}
              onClick={onRefresh}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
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
