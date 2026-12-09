// ─────────────────────────────────────────────────────────────
// hooks/useLoansApp.ts — จัดการข้อมูลหลัก การซิงค์ และ Optimistic Updates
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppData,
  CapitalConfig,
  LoanRecord,
  LoanStatusAction,
} from '../types/loan';
import {
  DEFAULT_CAPITAL,
  createNewLoan,
  editExistingLoan,
  fetchAppData,
  fetchCapital,
  fetchReminderTemplate,
  saveCapital,
  saveReminderTemplate,
  updateLoanStatus,
} from '../services/dataService';
import { formatBaht, formatToSheetDate } from '../lib/format';
import { calculateInterest, computeSummary } from '../lib/loanCalc';
import { applyOptimisticSettle, createOptimisticLoan } from '../lib/optimistic';
import { DEFAULT_REMINDER_TEMPLATE } from '../lib/reminder';

export interface ToastState {
  id: number;
  text: string;
  type: 'success' | 'error';
}

export function useLoansApp() {
  const [data, setData] = useState<AppData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [capitalCfg, setCapitalCfg] = useState<CapitalConfig>({ capital: DEFAULT_CAPITAL });
  const [reminderTemplate, setReminderTemplate] = useState<string>(DEFAULT_REMINDER_TEMPLATE);
  const [toast, setToast] = useState<ToastState | null>(null);

  const capitalRef = useRef(DEFAULT_CAPITAL);
  const lastSyncMsRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, type });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const applyLoansOptimistic = useCallback((loans: LoanRecord[]) => {
    setData((prev) =>
      prev ? { ...prev, loans, summary: computeSummary(loans, capitalRef.current) } : prev
    );
  }, []);

  const refreshData = useCallback(
    async (quiet = false) => {
      if (!quiet) setIsSyncing(true);
      try {
        const next = await fetchAppData(capitalRef.current);
        if (next) {
          setData(next);
          setError(false);
          const now = new Date();
          setLastSynced(now);
          lastSyncMsRef.current = now.getTime();
        } else if (!quiet) {
          showToast('ดึงข้อมูลล่าสุดไม่สำเร็จ กรุณาลองใหม่', 'error');
        }
      } catch {
        if (!quiet) showToast('ไม่สามารถเชื่อมต่อ Google Sheets ได้', 'error');
      } finally {
        setIsSyncing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let mounted = true;
    fetchReminderTemplate().then((tpl) => {
      if (mounted && tpl) setReminderTemplate(tpl);
    });

    fetchCapital()
      .then((cfg) => {
        if (!mounted) return null;
        capitalRef.current = cfg.capital;
        setCapitalCfg(cfg);
        return fetchAppData(cfg.capital);
      })
      .then((res) => {
        if (!mounted) return;
        if (res) {
          setData(res);
          const now = new Date();
          setLastSynced(now);
          lastSyncMsRef.current = now.getTime();
        } else {
          setError(true);
        }
      })
      .catch(() => {
        if (mounted) setError(true);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const interval = window.setInterval(() => refreshData(true), 120_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncMsRef.current > 60_000) {
        refreshData(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      mounted = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshData]);

  const settleLoan = useCallback(
    async (params: {
      loan: LoanRecord;
      action: LoanStatusAction;
      actionDate: Date;
      penalty: number;
      renewFromDate?: Date;
    }): Promise<boolean> => {
      if (!data) return false;
      const { loan, action, actionDate, penalty, renewFromDate } = params;
      const prevLoans = data.loans;
      const formattedActionDate = formatToSheetDate(actionDate);
      const formattedRenewFrom =
        action === 'ต่อดอก' && renewFromDate ? formatToSheetDate(renewFromDate) : undefined;

      applyLoansOptimistic(
        applyOptimisticSettle(prevLoans, {
          loanId: loan.id,
          action,
          actionDate,
          penalty,
          renewFromDate,
        })
      );

      setIsSyncing(true);
      const ok = await updateLoanStatus(
        loan.id,
        action,
        formattedActionDate,
        Math.max(0, Math.round(penalty)),
        formattedRenewFrom
      );
      setIsSyncing(false);

      if (!ok) {
        applyLoansOptimistic(prevLoans);
        showToast('บันทึกไป Google Sheets ไม่สำเร็จ ระบบคืนค่าเดิมให้แล้ว', 'error');
        return false;
      }

      const msg =
        action === 'ชำระแล้ว'
          ? `ปิดยอด ${loan.name} สำเร็จ`
          : action === 'ต่อดอก'
            ? `ต่อดอก ${loan.name} เรียบร้อย`
            : `บันทึกหนี้เสีย ${loan.name} แล้ว`;
      showToast(msg, 'success');
      window.setTimeout(() => refreshData(true), 1800);
      return true;
    },
    [data, applyLoansOptimistic, refreshData, showToast]
  );

  const addNewLoan = useCallback(
    async (input: {
      name: string;
      principal: number;
      borrowDate: Date;
      dueDate: Date;
      daysBorrowed: number;
      interestRate: number;
      note?: string;
    }): Promise<boolean> => {
      setIsSyncing(true);
      const borrowStr = formatToSheetDate(input.borrowDate);
      const dueStr = formatToSheetDate(input.dueDate);
      const res = await createNewLoan({
        name: input.name.trim(),
        principal: input.principal,
        borrowDate: borrowStr,
        dueDate: dueStr,
        daysBorrowed: input.daysBorrowed,
        interestRate: input.interestRate,
        note: input.note?.trim() || undefined,
      });
      setIsSyncing(false);

      if (!res.success) {
        showToast('เพิ่มรายการกู้ไม่สำเร็จ กรุณาลองใหม่', 'error');
        return false;
      }

      if (data) {
        const interest = calculateInterest(input.principal, input.interestRate);
        applyLoansOptimistic([
          ...data.loans,
          createOptimisticLoan({
            id: res.id || 'N' + Date.now().toString().slice(-6),
            name: input.name.trim(),
            principal: input.principal,
            borrowDate: borrowStr,
            dueDate: dueStr,
            daysBorrowed: input.daysBorrowed,
            interestRate: input.interestRate,
            expectedInterest: interest,
            totalExpected: input.principal + interest,
            note: input.note?.trim() || '',
          }),
        ]);
      }

      showToast(`ปล่อยกู้ ${input.name.trim()} ${formatBaht(input.principal)} แล้ว`, 'success');
      window.setTimeout(() => refreshData(true), 2500);
      return true;
    },
    [data, applyLoansOptimistic, refreshData, showToast]
  );

  const addWithdrawal = useCallback(
    async (input: { amount: number; note: string; date: Date }): Promise<boolean> => {
      setIsSyncing(true);
      const dateStr = formatToSheetDate(input.date);
      const label = input.note.trim() || 'เบิก';
      const res = await createNewLoan({
        name: label,
        principal: input.amount,
        borrowDate: dateStr,
        dueDate: dateStr,
        daysBorrowed: 0,
        interestRate: 0,
        status: 'เบิก',
      });
      setIsSyncing(false);

      if (!res.success) {
        showToast('บันทึกการเบิกเงินไม่สำเร็จ', 'error');
        return false;
      }

      if (data) {
        applyLoansOptimistic([
          ...data.loans,
          createOptimisticLoan({
            name: label,
            principal: input.amount,
            borrowDate: dateStr,
            dueDate: dateStr,
            actualDate: dateStr,
            status: 'เบิก',
            isWithdrawn: true,
            totalExpected: input.amount,
          }),
        ]);
      }

      showToast(`บันทึกเบิกเงิน ${formatBaht(input.amount)} แล้ว`, 'success');
      window.setTimeout(() => refreshData(true), 2500);
      return true;
    },
    [data, applyLoansOptimistic, refreshData, showToast]
  );

  const saveLoanEdit = useCallback(
    async (
      id: string,
      edit: {
        principal: number;
        borrowDate: Date;
        dueDate: Date;
        daysBorrowed: number;
        interestRate: number;
        expectedInterest: number;
      }
    ): Promise<boolean> => {
      if (!data) return false;
      setIsSyncing(true);
      const borrowStr = formatToSheetDate(edit.borrowDate);
      const dueStr = formatToSheetDate(edit.dueDate);

      const ok = await editExistingLoan(id, {
        principal: edit.principal,
        borrowDate: borrowStr,
        dueDate: dueStr,
        daysBorrowed: edit.daysBorrowed,
        interestRate: edit.interestRate,
        expectedInterest: edit.expectedInterest,
      });
      setIsSyncing(false);

      if (!ok) {
        showToast('แก้ไขข้อมูลไม่สำเร็จ', 'error');
        return false;
      }

      applyLoansOptimistic(
        data.loans.map((l) =>
          l.id === id
            ? {
                ...l,
                principal: edit.principal,
                borrowDate: borrowStr,
                dueDate: dueStr,
                daysBorrowed: edit.daysBorrowed,
                interestRate: edit.interestRate,
                expectedInterest: edit.expectedInterest,
                totalExpected: edit.principal + edit.expectedInterest + (l.penalty || 0),
              }
            : l
        )
      );
      showToast('อัปเดตสัญญาเรียบร้อย', 'success');
      window.setTimeout(() => refreshData(true), 2200);
      return true;
    },
    [data, applyLoansOptimistic, refreshData, showToast]
  );

  const reconcileBankBalance = useCallback(
    async (actualBankBalance: number): Promise<boolean> => {
      if (!data) return false;
      const newCapital = Math.round(
        capitalCfg.capital + (actualBankBalance - data.summary.available)
      );
      if (newCapital <= 0) {
        showToast('ยอดนี้ทำให้ทุนตั้งต้นติดลบ กรุณาตรวจรายการกู้ก่อน', 'error');
        return false;
      }
      const saved = await saveCapital(newCapital, actualBankBalance);
      if (!saved) {
        showToast('บันทึกยอดทุนไม่สำเร็จ กรุณาลองใหม่', 'error');
        return false;
      }
      capitalRef.current = saved.capital;
      setCapitalCfg(saved);
      setData((prev) =>
        prev ? { ...prev, summary: computeSummary(prev.loans, saved.capital) } : prev
      );
      showToast(`ปรับยอดเงินในบัญชีเป็น ${formatBaht(actualBankBalance)} แล้ว`, 'success');
      return true;
    },
    [data, capitalCfg.capital, showToast]
  );

  const updateReminderTemplate = useCallback(
    async (nextTemplate: string): Promise<boolean> => {
      const trimmed = nextTemplate.trim();
      if (!trimmed) {
        showToast('ข้อความทวงหนี้ต้องไม่ว่างเปล่า', 'error');
        return false;
      }
      const ok = await saveReminderTemplate(trimmed);
      if (!ok) {
        showToast('บันทึกข้อความทวงหนี้ไม่สำเร็จ', 'error');
        return false;
      }
      setReminderTemplate(trimmed);
      showToast('บันทึกข้อความทวงหนี้เรียบร้อย', 'success');
      return true;
    },
    [showToast]
  );

  return {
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
  };
}
