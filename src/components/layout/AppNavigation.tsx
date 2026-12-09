// ─────────────────────────────────────────────────────────────
// components/layout/AppNavigation.tsx — แถบนำทางนิ้วเดียวด้านล่าง (มือถือ) + Sidebar (จอใหญ่)
// ─────────────────────────────────────────────────────────────
import {
  BarChart3,
  CalendarClock,
  Plus,
  RefreshCw,
  Settings,
  Users,
  Wallet,
} from 'lucide-react';
import type { AppTab } from '../../types/loan';
import { cn } from '../../lib/format';

interface AppNavigationProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onNewLoan: () => void;
  onWithdraw: () => void;
  onRefresh: () => void;
  isSyncing: boolean;
  urgentCount: number;
  activeCount: number;
  lastSynced: Date | null;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof CalendarClock }[] = [
  { id: 'today', label: 'วันนี้', icon: CalendarClock },
  { id: 'loans', label: 'ลูกหนี้', icon: Users },
  { id: 'stats', label: 'สถิติ', icon: BarChart3 },
  { id: 'settings', label: 'ตั้งค่า', icon: Settings },
];

export function TopHeader({
  isSyncing,
  onRefresh,
  onWithdraw,
  lastSynced,
}: Pick<AppNavigationProps, 'isSyncing' | 'onRefresh' | 'onWithdraw' | 'lastSynced'>) {
  const todayStr = new Date().toLocaleDateString('th-TH', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-slate-200/80 bg-[#f4f6fa]/90 backdrop-blur-md md:hidden dark:border-slate-800/80 dark:bg-[#0b0f17]/90">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-sm font-extrabold text-amber-300 shadow-sm dark:bg-amber-400 dark:text-slate-950">
            P
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                Pocket Bank
              </span>
              <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {todayStr}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isSyncing
                ? 'กำลังซิงค์ข้อมูล…'
                : lastSynced
                  ? `อัปเดต ${lastSynced.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.`
                  : 'พร้อมใช้งาน'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onWithdraw}
            className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs dark:border-slate-800 dark:bg-[#131a26] dark:text-slate-200"
          >
            <Wallet className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span>เบิกเงิน</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isSyncing}
            aria-label="รีเฟรชข้อมูล"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs disabled:opacity-50 dark:border-slate-800 dark:bg-[#131a26] dark:text-slate-200"
          >
            <RefreshCw className={cn('h-4 w-4', isSyncing && 'animate-spin')} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function DesktopSidebar({
  activeTab,
  onSelectTab,
  onNewLoan,
  onWithdraw,
  onRefresh,
  isSyncing,
  urgentCount,
  activeCount,
  lastSynced,
}: AppNavigationProps) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-5 md:flex dark:border-slate-800/90 dark:bg-[#101622]">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-base font-extrabold text-amber-300 dark:bg-amber-400 dark:text-slate-950">
          P
        </div>
        <div>
          <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
            Pocket Bank
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            ระบบติดตามปล่อยกู้ส่วนตัว
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onNewLoan}
        className="mb-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-500"
      >
        <Plus className="h-4 w-4 stroke-[2.5]" />
        <span>ปล่อยกู้รายการใหม่</span>
      </button>

      <button
        type="button"
        onClick={onWithdraw}
        className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
      >
        <Wallet className="h-3.5 w-3.5 text-amber-500" />
        <span>บันทึกเบิกเงิน / ถอนกำไร</span>
      </button>

      <nav className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          const badge = id === 'today' ? urgentCount : id === 'loans' ? activeCount : 0;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors',
                active
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/60'
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1 text-left">{label}</span>
              {badge > 0 && (
                <span
                  className={cn(
                    'num rounded-full px-2 py-0.5 text-[11px] font-bold',
                    id === 'today'
                      ? 'bg-rose-500 text-white'
                      : active
                        ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  )}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto rounded-2xl border border-slate-200/80 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'h-2 w-2 rounded-full',
                isSyncing ? 'animate-pulse bg-amber-500' : 'bg-emerald-500'
              )}
            />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {isSyncing ? 'กำลังซิงค์…' : 'Google Sheets ซิงค์แล้ว'}
            </span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isSyncing}
            aria-label="รีเฟรช"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} />
          </button>
        </div>
        {lastSynced && (
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            ล่าสุด {lastSynced.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.
          </div>
        )}
      </div>
    </aside>
  );
}

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  onNewLoan,
  urgentCount,
}: Pick<AppNavigationProps, 'activeTab' | 'onSelectTab' | 'onNewLoan' | 'urgentCount'>) {
  const leftItems = NAV_ITEMS.slice(0, 2);
  const rightItems = NAV_ITEMS.slice(2, 4);

  const renderTab = ({ id, label, icon: Icon }: (typeof NAV_ITEMS)[number]) => {
    const active = activeTab === id;
    const showBadge = id === 'today' && urgentCount > 0;
    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelectTab(id)}
        aria-current={active ? 'page' : undefined}
        className="relative flex flex-1 flex-col items-center justify-center gap-1 py-1.5"
      >
        <div className="relative">
          <Icon
            className={cn(
              'h-5 w-5 transition-colors',
              active
                ? 'stroke-[2.4] text-emerald-600 dark:text-emerald-400'
                : 'stroke-[1.8] text-slate-400 dark:text-slate-500'
            )}
          />
          {showBadge && (
            <span className="num absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-extrabold text-white">
              {urgentCount}
            </span>
          )}
        </div>
        <span
          className={cn(
            'text-[11px] font-bold',
            active
              ? 'text-slate-900 dark:text-white'
              : 'text-slate-400 dark:text-slate-500'
          )}
        >
          {label}
        </span>
      </button>
    );
  };

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-lg md:hidden dark:border-slate-800/90 dark:bg-[#111723]/95">
      <div className="mx-auto flex max-w-lg items-center justify-between px-2 pt-1.5">
        {leftItems.map(renderTab)}

        {/* ปุ่มกลาง + ปล่อยกู้ กดง่ายด้วยนิ้วโป้งเดียว */}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={onNewLoan}
            aria-label="ปล่อยกู้รายการใหม่"
            className="-mt-5 flex h-13 w-13 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/35 ring-4 ring-white dark:bg-emerald-500 dark:text-slate-950 dark:ring-[#111723]"
          >
            <Plus className="h-6 w-6 stroke-[2.8]" />
          </button>
        </div>

        {rightItems.map(renderTab)}
      </div>
    </nav>
  );
}
