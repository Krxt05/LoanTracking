// ─────────────────────────────────────────────────────────────
// App.tsx — โครงหลัก Pocket Bank (Editorial Fintech Design System · Performance Tuned)
// ─────────────────────────────────────────────────────────────
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type {
  AppTab,
  CustomerSummary,
  LoanFilterTab,
  LoanRecord,
  LoanStatusAction,
} from './types/loan';
import type { NewLoanPrefill } from './components/modals/NewLoanSheet';
import {
  buildCustomerSummaries,
  buildWeeklySummary,
  computeReserveAnalysis,
  groupLoansForToday,
} from './lib/analytics';
import { estimateLoanPenalty } from './lib/loanCalc';
import { renderReminderMessage } from './lib/reminder';
import {
  applyServiceWorkerUpdate,
  onServiceWorkerUpdateAvailable,
  registerServiceWorker,
} from './services/pushService';
import { useHashTab } from './hooks/useHashTab';
import { useLoansApp } from './hooks/useLoansApp';
import { useTheme } from './hooks/useTheme';
import {
  DesktopSidebar,
  MobileBottomNav,
  TopHeader,
} from './components/layout/AppNavigation';
import { Toast } from './components/ui/Toast';
import { TodayPage } from './pages/TodayPage';

// ── Lazy-loaded Secondary Pages (ไม่โหลดเข้า Initial Critical Path ตอนเปิดหน้า "วันนี้") ──
const loadLoansPage = () => import('./pages/LoansPage');
const loadStatsPage = () => import('./pages/StatsPage');
const loadSettingsPage = () => import('./pages/SettingsPage');

const LoansPage = lazy(loadLoansPage);
const StatsPage = lazy(loadStatsPage);
const SettingsPage = lazy(loadSettingsPage);

// ── Lazy-loaded Bottom Sheets (โหลดเมื่อใช้งานหรือช่วง Idle หลัง First Paint) ──
const loadNewLoanSheet = () => import('./components/modals/NewLoanSheet');
const loadSettleLoanSheet = () => import('./components/modals/SettleLoanSheet');
const loadLoanDetailSheet = () => import('./components/modals/LoanDetailSheet');
const loadCustomerProfileSheet = () => import('./components/modals/CustomerProfileSheet');
const loadReminderSheet = () => import('./components/modals/ReminderSheet');
const loadWithdrawSheet = () => import('./components/modals/WithdrawSheet');
const loadReconcileSheet = () => import('./components/modals/ReconcileSheet');

const NewLoanSheet = lazy(loadNewLoanSheet);
const SettleLoanSheet = lazy(loadSettleLoanSheet);
const LoanDetailSheet = lazy(loadLoanDetailSheet);
const CustomerProfileSheet = lazy(loadCustomerProfileSheet);
const ReminderSheet = lazy(loadReminderSheet);
const WithdrawSheet = lazy(loadWithdrawSheet);
const ReconcileSheet = lazy(loadReconcileSheet);

function TabFallback() {
  return (
    <div className="space-y-4 py-2">
      <div className="h-10 w-48 animate-pulse rounded-xl bg-subtle" />
      <div className="h-36 animate-pulse rounded-2xl border border-hairline bg-surface" />
      <div className="h-36 animate-pulse rounded-2xl border border-hairline bg-surface" />
    </div>
  );
}

export default function App() {
  const { themeMode, setThemeMode, isDark } = useTheme();
  const [activeTab, setActiveTab] = useHashTab();
  const [loansFilter, setLoansFilter] = useState<LoanFilterTab>('active');
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);

  const {
    data,
    loading,
    error,
    isSyncing,
    isRefreshing,
    isOnline,
    writeStatus,
    pendingLoanIds,
    lastSynced,
    capitalCfg,
    reminderTemplate,
    toast,
    showToast,
    refreshData,
    retryWrites,
    discardFailedWrites,
    settleLoan,
    addNewLoan,
    addWithdrawal,
    saveLoanEdit,
    reconcileBankBalance,
    updateReminderTemplate,
  } = useLoansApp();

  const [newLoanOpen, setNewLoanOpen] = useState(false);
  const [newLoanPrefill, setNewLoanPrefill] = useState<NewLoanPrefill | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [detailLoan, setDetailLoan] = useState<LoanRecord | null>(null);
  const [settleTarget, setSettleTarget] = useState<{
    loan: LoanRecord;
    action: LoanStatusAction;
  } | null>(null);
  const [reminderLoan, setReminderLoan] = useState<LoanRecord | null>(null);
  const [templateEditorOnly, setTemplateEditorOnly] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSummary | null>(null);

  // บันทึกว่า Sheet ใดเคยถูกเปิดแล้วบ้าง เพื่อคง DOM ไว้ให้เล่น Exit Animation 170ms ได้นุ่มนวล
  // แต่ไม่ต้อง Mount Sheet ทั้ง 7 ตัวตั้งแต่ตอนบูตแอปครั้งแรก
  const [mountedSheets, setMountedSheets] = useState({
    newLoan: false,
    settle: false,
    detail: false,
    customer: false,
    reminder: false,
    withdraw: false,
    reconcile: false,
  });

  useEffect(() => {
    registerServiceWorker();
    return onServiceWorkerUpdateAvailable(() => {
      setSwUpdateAvailable(true);
    });
  }, []);

  // Preload โมดูลที่ใช้บ่อยในช่วงเบราว์เซอร์ว่างหลัง First Paint เพื่อเปิด Bottom Sheet / สลับแท็บใน 0ms
  useEffect(() => {
    if (loading) return;
    const idleApi = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const preloadCommon = () => {
      void loadSettleLoanSheet();
      void loadNewLoanSheet();
      void loadReminderSheet();
      void loadLoanDetailSheet();
      void loadLoansPage();
    };

    if (typeof idleApi.requestIdleCallback === 'function') {
      const id = idleApi.requestIdleCallback(preloadCommon, { timeout: 1500 });
      return () => idleApi.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preloadCommon, 650);
    return () => window.clearTimeout(timer);
  }, [loading]);

  const anyModalOpen =
    newLoanOpen ||
    withdrawOpen ||
    reconcileOpen ||
    Boolean(detailLoan) ||
    Boolean(settleTarget) ||
    Boolean(reminderLoan) ||
    templateEditorOnly ||
    Boolean(selectedCustomer);

  // อัปเดต Service Worker เวอร์ชันใหม่อัตโนมัติแบบไร้รอยต่อตอนผู้ใช้สลับไปแอป Messenger (หากไม่มีฟอร์มค้างอยู่)
  useEffect(() => {
    if (!swUpdateAvailable) return;
    const onVisChange = () => {
      if (
        document.visibilityState === 'hidden' &&
        !anyModalOpen &&
        writeStatus.pendingCount === 0 &&
        writeStatus.state !== 'saving'
      ) {
        applyServiceWorkerUpdate();
      }
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, [anyModalOpen, swUpdateAvailable, writeStatus.pendingCount, writeStatus.state]);

  // คำนวณสรุปรายคนเฉพาะเมื่ออยู่ในหน้า/แผ่นที่ต้องใช้จริง (ลดงาน CPU ตอนเปิดหน้า "วันนี้")
  const needsCustomers =
    activeTab === 'loans' ||
    newLoanOpen ||
    mountedSheets.newLoan ||
    Boolean(detailLoan) ||
    Boolean(selectedCustomer) ||
    mountedSheets.customer;

  const customers = useMemo(
    () => (data && needsCustomers ? buildCustomerSummaries(data.loans) : []),
    [data, needsCustomers]
  );

  const urgentCount = useMemo(() => {
    if (!data) return 0;
    const q = groupLoansForToday(data.loans);
    return q.overdue.length + q.dueToday.length;
  }, [data]);

  const thisWeekProfit = useMemo(() => {
    if (!data) return 0;
    const w = buildWeeklySummary(data.loans).find((row) => row.isCurrent);
    return w ? w.realProfit : 0;
  }, [data]);

  // คำนวณยอดเบิกปลอดภัยเฉพาะเมื่อเปิดแผ่น WithdrawSheet
  const safeWithdrawable = useMemo(() => {
    if (!data || (!withdrawOpen && !mountedSheets.withdraw)) return 0;
    return computeReserveAnalysis(data.loans, data.summary).safeWithdrawable;
  }, [data, mountedSheets.withdraw, withdrawOpen]);

  useEffect(() => {
    document.title =
      urgentCount > 0 ? `(${urgentCount}) Pocket Bank` : 'Pocket Bank';
  }, [urgentCount]);

  const handlePreloadTab = useCallback((tab: AppTab) => {
    if (tab === 'loans') void loadLoansPage();
    else if (tab === 'stats') void loadStatsPage();
    else if (tab === 'settings') void loadSettingsPage();
  }, []);

  const handlePreloadAction = useCallback((action: 'newLoan' | 'withdraw') => {
    if (action === 'newLoan') void loadNewLoanSheet();
    else if (action === 'withdraw') void loadWithdrawSheet();
  }, []);

  const handleToggleTheme = useCallback(() => {
    setThemeMode(isDark ? 'light' : 'dark');
  }, [isDark, setThemeMode]);

  const handleManualRefresh = useCallback(() => {
    void refreshData(false);
  }, [refreshData]);

  const handleOpenNewLoanFresh = useCallback(() => {
    setNewLoanPrefill(null);
    setMountedSheets((prev) => (prev.newLoan ? prev : { ...prev, newLoan: true }));
    setNewLoanOpen(true);
  }, []);

  const handleOpenWithdraw = useCallback(() => {
    setMountedSheets((prev) => (prev.withdraw ? prev : { ...prev, withdraw: true }));
    setWithdrawOpen(true);
  }, []);

  const handleOpenReconcile = useCallback(() => {
    void loadReconcileSheet();
    setMountedSheets((prev) => (prev.reconcile ? prev : { ...prev, reconcile: true }));
    setReconcileOpen(true);
  }, []);

  const handleOpenDetail = useCallback((l: LoanRecord) => {
    setMountedSheets((prev) => (prev.detail ? prev : { ...prev, detail: true }));
    setDetailLoan(l);
  }, []);

  const handleOpenSettle = useCallback((loan: LoanRecord, action: LoanStatusAction) => {
    setMountedSheets((prev) => (prev.settle ? prev : { ...prev, settle: true }));
    setSettleTarget({ loan, action });
  }, []);

  const handleOpenReminder = useCallback((l: LoanRecord) => {
    setMountedSheets((prev) => (prev.reminder ? prev : { ...prev, reminder: true }));
    setReminderLoan(l);
  }, []);

  const handleOpenTemplateEditor = useCallback(() => {
    void loadReminderSheet();
    setMountedSheets((prev) => (prev.reminder ? prev : { ...prev, reminder: true }));
    setTemplateEditorOnly(true);
  }, []);

  const handleSelectCustomer = useCallback((c: CustomerSummary) => {
    void loadCustomerProfileSheet();
    setMountedSheets((prev) => (prev.customer ? prev : { ...prev, customer: true }));
    setSelectedCustomer(c);
  }, []);

  const handleOpenCustomerByName = useCallback(
    (borrowerName: string) => {
      if (!data) return;
      const list = customers.length > 0 ? customers : buildCustomerSummaries(data.loans);
      const found = list.find((c) => c.name === borrowerName);
      if (found) {
        void loadCustomerProfileSheet();
        setMountedSheets((prev) => (prev.customer ? prev : { ...prev, customer: true }));
        setSelectedCustomer(found);
      }
    },
    [customers, data]
  );

  const handleQuickCopyReminder = useCallback(
    async (loan: LoanRecord, withPenalty: boolean) => {
      const est = estimateLoanPenalty(loan, new Date());
      const text = renderReminderMessage(reminderTemplate, loan, {
        mode: withPenalty && est.suggestedAmount > 0 ? 'late-with-penalty' : 'standard',
        penaltyEstimate: est,
      });
      try {
        await navigator.clipboard.writeText(text);
        showToast(`คัดลอกข้อความทวง ${loan.name} แล้ว`);
      } catch {
        handleOpenReminder(loan);
      }
    },
    [handleOpenReminder, reminderTemplate, showToast]
  );

  const handleNavigate = useCallback(
    (tab: AppTab, filter?: LoanFilterTab) => {
      handlePreloadTab(tab);
      if (filter) setLoansFilter(filter);
      setActiveTab(tab);
      // เลื่อนกลับด้านบนทันทีแบบ Native Tab (ไม่ใช้ smooth scroll ข้าม DOM ที่ทำให้เกิด Layout Jump)
      window.scrollTo(0, 0);
    },
    [handlePreloadTab, setActiveTab]
  );

  const handleQuickLendCustomer = useCallback((c: CustomerSummary) => {
    setNewLoanPrefill({
      name: c.name,
      principal: c.lastPrincipal,
      daysBorrowed: c.lastDaysBorrowed,
    });
    setMountedSheets((prev) => (prev.newLoan ? prev : { ...prev, newLoan: true }));
    setNewLoanOpen(true);
  }, []);

  // ── Skeleton Loading (แสดงเฉพาะเปิดครั้งแรกสุดที่ยังไม่มีแคชในเครื่องเท่านั้น) ──
  if (loading) {
    return (
      <div className="mx-auto min-h-dvh max-w-5xl px-4 py-8 md:px-8">
        <div className="h-4 w-28 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-2.5 h-11 w-52 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-6 grid grid-cols-2 gap-px border-y border-hairline bg-hairline sm:grid-cols-4">
          <div className="h-20 bg-canvas p-3">
            <div className="h-full animate-pulse rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
          </div>
          <div className="h-20 bg-canvas p-3">
            <div className="h-full animate-pulse rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
          </div>
          <div className="h-20 bg-canvas p-3">
            <div className="h-full animate-pulse rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
          </div>
          <div className="h-20 bg-canvas p-3">
            <div className="h-full animate-pulse rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
          </div>
        </div>
        <div className="mt-8 space-y-3">
          <div className="h-28 animate-pulse rounded-xl border border-hairline bg-surface" />
          <div className="h-28 animate-pulse rounded-xl border border-hairline bg-surface" />
        </div>
      </div>
    );
  }

  // ── Error State (เฉพาะไม่มีทั้งแคชและดึงข้อมูลเครือข่ายไม่สำเร็จ) ──
  if (error || !data) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-2xl border border-hairline bg-surface p-6">
          <h1 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            เชื่อมต่อข้อมูลไม่สำเร็จ
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
            ไม่สามารถดึงข้อมูลจาก Google Sheets ได้ในขณะนี้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง
          </p>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={handleManualRefresh}
            className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-45 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'กำลังเชื่อมต่อ…' : 'ลองใหม่อีกครั้ง'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh md:flex">
      <Toast toast={toast} />

      <DesktopSidebar
        activeTab={activeTab}
        onSelectTab={handleNavigate}
        onNewLoan={handleOpenNewLoanFresh}
        isSyncing={isSyncing}
        isOnline={isOnline}
        writeStatus={writeStatus}
        urgentCount={urgentCount}
        activeCount={data.summary.activeCount}
        onPreloadTab={handlePreloadTab}
        onPreloadAction={handlePreloadAction}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          activeTab={activeTab}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          isSyncing={isSyncing}
          isOnline={isOnline}
          writeStatus={writeStatus}
          onRetryWrites={retryWrites}
          onRefresh={handleManualRefresh}
          onWithdraw={handleOpenWithdraw}
          onNewLoan={handleOpenNewLoanFresh}
          lastSynced={lastSynced}
          onPreloadAction={handlePreloadAction}
        />

        {/* ── แถบจัดการคิวบันทึกข้อมูล / ลองส่งใหม่เมื่อเน็ตหลุด / อัปเดตแอปเวอร์ชันใหม่ ── */}
        {writeStatus.state === 'failed' && (
          <div className="border-b border-red-500/20 bg-red-500/[0.06] px-4 py-2.5 md:px-8 dark:bg-red-500/12">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-red-700 dark:text-red-300">
                <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" />
                <span>
                  {writeStatus.currentLabel} · ตรวจชีตก่อนส่งใหม่ทุกครั้ง ไม่บันทึกเบิ้ล
                </span>
              </div>
              <div className="flex items-center gap-2">
                {writeStatus.pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={discardFailedWrites}
                    className="h-8 rounded-lg border border-hairline bg-surface px-2.5 text-xs font-semibold text-zinc-600 hover:bg-subtle dark:text-zinc-300"
                  >
                    ยกเลิก
                  </button>
                )}
                <button
                  type="button"
                  onClick={retryWrites}
                  className="h-8 rounded-lg bg-zinc-950 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                >
                  ลองส่งใหม่
                </button>
              </div>
            </div>
          </div>
        )}

        {writeStatus.state === 'queued' && (
          <div className="border-b border-amber-500/20 bg-amber-500/[0.06] px-4 py-2 md:px-8 dark:bg-amber-500/10">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-medium text-amber-800 dark:text-amber-300">
                <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                <span>
                  {writeStatus.currentLabel} · จะซิงค์เข้า Google Sheets อัตโนมัติทันทีที่มีสัญญาณ
                </span>
              </div>
              <button
                type="button"
                onClick={discardFailedWrites}
                className="h-7 rounded-lg border border-hairline bg-surface px-2.5 text-xs font-semibold text-zinc-600 hover:bg-subtle dark:text-zinc-300"
              >
                ยกเลิกคิว
              </button>
            </div>
          </div>
        )}

        {swUpdateAvailable &&
          writeStatus.state !== 'failed' &&
          writeStatus.state !== 'queued' && (
            <div className="border-b border-hairline bg-subtle/80 px-4 py-2 md:px-8">
              <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 text-xs">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">
                  มีอัปเดตแอป Pocket Bank เวอร์ชันใหม่พร้อมใช้งาน
                </span>
                <button
                  type="button"
                  onClick={applyServiceWorkerUpdate}
                  className="h-7 shrink-0 rounded-lg bg-zinc-950 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                >
                  อัปเดตตอนนี้
                </button>
              </div>
            </div>
          )}

        <main className="pb-nav-safe mx-auto w-full max-w-6xl flex-1 px-4 pt-6 md:px-8 md:py-8">
          <div key={activeTab} className="animate-tab">
            {activeTab === 'today' && (
              <TodayPage
                loans={data.loans}
                summary={data.summary}
                thisWeekProfit={thisWeekProfit}
                pendingLoanIds={pendingLoanIds}
                onQuickCopy={handleQuickCopyReminder}
                onOpenReminder={handleOpenReminder}
                onOpenSettle={handleOpenSettle}
                onSelectLoan={handleOpenDetail}
                onOpenReconcile={handleOpenReconcile}
                onOpenNewLoan={handleOpenNewLoanFresh}
                onNavigateTab={handleNavigate}
              />
            )}

            {activeTab === 'loans' && (
              <Suspense fallback={<TabFallback />}>
                <LoansPage
                  loans={data.loans}
                  customers={customers}
                  initialFilter={loansFilter}
                  onSelectLoan={handleOpenDetail}
                  onRemindLoan={handleOpenReminder}
                  onSelectCustomer={handleSelectCustomer}
                  onQuickLendCustomer={handleQuickLendCustomer}
                />
              </Suspense>
            )}

            {activeTab === 'stats' && (
              <Suspense fallback={<TabFallback />}>
                <StatsPage
                  loans={data.loans}
                  summary={data.summary}
                  capital={capitalCfg.capital}
                  onSelectLoan={handleOpenDetail}
                />
              </Suspense>
            )}

            {activeTab === 'settings' && (
              <Suspense fallback={<TabFallback />}>
                <SettingsPage
                  loans={data.loans}
                  summary={data.summary}
                  capitalCfg={capitalCfg}
                  reminderTemplate={reminderTemplate}
                  themeMode={themeMode}
                  isSyncing={isSyncing}
                  lastSynced={lastSynced}
                  onChangeTheme={setThemeMode}
                  onOpenReconcile={handleOpenReconcile}
                  onOpenWithdraw={handleOpenWithdraw}
                  onOpenTemplateEditor={handleOpenTemplateEditor}
                  onRefresh={handleManualRefresh}
                  onToast={showToast}
                />
              </Suspense>
            )}
          </div>
        </main>

        <MobileBottomNav
          activeTab={activeTab}
          onSelectTab={handleNavigate}
          onNewLoan={handleOpenNewLoanFresh}
          urgentCount={urgentCount}
          onPreloadTab={handlePreloadTab}
          onPreloadAction={handlePreloadAction}
        />
      </div>

      {/* ── Modals / Bottom Sheets (Lazy-loaded & Mounted On-Demand) ── */}
      <Suspense fallback={null}>
        {mountedSheets.newLoan && (
          <NewLoanSheet
            open={newLoanOpen}
            prefill={newLoanPrefill}
            customers={customers}
            availableCash={data.summary.available}
            isSubmitting={false}
            onClose={() => {
              setNewLoanOpen(false);
              setNewLoanPrefill(null);
            }}
            onCreate={addNewLoan}
          />
        )}

        {mountedSheets.settle && (
          <SettleLoanSheet
            loan={settleTarget?.loan ?? null}
            initialAction={settleTarget?.action ?? 'ชำระแล้ว'}
            isSubmitting={false}
            onClose={() => setSettleTarget(null)}
            onConfirm={settleLoan}
          />
        )}

        {mountedSheets.detail && (
          <LoanDetailSheet
            loan={detailLoan}
            isSubmitting={false}
            onClose={() => setDetailLoan(null)}
            onOpenSettle={handleOpenSettle}
            onOpenReminder={handleOpenReminder}
            onOpenCustomer={handleOpenCustomerByName}
            onSaveEdit={saveLoanEdit}
          />
        )}

        {mountedSheets.customer && (
          <CustomerProfileSheet
            customer={selectedCustomer}
            onClose={() => setSelectedCustomer(null)}
            onSelectLoan={handleOpenDetail}
            onQuickLend={handleQuickLendCustomer}
          />
        )}

        {mountedSheets.reminder && (
          <ReminderSheet
            loan={reminderLoan}
            editTemplateOnly={templateEditorOnly}
            template={reminderTemplate}
            onClose={() => {
              setReminderLoan(null);
              setTemplateEditorOnly(false);
            }}
            onCopySuccess={(msg) => showToast(msg, 'success')}
            onCopyError={() =>
              showToast('คัดลอกอัตโนมัติไม่ได้ กรุณาแตะค้างที่ข้อความ', 'error')
            }
            onSaveTemplate={updateReminderTemplate}
          />
        )}

        {mountedSheets.withdraw && (
          <WithdrawSheet
            open={withdrawOpen}
            availableCash={data.summary.available}
            safeWithdrawable={safeWithdrawable}
            isSubmitting={false}
            onClose={() => setWithdrawOpen(false)}
            onSubmit={addWithdrawal}
          />
        )}

        {mountedSheets.reconcile && (
          <ReconcileSheet
            open={reconcileOpen}
            summary={data.summary}
            capitalCfg={capitalCfg}
            onClose={() => setReconcileOpen(false)}
            onReconcile={reconcileBankBalance}
          />
        )}
      </Suspense>
    </div>
  );
}
