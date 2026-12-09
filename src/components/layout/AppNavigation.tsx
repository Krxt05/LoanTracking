// ─────────────────────────────────────────────────────────────
// components/layout/AppNavigation.tsx — โครงนำทางสไตล์ Mercury / Linear (สะอาด เรียบ คม)
// ─────────────────────────────────────────────────────────────
import {
  ArrowDownToLine,
  BarChart2,
  Clock,
  Moon,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Users,
} from 'lucide-react';
import type { AppTab } from '../../types/loan';
import { cn } from '../../lib/format';

interface AppNavigationProps {
  activeTab: AppTab;
  isDark: boolean;
  onToggleTheme: () => void;
  onSelectTab: (tab: AppTab) => void;
  onNewLoan: () => void;
  onWithdraw: () => void;
  onRefresh: () => void;
  isSyncing: boolean;
  urgentCount: number;
  activeCount: number;
  lastSynced: Date | null;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Clock }[] = [
  { id: 'today', label: 'วันนี้', icon: Clock },
  { id: 'loans', label: 'ลูกหนี้', icon: Users },
  { id: 'stats', label: 'สถิติ', icon: BarChart2 },
  { id: 'settings', label: 'ตั้งค่า', icon: SlidersHorizontal },
];

const TAB_TITLES: Record<AppTab, string> = {
  today: 'ภาพรวมและงานทวงวันนี้',
  loans: 'สมุดทะเบียนลูกหนี้',
  stats: 'วิเคราะห์ผลตอบแทนและความเสี่ยง',
  settings: 'ตั้งค่าระบบและบัญชี',
};

export function TopHeader({
  activeTab,
  isDark,
  onToggleTheme,
  isSyncing,
  onRefresh,
  onWithdraw,
  onNewLoan,
  lastSynced,
}: Pick<
  AppNavigationProps,
  | 'activeTab'
  | 'isDark'
  | 'onToggleTheme'
  | 'isSyncing'
  | 'onRefresh'
  | 'onWithdraw'
  | 'onNewLoan'
  | 'lastSynced'
>) {
  const todayStr = new Date().toLocaleDateString('th-TH', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-zinc-200/80 bg-[#fafafa]/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#0a0a0a]/85">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
        {/* Left: Mobile Brand / Desktop Page Title */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 md:hidden">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-950 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950">
              P
            </span>
            <span className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              Pocket Bank
            </span>
          </div>

          <div className="hidden md:block">
            <h1 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>

          <span className="hidden text-xs text-zinc-400 lg:inline">·</span>
          <span className="hidden text-xs text-zinc-500 lg:inline dark:text-zinc-400">
            {todayStr}
          </span>
        </div>

        {/* Right: Quick Controls */}
        <div className="flex items-center gap-1.5">
          {lastSynced && (
            <span className="num mr-1 hidden text-xs text-zinc-400 sm:inline">
              {isSyncing
                ? 'กำลังซิงค์…'
                : `ซิงค์ ${lastSynced.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`}
            </span>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="สลับโหมดสว่าง/มืด"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            {isDark ? (
              <Sun className="h-4 w-4 stroke-[1.75]" />
            ) : (
              <Moon className="h-4 w-4 stroke-[1.75]" />
            )}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isSyncing}
            aria-label="รีเฟรชข้อมูล"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <RefreshCw className={cn('h-4 w-4 stroke-[1.75]', isSyncing && 'animate-spin')} />
          </button>

          <button
            type="button"
            onClick={onWithdraw}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-[#141414] dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>เบิกออก</span>
          </button>

          <button
            type="button"
            onClick={onNewLoan}
            className="hidden h-8 items-center gap-1.5 rounded-lg bg-zinc-950 px-3 text-xs font-semibold text-white hover:bg-zinc-800 md:flex dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2]" />
            <span>ปล่อยกู้</span>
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
  isSyncing,
  urgentCount,
  activeCount,
}: Pick<
  AppNavigationProps,
  'activeTab' | 'onSelectTab' | 'onNewLoan' | 'isSyncing' | 'urgentCount' | 'activeCount'
>) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-zinc-200/80 bg-[#fafafa] p-4 md:flex dark:border-zinc-800/80 dark:bg-[#0a0a0a]">
      {/* Brand */}
      <div className="mb-6 flex items-center gap-2.5 px-2 pt-1">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-950 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950">
          P
        </span>
        <span className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Pocket Bank
        </span>
      </div>

      {/* Primary Action */}
      <button
        type="button"
        onClick={onNewLoan}
        className="mb-5 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-950 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
      >
        <Plus className="h-3.5 w-3.5 stroke-[2]" />
        <span>ปล่อยกู้รายการใหม่</span>
      </button>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-0.5">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          const badge = id === 'today' ? urgentCount : id === 'loans' ? activeCount : 0;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={cn(
                'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors',
                active
                  ? 'bg-zinc-200/70 font-semibold text-zinc-950 dark:bg-zinc-800/90 dark:text-zinc-50'
                  : 'font-medium text-zinc-500 hover:bg-zinc-200/40 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'
              )}
            >
              <Icon className="h-4 w-4 stroke-[1.75]" />
              <span className="flex-1 text-left">{label}</span>
              {badge > 0 && (
                <span
                  className={cn(
                    'num text-xs font-medium',
                    id === 'today'
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                  )}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Sync Footer */}
      <div className="mt-auto flex items-center gap-2 px-2 py-1.5 text-xs text-zinc-500 dark:text-zinc-500">
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            isSyncing ? 'animate-pulse bg-amber-500' : 'bg-emerald-500'
          )}
        />
        <span>{isSyncing ? 'กำลังซิงค์ข้อมูล…' : 'เชื่อมต่อชีตปกติ'}</span>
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
    const showDot = id === 'today' && urgentCount > 0;
    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelectTab(id)}
        aria-current={active ? 'page' : undefined}
        className="relative flex flex-1 flex-col items-center justify-center gap-1 py-1"
      >
        <div className="relative">
          <Icon
            className={cn(
              'h-5 w-5 transition-colors',
              active
                ? 'stroke-[2] text-zinc-950 dark:text-zinc-50'
                : 'stroke-[1.6] text-zinc-400 dark:text-zinc-500'
            )}
          />
          {showDot && (
            <span className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-[#111111]" />
          )}
        </div>
        <span
          className={cn(
            'text-xs',
            active
              ? 'font-semibold text-zinc-950 dark:text-zinc-50'
              : 'font-medium text-zinc-400 dark:text-zinc-500'
          )}
        >
          {label}
        </span>
      </button>
    );
  };

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200/80 bg-white/90 backdrop-blur-lg md:hidden dark:border-zinc-800/80 dark:bg-[#111111]/90">
      <div className="mx-auto flex max-w-md items-center justify-between px-3 pt-2">
        {leftItems.map(renderTab)}

        {/* ปุ่มกลาง + แบบเรียบหรู ไม่ยื่นลอย ไม่เรืองแสงนีออน */}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={onNewLoan}
            aria-label="ปล่อยกู้รายการใหม่"
            className="flex h-9 w-12 items-center justify-center rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950"
          >
            <Plus className="h-4 w-4 stroke-[2.2]" />
          </button>
        </div>

        {rightItems.map(renderTab)}
      </div>
    </nav>
  );
}
