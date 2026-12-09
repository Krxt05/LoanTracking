// ─────────────────────────────────────────────────────────────
// components/layout/AppNavigation.tsx — โครงนำทาง Editorial Monochrome (ปุ่มนิ้วเดียวบน iPhone + Sidebar บนจอใหญ่)
// ─────────────────────────────────────────────────────────────
import { memo } from 'react';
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
import type { WriteStatusInfo } from '../../hooks/useLoansApp';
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
  isOnline: boolean;
  writeStatus: WriteStatusInfo;
  onRetryWrites: () => void;
  urgentCount: number;
  activeCount: number;
  lastSynced: Date | null;
  onPreloadTab?: (tab: AppTab) => void;
  onPreloadAction?: (action: 'newLoan' | 'withdraw') => void;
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

const TH_TIME_HM = new Intl.DateTimeFormat('th-TH', {
  hour: '2-digit',
  minute: '2-digit',
});

const TH_TODAY_FULL = new Intl.DateTimeFormat('th-TH', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function formatSyncTime(date: Date | null): string {
  if (!date) return '';
  return TH_TIME_HM.format(date);
}

export const TopHeader = memo(function TopHeader({
  activeTab,
  isDark,
  onToggleTheme,
  isSyncing,
  isOnline,
  writeStatus,
  onRetryWrites,
  onRefresh,
  onWithdraw,
  onNewLoan,
  lastSynced,
  onPreloadAction,
}: Pick<
  AppNavigationProps,
  | 'activeTab'
  | 'isDark'
  | 'onToggleTheme'
  | 'isSyncing'
  | 'isOnline'
  | 'writeStatus'
  | 'onRetryWrites'
  | 'onRefresh'
  | 'onWithdraw'
  | 'onNewLoan'
  | 'lastSynced'
  | 'onPreloadAction'
>) {
  const todayStr = TH_TODAY_FULL.format(new Date());
  const timeStr = formatSyncTime(lastSynced);

  // คำนวณข้อความสถานะแบบไม่รบกวนสายตาสำหรับ iPhone & Desktop
  let statusDotClass = '';
  let mobileStatusText = '';
  let desktopStatusText = '';
  let isRetryable = false;

  if (writeStatus.state === 'saving') {
    statusDotClass = 'animate-pulse bg-amber-500';
    mobileStatusText = 'กำลังบันทึก…';
    desktopStatusText = writeStatus.currentLabel || 'กำลังบันทึก…';
  } else if (writeStatus.state === 'failed') {
    statusDotClass = 'bg-red-500';
    mobileStatusText = 'บันทึกล้มเหลว · ลองใหม่';
    desktopStatusText = 'บันทึกล้มเหลว · ลองใหม่';
    isRetryable = true;
  } else if (writeStatus.state === 'queued') {
    statusDotClass = 'bg-amber-500';
    mobileStatusText = `รอส่ง ${writeStatus.pendingCount} รายการ`;
    desktopStatusText = `ออฟไลน์ · รอส่ง ${writeStatus.pendingCount} รายการ`;
  } else if (writeStatus.state === 'saved') {
    statusDotClass = 'bg-emerald-500';
    mobileStatusText = 'บันทึกแล้ว';
    desktopStatusText = 'บันทึกแล้ว';
  } else if (!isOnline) {
    statusDotClass = 'bg-zinc-400 dark:bg-zinc-500';
    mobileStatusText = timeStr ? `ออฟไลน์ · ${timeStr}` : 'ออฟไลน์';
    desktopStatusText = timeStr ? `ออฟไลน์ · ล่าสุด ${timeStr}` : 'โหมดออฟไลน์';
  } else if (isSyncing) {
    statusDotClass = 'animate-pulse bg-amber-500';
    mobileStatusText = timeStr ? `อัปเดต ${timeStr} · ซิงค์…` : 'กำลังซิงค์…';
    desktopStatusText = 'กำลังซิงค์…';
  } else if (timeStr) {
    mobileStatusText = `อัปเดต ${timeStr}`;
    desktopStatusText = `ซิงค์ ${timeStr}`;
  }

  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-hairline bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
        {/* Left: Mobile Brand + Unobtrusive Sync/Write Subtitle / Desktop Page Title */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex min-w-0 items-center gap-2.5 md:hidden">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-950">
              P
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm leading-tight font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                Pocket Bank
              </div>
              {mobileStatusText &&
                (isRetryable ? (
                  <button
                    type="button"
                    onClick={onRetryWrites}
                    className="flex items-center gap-1 text-[11px] leading-tight font-semibold text-red-600 underline underline-offset-2 dark:text-red-400"
                  >
                    <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', statusDotClass)} />
                    <span className="truncate">{mobileStatusText}</span>
                  </button>
                ) : (
                  <div
                    className={cn(
                      'num flex items-center gap-1 text-[11px] leading-tight',
                      writeStatus.state === 'saved'
                        ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                        : writeStatus.state === 'saving' || writeStatus.state === 'queued'
                          ? 'font-medium text-amber-700 dark:text-amber-400'
                          : 'text-zinc-500 dark:text-zinc-400'
                    )}
                  >
                    {statusDotClass && (
                      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', statusDotClass)} />
                    )}
                    <span className="truncate">{mobileStatusText}</span>
                  </div>
                ))}
            </div>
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

        {/* Right: Quick Controls (40px touch targets on mobile) */}
        <div className="flex shrink-0 items-center gap-1.5">
          {desktopStatusText &&
            (isRetryable ? (
              <button
                type="button"
                onClick={onRetryWrites}
                className="mr-1.5 hidden items-center gap-1.5 rounded-lg bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-500/15 sm:inline-flex dark:text-red-400"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                <span>{desktopStatusText}</span>
              </button>
            ) : (
              <span
                className={cn(
                  'num mr-1.5 hidden items-center gap-1.5 text-xs sm:inline-flex',
                  writeStatus.state === 'saved'
                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                    : writeStatus.state === 'saving' || writeStatus.state === 'queued'
                      ? 'font-medium text-amber-700 dark:text-amber-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                {statusDotClass && (
                  <span className={cn('h-1.5 w-1.5 rounded-full', statusDotClass)} />
                )}
                <span>{desktopStatusText}</span>
              </span>
            ))}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="สลับโหมดสว่าง/มืด"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 md:h-9 md:w-9 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            {isDark ? (
              <Sun className="h-[18px] w-[18px] stroke-[1.8]" />
            ) : (
              <Moon className="h-[18px] w-[18px] stroke-[1.8]" />
            )}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isSyncing}
            aria-label="รีเฟรชข้อมูล"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 disabled:opacity-40 md:h-9 md:w-9 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <RefreshCw className={cn('h-[18px] w-[18px] stroke-[1.8]', isSyncing && 'animate-spin')} />
          </button>

          <button
            type="button"
            onPointerEnter={() => onPreloadAction?.('withdraw')}
            onTouchStart={() => onPreloadAction?.('withdraw')}
            onClick={onWithdraw}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 md:h-9 dark:text-zinc-200 dark:hover:bg-zinc-800/80"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 stroke-[1.9]" />
            <span>เบิกออก</span>
          </button>

          <button
            type="button"
            onPointerEnter={() => onPreloadAction?.('newLoan')}
            onTouchStart={() => onPreloadAction?.('newLoan')}
            onClick={onNewLoan}
            className="hidden h-9 items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800 md:flex dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.2]" />
            <span>ปล่อยกู้</span>
          </button>
        </div>
      </div>
    </header>
  );
});

export const DesktopSidebar = memo(function DesktopSidebar({
  activeTab,
  onSelectTab,
  onNewLoan,
  isSyncing,
  isOnline,
  writeStatus,
  urgentCount,
  activeCount,
  onPreloadTab,
  onPreloadAction,
}: Pick<
  AppNavigationProps,
  | 'activeTab'
  | 'onSelectTab'
  | 'onNewLoan'
  | 'isSyncing'
  | 'isOnline'
  | 'writeStatus'
  | 'urgentCount'
  | 'activeCount'
  | 'onPreloadTab'
  | 'onPreloadAction'
>) {
  const footerDot =
    writeStatus.state === 'failed'
      ? 'bg-red-500'
      : writeStatus.state === 'saving' || writeStatus.state === 'queued' || isSyncing
        ? 'animate-pulse bg-amber-500'
        : !isOnline
          ? 'bg-zinc-400'
          : 'bg-emerald-500';

  const footerLabel =
    writeStatus.state === 'saving'
      ? 'กำลังบันทึกข้อมูล…'
      : writeStatus.state === 'failed'
        ? 'บันทึกล้มเหลว · รอลองใหม่'
        : writeStatus.state === 'queued'
          ? `รอส่งคิว ${writeStatus.pendingCount} รายการ`
          : writeStatus.state === 'saved'
            ? 'บันทึกเข้าชีตแล้ว'
            : !isOnline
              ? 'โหมดออฟไลน์ (ใช้ข้อมูลแคช)'
              : isSyncing
                ? 'กำลังซิงค์ข้อมูล…'
                : 'เชื่อมต่อชีตปกติ';

  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-hairline bg-canvas p-4 md:flex">
      {/* Brand */}
      <div className="mb-6 flex items-center gap-2.5 px-2 pt-1">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-950">
          P
        </span>
        <span className="text-sm font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          Pocket Bank
        </span>
      </div>

      {/* Primary Action */}
      <button
        type="button"
        onPointerEnter={() => onPreloadAction?.('newLoan')}
        onClick={onNewLoan}
        className="mb-5 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-950 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
      >
        <Plus className="h-4 w-4 stroke-[2.2]" />
        <span>ปล่อยกู้รายการใหม่</span>
      </button>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          const badge = id === 'today' ? urgentCount : id === 'loans' ? activeCount : 0;
          return (
            <button
              key={id}
              type="button"
              onPointerEnter={() => onPreloadTab?.(id)}
              onClick={() => onSelectTab(id)}
              className={cn(
                'flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm transition-colors',
                active
                  ? 'bg-zinc-200/75 font-semibold text-zinc-950 dark:bg-zinc-800/90 dark:text-zinc-50'
                  : 'font-medium text-zinc-500 hover:bg-zinc-200/40 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'
              )}
            >
              <Icon className="h-4 w-4 stroke-[1.8]" />
              <span className="flex-1 text-left">{label}</span>
              {badge > 0 && (
                <span
                  className={cn(
                    'num rounded-md px-1.5 py-0.5 text-xs font-semibold',
                    id === 'today'
                      ? 'bg-red-500/12 text-red-600 dark:bg-red-500/18 dark:text-red-400'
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
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', footerDot)} />
        <span className="truncate">{footerLabel}</span>
      </div>
    </aside>
  );
});

export const MobileBottomNav = memo(function MobileBottomNav({
  activeTab,
  onSelectTab,
  onNewLoan,
  urgentCount,
  onPreloadTab,
  onPreloadAction,
}: Pick<
  AppNavigationProps,
  | 'activeTab'
  | 'onSelectTab'
  | 'onNewLoan'
  | 'urgentCount'
  | 'onPreloadTab'
  | 'onPreloadAction'
>) {
  const leftItems = NAV_ITEMS.slice(0, 2);
  const rightItems = NAV_ITEMS.slice(2, 4);

  const renderTab = ({ id, label, icon: Icon }: (typeof NAV_ITEMS)[number]) => {
    const active = activeTab === id;
    const showBadge = id === 'today' && urgentCount > 0;
    return (
      <button
        key={id}
        type="button"
        onTouchStart={() => onPreloadTab?.(id)}
        onPointerEnter={() => onPreloadTab?.(id)}
        onClick={() => onSelectTab(id)}
        aria-current={active ? 'page' : undefined}
        className="relative flex min-h-[50px] flex-1 flex-col items-center justify-center gap-1 py-1.5"
      >
        <div className="relative">
          <Icon
            className={cn(
              'h-5 w-5 transition-colors',
              active
                ? 'stroke-[2.1] text-zinc-950 dark:text-zinc-50'
                : 'stroke-[1.7] text-zinc-400 dark:text-zinc-500'
            )}
          />
          {showBadge && (
            <span className="num absolute -top-1.5 -right-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-surface">
              {urgentCount > 9 ? '9+' : urgentCount}
            </span>
          )}
        </div>
        <span
          className={cn(
            'text-[11px] leading-tight',
            active
              ? 'font-semibold text-zinc-950 dark:text-zinc-50'
              : 'font-medium text-zinc-500 dark:text-zinc-400'
          )}
        >
          {label}
        </span>
      </button>
    );
  };

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-surface/95 backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-md items-center justify-between px-2.5 pt-1.5">
        {leftItems.map(renderTab)}

        {/* ปุ่มกลาง + ขนาด 44x56px กดนิ้วโป้งเดียวแม่นยำ โทน Monochrome คมชัด */}
        <div className="flex flex-1 justify-center px-1">
          <button
            type="button"
            onTouchStart={() => onPreloadAction?.('newLoan')}
            onPointerEnter={() => onPreloadAction?.('newLoan')}
            onClick={onNewLoan}
            aria-label="ปล่อยกู้รายการใหม่"
            className="flex h-11 w-14 items-center justify-center rounded-xl bg-zinc-950 text-white shadow-xs hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Plus className="h-5 w-5 stroke-[2.4]" />
          </button>
        </div>

        {rightItems.map(renderTab)}
      </div>
    </nav>
  );
});
