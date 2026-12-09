// ─────────────────────────────────────────────────────────────
// components/layout/AppNavigation.tsx — โครงนำทาง Liquid Glass (แถบหัวกระจก + แคปซูลนำทางลอยบน iPhone + Sidebar กระจกบนจอใหญ่)
// ─────────────────────────────────────────────────────────────
import { memo, useEffect, useState } from 'react';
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
    <header className="scroll-edge pt-safe sticky top-0 z-30">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
        {/* Left: Mobile Brand + Unobtrusive Sync/Write Subtitle / Desktop Page Title */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex min-w-0 items-center gap-2.5 md:hidden">
            <span className="brand-mark flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-xs font-bold text-white dark:text-zinc-950">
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
                    className="mt-0.5 flex items-center gap-1 rounded-full bg-red-500/10 px-1.5 py-px text-[11px] leading-tight font-semibold text-red-600 dark:bg-red-500/15 dark:text-red-400"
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
                className="mr-1.5 hidden items-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/15 sm:inline-flex dark:text-red-400"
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
            className="glass liquid-glass liquid-press rounded-full flex h-10 w-10 items-center justify-center text-zinc-600 hover:text-zinc-950 md:h-9 md:w-9 dark:text-zinc-300 dark:hover:text-zinc-50"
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
            className="glass liquid-glass liquid-press rounded-full flex h-10 w-10 items-center justify-center text-zinc-600 hover:text-zinc-950 disabled:opacity-40 md:h-9 md:w-9 dark:text-zinc-300 dark:hover:text-zinc-50"
          >
            <RefreshCw className={cn('h-[18px] w-[18px] stroke-[1.8]', isSyncing && 'animate-spin')} />
          </button>

          <button
            type="button"
            onPointerEnter={() => onPreloadAction?.('withdraw')}
            onTouchStart={() => onPreloadAction?.('withdraw')}
            onClick={onWithdraw}
            className="glass liquid-glass liquid-press rounded-full flex h-10 items-center gap-1.5 px-3.5 text-xs font-semibold text-zinc-800 md:h-9 dark:text-zinc-100"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 stroke-[1.9]" />
            <span>เบิกออก</span>
          </button>

          <button
            type="button"
            onPointerEnter={() => onPreloadAction?.('newLoan')}
            onTouchStart={() => onPreloadAction?.('newLoan')}
            onClick={onNewLoan}
            className="btn-ink hidden h-9 items-center gap-1.5 bg-zinc-950 px-4 text-xs font-semibold text-white md:flex dark:bg-zinc-100 dark:text-zinc-950"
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
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 p-3 md:flex">
      <div className="glass-card flex flex-1 flex-col rounded-[26px] p-4">
      {/* Brand */}
      <div className="mb-6 flex items-center gap-2.5 px-2 pt-1">
        <span className="brand-mark flex h-8 w-8 items-center justify-center rounded-[10px] text-xs font-bold text-white dark:text-zinc-950">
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
        className="btn-ink mb-5 flex h-11 w-full items-center justify-center gap-1.5 bg-zinc-950 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950"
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
                'flex h-10 items-center gap-2.5 rounded-full px-3.5 text-sm',
                active
                  ? 'seg-thumb font-semibold text-zinc-950 dark:text-zinc-50'
                  : 'font-medium text-zinc-500 hover:bg-subtle hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              )}
            >
              <Icon className="h-4 w-4 stroke-[1.8]" />
              <span className="flex-1 text-left">{label}</span>
              {badge > 0 && (
                <span
                  className={cn(
                    'num rounded-full px-2 py-0.5 text-xs font-semibold',
                    id === 'today'
                      ? 'bg-red-500/12 text-red-600 dark:bg-red-500/18 dark:text-red-400'
                      : 'text-zinc-500 dark:text-zinc-400'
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
      <div className="mt-auto flex items-center gap-2 px-2 py-1.5 text-xs text-zinc-500 dark:text-zinc-400">
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', footerDot)} />
        <span className="truncate">{footerLabel}</span>
      </div>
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
  // iOS 26: แถบแท็บย่อตัวเมื่อเลื่อนลง และขยายกลับเมื่อเลื่อนขึ้น/อยู่บนสุด
  const [minimized, setMinimized] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const dy = y - lastY;
        if (y < 64) setMinimized(false);
        else if (dy > 6) setMinimized(true);
        else if (dy < -6) setMinimized(false);
        lastY = y;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => setMinimized(false), [activeTab]);

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === activeTab)
  );

  return (
    <nav
      className="nav-float pointer-events-none fixed inset-x-0 z-40 px-4 md:hidden"
      data-min={minimized ? 'true' : undefined}
    >
      <div className="mx-auto flex max-w-md items-end gap-2.5">
        {/* แคปซูลแท็บกระจก + เลนส์ที่ไหลไปตามแท็บที่เลือก */}
        <div
          className="liquid-tabbar glass liquid-glass pointer-events-auto relative flex h-16 flex-1 items-center rounded-full p-1.5"
          onClick={() => setMinimized(false)}
        >
          <div className="pointer-events-none absolute inset-1.5" aria-hidden="true">
            <span
              className="nav-lens liquid-lens absolute inset-y-0 left-0 w-1/4 rounded-full"
              style={{ transform: `translate3d(${activeIndex * 100}%, 0, 0)` }}
            />
          </div>
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            const showBadge = id === 'today' && urgentCount > 0;
            return (
              <button
                key={id}
                type="button"
                onTouchStart={() => onPreloadTab?.(id)}
                onPointerEnter={() => onPreloadTab?.(id)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTab(id);
                }}
                aria-current={active ? 'page' : undefined}
                aria-label={label}
                className="liquid-tab relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full"
              >
                <div className="relative">
                  <Icon
                    className={cn(
                      'h-[22px] w-[22px] transition-colors',
                      active
                        ? 'stroke-[2.1] text-zinc-950 dark:text-zinc-50'
                        : 'stroke-[1.7] text-zinc-600 dark:text-zinc-300'
                    )}
                  />
                  {showBadge && (
                    <span className="num absolute -top-1.5 -right-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white shadow-sm ring-2 ring-white/80 dark:ring-zinc-900/80">
                      {urgentCount > 9 ? '9+' : urgentCount}
                    </span>
                  )}
                </div>
                <span
                  className={cn(
                    'liquid-tab-label relative text-[11px] leading-tight',
                    active
                      ? 'font-semibold text-zinc-950 dark:text-zinc-50'
                      : 'font-medium text-zinc-600 dark:text-zinc-300'
                  )}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        {/* ปุ่มลอยวงกลมแยกจากแถบแท็บ (แบบปุ่ม accessory ของ iOS 26) */}
        <button
          type="button"
          onTouchStart={() => onPreloadAction?.('newLoan')}
          onPointerEnter={() => onPreloadAction?.('newLoan')}
          onClick={onNewLoan}
          aria-label="ปล่อยกู้รายการใหม่"
          className="liquid-fab glass liquid-glass liquid-press pointer-events-auto flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-zinc-950 dark:text-zinc-50"
        >
          <Plus className="h-7 w-7 stroke-[2.4]" />
        </button>
      </div>
    </nav>
  );
});
