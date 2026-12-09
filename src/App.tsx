// ─────────────────────────────────────────────────────────────
// App.tsx — โครงหลัก Pocket Bank (Editorial Fintech Design System)
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type {
  AppTab,
  CustomerSummary,
  LoanFilterTab,
  LoanRecord,
  LoanStatusAction,
} from './types/loan';
import {
  buildCustomerSummaries,
  buildWeeklySummary,
  computeReserveAnalysis,
  groupLoansForToday,
} from './lib/analytics';
import { estimateLoanPenalty } from './lib/loanCalc';
import { renderReminderMessage } from './lib/reminder';
import { registerServiceWorker } from './services/pushService';
import { useHashTab } from './hooks/useHashTab';
import { useLoansApp } from './hooks/useLoansApp';
import { useTheme } from './hooks/useTheme';
import {
  DesktopSidebar,
  MobileBottomNav,
  TopHeader,
} from './components/layout/AppNavigation';
import { CustomerProfileSheet } from './components/modals/CustomerProfileSheet';
import { LoanDetailSheet } from './components/modals/LoanDetailSheet';
import { NewLoanSheet, type NewLoanPrefill } from './components/modals/NewLoanSheet';
import { ReconcileSheet } from './components/modals/ReconcileSheet';
import { ReminderSheet } from './components/modals/ReminderSheet';
import { SettleLoanSheet } from './components/modals/SettleLoanSheet';
import { WithdrawSheet } from './components/modals/WithdrawSheet';
import { Toast } from './components/ui/Toast';
import { LoansPage } from './pages/LoansPage';
import { SettingsPage } from './pages/SettingsPage';
import { StatsPage } from './pages/StatsPage';
import { TodayPage } from './pages/TodayPage';

export default function App() {
  const { themeMode, setThemeMode, isDark } = useTheme();
  const [activeTab, setActiveTab] = useHashTab();
  const [loansFilter, setLoansFilter] = useState<LoanFilterTab>('active');

  const {
    data,
    loading,
    error,
    isSyncing,
    lastSynced,
    capitalCfg,
    reminderTemplate,
    toast,
    showToast,
    refreshData,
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

  useEffect(() => {
    registerServiceWorker();
  }, []);

  const customers = useMemo(
    () => (data ? buildCustomerSummaries(data.loans) : []),
    [data]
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

  const safeWithdrawable = useMemo(() => {
    if (!data) return 0;
    return computeReserveAnalysis(data.loans, data.summary).safeWithdrawable;
  }, [data]);

  useEffect(() => {
    document.title =
      urgentCount > 0 ? `(${urgentCount}) Pocket Bank` : 'Pocket Bank';
  }, [urgentCount]);

  const handleQuickCopyReminder = async (loan: LoanRecord, withPenalty: boolean) => {
    const est = estimateLoanPenalty(loan, new Date());
    const text = renderReminderMessage(reminderTemplate, loan, {
      mode: withPenalty && est.suggestedAmount > 0 ? 'late-with-penalty' : 'standard',
      penaltyEstimate: est,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast(`คัดลอกข้อความทวง ${loan.name} แล้ว`);
    } catch {
      setReminderLoan(loan);
    }
  };

  const handleNavigate = (tab: AppTab, filter?: LoanFilterTab) => {
    if (filter) setLoansFilter(filter);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickLendCustomer = (c: CustomerSummary) => {
    setNewLoanPrefill({
      name: c.name,
      principal: c.lastPrincipal,
      daysBorrowed: c.lastDaysBorrowed,
    });
    setNewLoanOpen(true);
  };

  // ── Skeleton Loading (ตามโครงสร้างจริง) ──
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

  // ── Error State ──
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
            onClick={() => window.location.reload()}
            className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <RefreshCw className="h-4 w-4" />
            <span>ลองใหม่อีกครั้ง</span>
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
        onSelectTab={(tab) => handleNavigate(tab)}
        onNewLoan={() => {
          setNewLoanPrefill(null);
          setNewLoanOpen(true);
        }}
        isSyncing={isSyncing}
        urgentCount={urgentCount}
        activeCount={data.summary.activeCount}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          activeTab={activeTab}
          isDark={isDark}
          onToggleTheme={() => setThemeMode(isDark ? 'light' : 'dark')}
          isSyncing={isSyncing}
          onRefresh={() => refreshData(false)}
          onWithdraw={() => setWithdrawOpen(true)}
          onNewLoan={() => {
            setNewLoanPrefill(null);
            setNewLoanOpen(true);
          }}
          lastSynced={lastSynced}
        />

        <main className="pb-nav-safe mx-auto w-full max-w-6xl flex-1 px-4 pt-6 md:px-8 md:py-8">
          {activeTab === 'today' && (
            <TodayPage
              loans={data.loans}
              summary={data.summary}
              thisWeekProfit={thisWeekProfit}
              onQuickCopy={handleQuickCopyReminder}
              onOpenReminder={(l) => setReminderLoan(l)}
              onOpenSettle={(loan, action) => setSettleTarget({ loan, action })}
              onSelectLoan={(l) => setDetailLoan(l)}
              onOpenReconcile={() => setReconcileOpen(true)}
              onOpenNewLoan={() => {
                setNewLoanPrefill(null);
                setNewLoanOpen(true);
              }}
              onNavigateTab={handleNavigate}
            />
          )}

          {activeTab === 'loans' && (
            <LoansPage
              loans={data.loans}
              customers={customers}
              initialFilter={loansFilter}
              onSelectLoan={(l) => setDetailLoan(l)}
              onRemindLoan={(l) => setReminderLoan(l)}
              onSelectCustomer={(c) => setSelectedCustomer(c)}
              onQuickLendCustomer={handleQuickLendCustomer}
            />
          )}

          {activeTab === 'stats' && (
            <StatsPage
              loans={data.loans}
              summary={data.summary}
              capital={capitalCfg.capital}
              onSelectLoan={(l) => setDetailLoan(l)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              loans={data.loans}
              summary={data.summary}
              capitalCfg={capitalCfg}
              reminderTemplate={reminderTemplate}
              themeMode={themeMode}
              isSyncing={isSyncing}
              lastSynced={lastSynced}
              onChangeTheme={setThemeMode}
              onOpenReconcile={() => setReconcileOpen(true)}
              onOpenWithdraw={() => setWithdrawOpen(true)}
              onOpenTemplateEditor={() => setTemplateEditorOnly(true)}
              onRefresh={() => refreshData(false)}
              onToast={showToast}
            />
          )}
        </main>

        <MobileBottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => handleNavigate(tab)}
          onNewLoan={() => {
            setNewLoanPrefill(null);
            setNewLoanOpen(true);
          }}
          urgentCount={urgentCount}
        />
      </div>

      {/* ── Modals / Bottom Sheets ── */}
      <NewLoanSheet
        open={newLoanOpen}
        prefill={newLoanPrefill}
        customers={customers}
        availableCash={data.summary.available}
        isSubmitting={isSyncing}
        onClose={() => {
          setNewLoanOpen(false);
          setNewLoanPrefill(null);
        }}
        onCreate={addNewLoan}
      />

      <SettleLoanSheet
        loan={settleTarget?.loan ?? null}
        initialAction={settleTarget?.action ?? 'ชำระแล้ว'}
        isSubmitting={isSyncing}
        onClose={() => setSettleTarget(null)}
        onConfirm={settleLoan}
      />

      <LoanDetailSheet
        loan={detailLoan}
        isSubmitting={isSyncing}
        onClose={() => setDetailLoan(null)}
        onOpenSettle={(loan, action) => setSettleTarget({ loan, action })}
        onOpenReminder={(loan) => setReminderLoan(loan)}
        onOpenCustomer={(borrowerName) => {
          const found = customers.find((c) => c.name === borrowerName);
          if (found) setSelectedCustomer(found);
        }}
        onSaveEdit={saveLoanEdit}
      />

      <CustomerProfileSheet
        customer={selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
        onSelectLoan={(loan) => setDetailLoan(loan)}
        onQuickLend={handleQuickLendCustomer}
      />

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

      <WithdrawSheet
        open={withdrawOpen}
        availableCash={data.summary.available}
        safeWithdrawable={safeWithdrawable}
        isSubmitting={isSyncing}
        onClose={() => setWithdrawOpen(false)}
        onSubmit={addWithdrawal}
      />

      <ReconcileSheet
        open={reconcileOpen}
        summary={data.summary}
        capitalCfg={capitalCfg}
        onClose={() => setReconcileOpen(false)}
        onReconcile={reconcileBankBalance}
      />
    </div>
  );
}
