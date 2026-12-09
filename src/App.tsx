// ─────────────────────────────────────────────────────────────
// App.tsx — โครงหลักของแอปติดตามการปล่อยกู้ (Pocket Bank)
// แยกหน้าที่ชัดเจน: State/API (useLoansApp) + Pure Calc (lib/*) + Pages & Modals
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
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
  const { themeMode, setThemeMode } = useTheme();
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

  // Modal states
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

  // อัปเดตชื่อแท็บตามจำนวนงานทวงด่วน
  useEffect(() => {
    document.title =
      urgentCount > 0 ? `(${urgentCount}) Pocket Bank · ต้องตามวันนี้` : 'Pocket Bank';
  }, [urgentCount]);

  // คัดลอกข้อความทวงทันทีในแตะเดียวจากการ์ดหน้าวันนี้
  const handleQuickCopyReminder = async (loan: LoanRecord, withPenalty: boolean) => {
    const est = estimateLoanPenalty(loan, new Date());
    const text = renderReminderMessage(reminderTemplate, loan, {
      mode: withPenalty && est.suggestedAmount > 0 ? 'late-with-penalty' : 'standard',
      penaltyEstimate: est,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast(`คัดลอกข้อความทวง ${loan.name} แล้ว วางใน Messenger ได้เลย`);
    } catch {
      // บนบางอุปกรณ์ถ้าบล็อก clipboard ให้เปิดแผ่นข้อความแทน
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

  // ── Skeleton Loading ──
  if (loading) {
    return (
      <div className="mx-auto min-h-dvh max-w-2xl space-y-4 px-4 py-6">
        <div className="flex items-center justify-between">
          <div className="h-9 w-36 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-44 animate-pulse rounded-3xl bg-white p-5 shadow-2xs dark:bg-[#131a26]" />
        <div className="h-36 animate-pulse rounded-2xl bg-white dark:bg-[#131a26]" />
        <div className="h-36 animate-pulse rounded-2xl bg-white dark:bg-[#131a26]" />
      </div>
    );
  }

  // ── Error Fallback ──
  if (error || !data) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-[#131a26]">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
            <WifiOff className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
            เชื่อมต่อข้อมูลไม่สำเร็จ
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            ไม่สามารถดึงข้อมูลจาก Google Sheets ได้ในขณะนี้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-sm font-extrabold text-white dark:bg-white dark:text-slate-950"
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
        onWithdraw={() => setWithdrawOpen(true)}
        onRefresh={() => refreshData(false)}
        isSyncing={isSyncing}
        urgentCount={urgentCount}
        activeCount={data.summary.activeCount}
        lastSynced={lastSynced}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          isSyncing={isSyncing}
          onRefresh={() => refreshData(false)}
          onWithdraw={() => setWithdrawOpen(true)}
          lastSynced={lastSynced}
        />

        <main className="pb-nav-safe mx-auto w-full max-w-2xl flex-1 px-4 pt-3.5 md:max-w-4xl md:px-8 md:py-6">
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

      {/* ── Bottom Sheets / Modals ── */}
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
          showToast('คัดลอกอัตโนมัติไม่ได้ กรุณาแตะค้างที่ข้อความเพื่อคัดลอก', 'error')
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
