// ─────────────────────────────────────────────────────────────
// hooks/useLoansApp.ts — จัดการข้อมูลหลัก (SWR Cache), คิวบันทึกออฟไลน์ และ Optimistic Updates ทุก Action
// ─────────────────────────────────────────────────────────────
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppData,
  CapitalConfig,
  LoanRecord,
  LoanStatusAction,
} from '../types/loan';
import {
  fetchCapital,
  fetchReminderTemplate,
  readCachedCapital,
  readCachedReminderTemplate,
  saveCapital,
  saveReminderTemplate,
  writeCachedCapital,
  writeCachedReminderTemplate,
} from '../services/kvClient';

// โหลด dataService (+ papaparse) แบบ Lazy หลัง First Paint เพื่อให้หน้าแรกแสดงตัวเลขจากแคชได้เร็วที่สุด
let dataServicePromise: Promise<typeof import('../services/dataService')> | null = null;
function getDataService() {
  if (!dataServicePromise) {
    dataServicePromise = import('../services/dataService');
  }
  return dataServicePromise;
}
import {
  readCachedLoansSnapshot,
  rehydrateLoansForToday,
  writeCachedLoansSnapshot,
} from '../services/appCache';
import {
  CONFIRMED_OP_TTL_MS,
  type ConfirmedWriteOp,
  type QueuedWriteOp,
  type WritePayload,
  collectPendingLoanIds,
  composeEffectiveLoans,
  countMatchingLoanRows,
  countMatchingWithdrawRows,
  isWritePayloadInCsv,
  readConfirmedOps,
  readWriteQueue,
  saveConfirmedOps,
  saveWriteQueue,
} from '../services/writeQueue';
import { formatBaht, formatToSheetDate } from '../lib/format';
import { calculateInterest, computeSummary } from '../lib/loanCalc';
import { DEFAULT_REMINDER_TEMPLATE } from '../lib/reminder';

export interface ToastState {
  id: number;
  text: string;
  type: 'success' | 'error';
}

export type WriteState = 'idle' | 'saving' | 'saved' | 'queued' | 'failed';

export interface WriteStatusInfo {
  state: WriteState;
  pendingCount: number;
  failedCount: number;
  currentLabel?: string;
}

interface InitialHydration {
  capitalCfg: CapitalConfig;
  reminderTemplate: string;
  baseLoans: LoanRecord[] | null;
  savedAt: number | null;
  queue: QueuedWriteOp[];
  confirmed: ConfirmedWriteOp[];
  appData: AppData | null;
}

function hydrateInitialState(): InitialHydration {
  const capitalCfg = readCachedCapital();
  const reminderTemplate = readCachedReminderTemplate() || DEFAULT_REMINDER_TEMPLATE;
  const cachedSnapshot = readCachedLoansSnapshot();
  const queue = readWriteQueue();
  const confirmed = readConfirmedOps();

  if (!cachedSnapshot) {
    return {
      capitalCfg,
      reminderTemplate,
      baseLoans: null,
      savedAt: null,
      queue,
      confirmed,
      appData: null,
    };
  }

  const effectiveLoans = composeEffectiveLoans(cachedSnapshot.loans, confirmed, queue);
  const summary = computeSummary(effectiveLoans, capitalCfg.capital);

  return {
    capitalCfg,
    reminderTemplate,
    baseLoans: cachedSnapshot.loans,
    savedAt: cachedSnapshot.savedAt,
    queue,
    confirmed,
    appData: {
      loans: effectiveLoans,
      summary,
    },
  };
}

export function useLoansApp() {
  const [initial] = useState<InitialHydration>(hydrateInitialState);

  const [data, setData] = useState<AppData | null>(initial.appData);
  // ถ้ามีแคชในเครื่อง ให้แสดงตัวเลขจริงทันที (loading = false) ไม่แสดง Skeleton
  const [loading, setLoading] = useState<boolean>(initial.appData === null);
  const [error, setError] = useState(false);
  // isRefreshing = กำลังดึง CSV เบื้องหลัง (ไม่บล็อกปุ่มบันทึกของผู้ใช้)
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(
    initial.savedAt ? new Date(initial.savedAt) : null
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [capitalCfg, setCapitalCfg] = useState<CapitalConfig>(initial.capitalCfg);
  const [reminderTemplate, setReminderTemplate] = useState<string>(initial.reminderTemplate);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [queueState, setQueueState] = useState<QueuedWriteOp[]>(initial.queue);
  const [confirmedState, setConfirmedState] = useState<ConfirmedWriteOp[]>(initial.confirmed);
  const [transientWrite, setTransientWrite] = useState<{
    active: 'saving' | 'saved' | 'failed' | null;
    label?: string;
  }>({ active: null });

  const capitalRef = useRef<number>(initial.capitalCfg.capital);
  const baseLoansRef = useRef<LoanRecord[]>(initial.baseLoans ?? []);
  const hasDataRef = useRef<boolean>(initial.appData !== null);
  const queueRef = useRef<QueuedWriteOp[]>(initial.queue);
  const confirmedRef = useRef<ConfirmedWriteOp[]>(initial.confirmed);
  const flushingRef = useRef<boolean>(false);
  const lastSyncMsRef = useRef<number>(initial.savedAt ?? 0);
  const lastWriteCompletedMsRef = useRef<number>(0);

  const toastTimerRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);
  const postWriteRefreshTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), text, type });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const markSavedTemporarily = useCallback((label?: string) => {
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    setTransientWrite({ active: 'saved', label });
    savedTimerRef.current = window.setTimeout(() => {
      setTransientWrite((prev) => (prev.active === 'saved' ? { active: null } : prev));
    }, 2800);
  }, []);

  /** คำนวณ AppData ใหม่จาก baseLoans + confirmedOps + queue ปัจจุบัน */
  const recomputeAppData = useCallback((nextBaseLoans?: LoanRecord[], nextCapital?: number) => {
    if (nextBaseLoans !== undefined) {
      baseLoansRef.current = nextBaseLoans;
    }
    if (nextCapital !== undefined) {
      capitalRef.current = nextCapital;
    }

    const nowMs = Date.now();
    const validConfirmed = confirmedRef.current.filter(
      (op) =>
        nowMs - op.confirmedAt < CONFIRMED_OP_TTL_MS &&
        !isWritePayloadInCsv(baseLoansRef.current, op.payload)
    );
    if (validConfirmed.length !== confirmedRef.current.length) {
      confirmedRef.current = validConfirmed;
      saveConfirmedOps(validConfirmed);
      setConfirmedState(validConfirmed);
    }

    const effectiveLoans = composeEffectiveLoans(
      rehydrateLoansForToday(baseLoansRef.current),
      validConfirmed,
      queueRef.current
    );
    const summary = computeSummary(effectiveLoans, capitalRef.current);
    hasDataRef.current = true;
    setData({ loans: effectiveLoans, summary });
  }, []);

  const syncQueueRefsAndState = useCallback((nextQueue: QueuedWriteOp[]) => {
    queueRef.current = nextQueue;
    saveWriteQueue(nextQueue);
    setQueueState(nextQueue);
  }, []);

  const refreshData = useCallback(
    async (quiet = false) => {
      // ขณะกำลังส่งข้อมูลเข้า GAS ไม่ควรดึง CSV มาชนกลางอากาศ
      if (flushingRef.current && quiet) return;
      if (!quiet) setIsRefreshing(true);
      else setIsRefreshing(true);

      try {
        const { fetchAppData } = await getDataService();
        const next = await fetchAppData(capitalRef.current);
        if (next) {
          const now = new Date();
          const nowMs = now.getTime();
          writeCachedLoansSnapshot(next.loans, nowMs);
          recomputeAppData(next.loans, capitalRef.current);
          setError(false);
          setLastSynced(now);
          lastSyncMsRef.current = nowMs;
        } else if (!quiet && !hasDataRef.current) {
          setError(true);
        } else if (!quiet) {
          showToast('ดึงข้อมูลล่าสุดไม่สำเร็จ แสดงข้อมูลแคชล่าสุดแทน', 'error');
        }
      } catch {
        if (!quiet) showToast('ไม่สามารถเชื่อมต่อ Google Sheets ได้', 'error');
      } finally {
        setIsRefreshing(false);
      }
    },
    [recomputeAppData, showToast]
  );

  const executePayloadOnGas = useCallback(async (payload: WritePayload): Promise<boolean> => {
    const { createNewLoan, editExistingLoan, updateLoanStatus } = await getDataService();
    switch (payload.kind) {
      case 'settle':
        return updateLoanStatus(
          payload.loanId,
          payload.action,
          payload.actionDateStr,
          payload.penalty,
          payload.renewFromDateStr
        );
      case 'new_loan': {
        const res = await createNewLoan(payload.loanData);
        return res.success;
      }
      case 'withdraw': {
        const res = await createNewLoan(payload.loanData);
        return res.success;
      }
      case 'edit_loan':
        return editExistingLoan(payload.loanId, payload.editData);
    }
  }, []);

  /**
   * ประมวลผลคิวเขียนข้อมูลแบบ Single-Flight (ทีละรายการตามลำดับ)
   * - รายการใหม่ที่ยังไม่เคยส่ง (attempts === 0) จะส่งทันทีเมื่อออนไลน์
   * - รายการที่เคยล้มเหลวกลางคัน (manualRetry) จะดึง CSV ล่าสุดมาตรวจก่อนส่งซ้ำเสมอ เพื่อป้องกันบันทึกเบิ้ล 100%
   */
  const flushQueue = useCallback(
    async (opts?: { includeFailed?: boolean }) => {
      if (flushingRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false);
        return;
      }

      const includeFailed = Boolean(opts?.includeFailed);
      flushingRef.current = true;

      try {
        while (queueRef.current.length > 0) {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            setIsOnline(false);
            break;
          }

          const head = queueRef.current[0];
          if (head.state === 'failed' && !includeFailed) {
            // หยุดรอให้ผู้ใช้กด "ลองใหม่" (หรือสั่ง includeFailed) เพื่อรักษาลำดับคิว
            break;
          }

          // ถ้าเคยพยายามส่งไปแล้วอย่างน้อย 1 ครั้ง หรือแอปเคยดับกลางอากาศ (ambiguousInFlight)
          // ต้องดึง CSV จริงมาเช็คก่อนส่งซ้ำ เพื่อไม่ให้เกิดแถวซ้ำใน Google Sheets เด็ดขาด
          if (head.attempts > 0 || head.ambiguousInFlight) {
            setTransientWrite({ active: 'saving', label: `กำลังตรวจสอบ ${head.label}…` });
            const { fetchAppData } = await getDataService();
            const freshCsv = await fetchAppData(capitalRef.current);
            if (!freshCsv) {
              // ยังดึง CSV มายืนยันไม่ได้ จึงยังไม่ส่งซ้ำเพื่อความปลอดภัยสูงสุด
              const markedFail = queueRef.current.map((item, idx) =>
                idx === 0 ? { ...item, state: 'failed' as const } : item
              );
              syncQueueRefsAndState(markedFail);
              showToast('ยังตรวจสอบข้อมูลล่าสุดจากชีตไม่ได้ กรุณาเช็คเน็ตแล้วลองใหม่', 'error');
              break;
            }

            const nowMs = Date.now();
            writeCachedLoansSnapshot(freshCsv.loans, nowMs);
            baseLoansRef.current = freshCsv.loans;
            setLastSynced(new Date(nowMs));
            lastSyncMsRef.current = nowMs;

            if (isWritePayloadInCsv(freshCsv.loans, head.payload)) {
              // พบว่าข้อมูลเข้าชีตไปแล้วจริง! ลบออกจากคิวทันทีโดยไม่ยิงซ้ำ
              const remaining = queueRef.current.slice(1);
              syncQueueRefsAndState(remaining);
              recomputeAppData(freshCsv.loans, capitalRef.current);
              showToast(`${head.label} บันทึกเข้าชีตเรียบร้อยแล้ว`, 'success');
              if (remaining.length === 0) {
                markSavedTemporarily('บันทึกแล้ว');
              }
              continue;
            }
          }

          // บันทึกสถานะ 'sending' ลง localStorage ก่อนเริ่มยิง fetch
          const attemptStartMs = Date.now();
          const sendingQueue = queueRef.current.map((item, idx) =>
            idx === 0
              ? {
                  ...item,
                  state: 'sending' as const,
                  attempts: item.attempts + 1,
                  lastAttemptAt: attemptStartMs,
                }
              : item
          );
          syncQueueRefsAndState(sendingQueue);
          setTransientWrite({ active: 'saving', label: `กำลังบันทึก ${head.label}…` });

          const ok = await executePayloadOnGas(head.payload);
          const elapsedMs = Date.now() - attemptStartMs;

          if (ok) {
            const confirmedEntry: ConfirmedWriteOp = {
              opId: head.opId,
              confirmedAt: Date.now(),
              payload: head.payload,
            };
            const nextConfirmed = [...confirmedRef.current, confirmedEntry];
            confirmedRef.current = nextConfirmed;
            saveConfirmedOps(nextConfirmed);
            setConfirmedState(nextConfirmed);

            const remaining = queueRef.current.slice(1);
            syncQueueRefsAndState(remaining);
            recomputeAppData();
            lastWriteCompletedMsRef.current = Date.now();
            showToast(`${head.label} สำเร็จ`, 'success');

            if (remaining.length === 0) {
              markSavedTemporarily('บันทึกแล้ว');
              if (postWriteRefreshTimerRef.current) {
                window.clearTimeout(postWriteRefreshTimerRef.current);
              }
              postWriteRefreshTimerRef.current = window.setTimeout(() => {
                refreshData(true);
              }, 2400);
            }
          } else {
            const offlineNow = typeof navigator !== 'undefined' && !navigator.onLine;
            // ถ้าระบบตัดการเชื่อมต่อทันที (<250ms ในครั้งแรก) แปลว่า request ยังไม่ทันออกนอกเครื่อง
            if (offlineNow && head.attempts === 0 && elapsedMs < 250) {
              const requeued = queueRef.current.map((item, idx) =>
                idx === 0
                  ? { ...item, state: 'queued_offline' as const, attempts: 0 }
                  : item
              );
              syncQueueRefsAndState(requeued);
              setTransientWrite({ active: null });
              showToast('ออฟไลน์: เก็บเข้าคิวแล้ว จะส่งอัตโนมัติเมื่อมีสัญญาณ', 'success');
            } else {
              const failedQueue = queueRef.current.map((item, idx) =>
                idx === 0
                  ? {
                      ...item,
                      state: 'failed' as const,
                      ambiguousInFlight: elapsedMs >= 300,
                    }
                  : item
              );
              syncQueueRefsAndState(failedQueue);
              setTransientWrite({ active: null });
              showToast('บันทึกไม่สำเร็จ กด "ลองใหม่" ด้านบนเพื่อส่งซ้ำอย่างปลอดภัย', 'error');
            }
            break;
          }
        }
      } finally {
        flushingRef.current = false;
        setTransientWrite((prev) => (prev.active === 'saving' ? { active: null } : prev));
      }
    },
    [
      executePayloadOnGas,
      markSavedTemporarily,
      recomputeAppData,
      refreshData,
      showToast,
      syncQueueRefsAndState,
    ]
  );

  const enqueueWrite = useCallback(
    (params: { dedupeKey: string; label: string; payload: WritePayload }): boolean => {
      const { dedupeKey, label, payload } = params;

      // ป้องกันการกดซ้ำรายการเดิมที่กำลังรอส่งอยู่ในคิว
      const existingIdx = queueRef.current.findIndex((item) => item.dedupeKey === dedupeKey);
      if (existingIdx !== -1) {
        const existing = queueRef.current[existingIdx];
        // กรณีแก้ไขสัญญาเดิมซ้ำขณะที่ยังอยู่ในคิวออฟไลน์และยังไม่เริ่มส่ง อนุญาตให้อัปเดตค่าล่าสุดแทนได้
        if (
          payload.kind === 'edit_loan' &&
          existing.state === 'queued_offline' &&
          existing.attempts === 0
        ) {
          const replaced = queueRef.current.map((item, idx) =>
            idx === existingIdx ? { ...item, label, payload } : item
          );
          syncQueueRefsAndState(replaced);
          recomputeAppData();
          void flushQueue();
          return true;
        }
        showToast('รายการนี้กำลังบันทึกอยู่ กรุณารอสักครู่', 'error');
        return false;
      }

      const online = typeof navigator === 'undefined' ? true : navigator.onLine;
      const newOp: QueuedWriteOp = {
        opId: `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        dedupeKey,
        createdAt: Date.now(),
        attempts: 0,
        state: 'queued_offline',
        label,
        payload,
      };

      const nextQueue = [...queueRef.current, newOp];
      syncQueueRefsAndState(nextQueue);
      recomputeAppData();

      if (!online) {
        setIsOnline(false);
        showToast(`${label} · เก็บเข้าคิวออฟไลน์แล้ว จะส่งเมื่อมีเน็ต`, 'success');
      } else {
        void flushQueue();
      }
      return true;
    },
    [flushQueue, recomputeAppData, showToast, syncQueueRefsAndState]
  );

  const retryWrites = useCallback(() => {
    setTransientWrite((prev) => (prev.active === 'failed' ? { active: null } : prev));
    if (queueRef.current.length > 0) {
      void flushQueue({ includeFailed: true });
    } else {
      void refreshData(false);
    }
  }, [flushQueue, refreshData]);

  const discardFailedWrites = useCallback(() => {
    const remaining = queueRef.current.filter((item) => item.state === 'sending');
    syncQueueRefsAndState(remaining);
    setTransientWrite({ active: null });
    recomputeAppData();
    showToast('ยกเลิกรายการค้างส่งและคืนค่าข้อมูลตามชีตแล้ว', 'success');
  }, [recomputeAppData, showToast, syncQueueRefsAndState]);

  // ── โหลดข้อมูลเริ่มต้นแบบ Parallel SWR + ตั้ง Listener ออนไลน์/สลับแอปจาก Messenger ──
  useEffect(() => {
    let mounted = true;
    const hadInitialCache = hasDataRef.current;

    if (hadInitialCache) {
      setIsRefreshing(true);
    }

    // ยิงดึงข้อความทวง ทุนตั้งต้น และ CSV พร้อมกันแบบ Parallel (ตัดปัญหา Waterfall เดิม)
    fetchReminderTemplate().then((tpl) => {
      if (mounted && tpl) setReminderTemplate(tpl);
    });

    Promise.all([
      fetchCapital(),
      getDataService().then(({ fetchAppData }) => fetchAppData(capitalRef.current)),
    ])
      .then(([cfg, csvRes]) => {
        if (!mounted) return;
        capitalRef.current = cfg.capital;
        setCapitalCfg(cfg);

        if (csvRes) {
          const now = new Date();
          const nowMs = now.getTime();
          writeCachedLoansSnapshot(csvRes.loans, nowMs);
          recomputeAppData(csvRes.loans, cfg.capital);
          setError(false);
          setLastSynced(now);
          lastSyncMsRef.current = nowMs;
        } else if (!hasDataRef.current) {
          setError(true);
        } else {
          // มีแคชเดิมอยู่แล้วแต่เน็ตหลุด: คำนวณ summary ใหม่ด้วย capital ล่าสุด
          recomputeAppData(undefined, cfg.capital);
        }
      })
      .catch(() => {
        if (mounted && !hasDataRef.current) {
          setError(true);
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
          setIsRefreshing(false);
          // หากมีคิวออฟไลน์ค้างอยู่ตั้งแต่ออกจากแอปรอบก่อนและตอนนี้ออนไลน์ ให้ส่งต่อทันที
          if (queueRef.current.some((q) => q.state === 'queued_offline')) {
            void flushQueue();
          }
        }
      });

    const interval = window.setInterval(() => {
      if (queueRef.current.length === 0 && Date.now() - lastWriteCompletedMsRef.current > 4000) {
        void refreshData(true);
      }
    }, 120_000);

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      // อัปเดตสถานะค้างชำระเผื่อข้ามวันตอนสลับกลับมาจาก Messenger
      if (hasDataRef.current) {
        recomputeAppData();
      }
      if (navigator.onLine && queueRef.current.some((q) => q.state === 'queued_offline')) {
        void flushQueue();
      }
      if (
        Date.now() - lastSyncMsRef.current > 60_000 &&
        queueRef.current.length === 0 &&
        Date.now() - lastWriteCompletedMsRef.current > 4000
      ) {
        void refreshData(true);
      }
    };

    const onOnline = () => {
      setIsOnline(true);
      if (queueRef.current.some((q) => q.state === 'queued_offline')) {
        void flushQueue();
      } else if (Date.now() - lastSyncMsRef.current > 30_000) {
        void refreshData(true);
      }
    };

    const onOffline = () => {
      setIsOnline(false);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      mounted = false;
      window.clearInterval(interval);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
      if (postWriteRefreshTimerRef.current) window.clearTimeout(postWriteRefreshTimerRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [flushQueue, recomputeAppData, refreshData]);

  // ── Actions (Optimistic ทันทีทุกคำสั่ง 0ms ไม่บล็อกแผ่น BottomSheet) ──

  const pendingLoanIds = useMemo(
    () => collectPendingLoanIds(queueState, confirmedState),
    [queueState, confirmedState]
  );

  const settleLoan = useCallback(
    async (params: {
      loan: LoanRecord;
      action: LoanStatusAction;
      actionDate: Date;
      penalty: number;
      renewFromDate?: Date;
    }): Promise<boolean> => {
      if (!hasDataRef.current) return false;
      const { loan, action, actionDate, penalty, renewFromDate } = params;

      if (loan.id.startsWith('TMP_')) {
        showToast('รายการนี้เพิ่งสร้าง กำลังรอซิงค์รหัสสัญญาจากชีตสักครู่…', 'error');
        return false;
      }

      const formattedActionDate = formatToSheetDate(actionDate);
      const formattedRenewFrom =
        action === 'ต่อดอก' && renewFromDate ? formatToSheetDate(renewFromDate) : undefined;
      const cleanPenalty = Math.max(0, Math.round(penalty));

      const actionLabel =
        action === 'ชำระแล้ว'
          ? `ปิดยอด ${loan.name}`
          : action === 'ต่อดอก'
            ? `ต่อดอก ${loan.name}`
            : `บันทึกหนี้เสีย ${loan.name}`;

      return enqueueWrite({
        dedupeKey: `settle:${loan.id}`,
        label: actionLabel,
        payload: {
          kind: 'settle',
          loanId: loan.id,
          loanName: loan.name,
          action,
          actionDateStr: formattedActionDate,
          actionDateIso: actionDate.toISOString(),
          penalty: cleanPenalty,
          renewFromDateStr: formattedRenewFrom,
          renewFromDateIso:
            action === 'ต่อดอก' && renewFromDate ? renewFromDate.toISOString() : undefined,
          optimisticRenewedId:
            action === 'ต่อดอก' ? `TMP_R${Date.now().toString().slice(-6)}` : undefined,
        },
      });
    },
    [enqueueWrite, showToast]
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
      if (!hasDataRef.current) return false;
      const cleanName = input.name.trim();
      const borrowStr = formatToSheetDate(input.borrowDate);
      const dueStr = formatToSheetDate(input.dueDate);
      const expectedInterest = calculateInterest(input.principal, input.interestRate);
      const baselineMatchCount = countMatchingLoanRows(baseLoansRef.current, {
        name: cleanName,
        principal: input.principal,
        borrowDate: borrowStr,
        dueDate: dueStr,
      });

      return enqueueWrite({
        dedupeKey: `new:${cleanName.toLowerCase()}:${Math.round(input.principal)}:${borrowStr}:${dueStr}`,
        label: `ปล่อยกู้ ${cleanName} ${formatBaht(input.principal)}`,
        payload: {
          kind: 'new_loan',
          optimisticId: `TMP_N${Date.now().toString().slice(-6)}`,
          loanData: {
            name: cleanName,
            principal: input.principal,
            borrowDate: borrowStr,
            dueDate: dueStr,
            daysBorrowed: input.daysBorrowed,
            interestRate: input.interestRate,
            note: input.note?.trim() || undefined,
          },
          expectedInterest,
          baselineMatchCount,
        },
      });
    },
    [enqueueWrite]
  );

  const addWithdrawal = useCallback(
    async (input: { amount: number; note: string; date: Date }): Promise<boolean> => {
      if (!hasDataRef.current) return false;
      const dateStr = formatToSheetDate(input.date);
      const labelNote = input.note.trim() || 'เบิก';
      const baselineMatchCount = countMatchingWithdrawRows(baseLoansRef.current, {
        name: labelNote,
        principal: input.amount,
        borrowDate: dateStr,
      });

      return enqueueWrite({
        dedupeKey: `withdraw:${labelNote.toLowerCase()}:${Math.round(input.amount)}:${dateStr}`,
        label: `เบิกเงิน ${formatBaht(input.amount)}`,
        payload: {
          kind: 'withdraw',
          optimisticId: `TMP_W${Date.now().toString().slice(-6)}`,
          loanData: {
            name: labelNote,
            principal: input.amount,
            borrowDate: dateStr,
            dueDate: dateStr,
            daysBorrowed: 0,
            interestRate: 0,
            status: 'เบิก',
          },
          baselineMatchCount,
        },
      });
    },
    [enqueueWrite]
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
      if (!hasDataRef.current) return false;
      if (id.startsWith('TMP_')) {
        showToast('รายการนี้เพิ่งสร้าง กำลังรอซิงค์รหัสสัญญาจากชีตสักครู่…', 'error');
        return false;
      }

      const borrowStr = formatToSheetDate(edit.borrowDate);
      const dueStr = formatToSheetDate(edit.dueDate);
      const targetName =
        baseLoansRef.current.find((l) => l.id === id)?.name || id;

      return enqueueWrite({
        dedupeKey: `edit:${id}`,
        label: `แก้ไขสัญญา ${targetName}`,
        payload: {
          kind: 'edit_loan',
          loanId: id,
          loanName: targetName,
          editData: {
            principal: edit.principal,
            borrowDate: borrowStr,
            dueDate: dueStr,
            daysBorrowed: edit.daysBorrowed,
            interestRate: edit.interestRate,
            expectedInterest: edit.expectedInterest,
          },
        },
      });
    },
    [enqueueWrite, showToast]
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

      // Optimistic update ทันที
      const prevCfg = capitalCfg;
      const optimisticCfg: CapitalConfig = {
        ...prevCfg,
        capital: newCapital,
        updatedAt: new Date().toISOString(),
      };
      setCapitalCfg(optimisticCfg);
      recomputeAppData(undefined, newCapital);
      setTransientWrite({ active: 'saving', label: 'กำลังบันทึกยอดทุน…' });

      const saved = await saveCapital(newCapital, actualBankBalance);
      if (!saved) {
        setCapitalCfg(prevCfg);
        recomputeAppData(undefined, prevCfg.capital);
        setTransientWrite({ active: 'failed', label: 'บันทึกยอดทุนไม่สำเร็จ' });
        showToast('บันทึกยอดทุนไม่สำเร็จ ระบบคืนค่าเดิมให้แล้ว', 'error');
        return false;
      }

      writeCachedCapital(saved);
      setCapitalCfg(saved);
      recomputeAppData(undefined, saved.capital);
      markSavedTemporarily('บันทึกแล้ว');
      showToast(`ปรับยอดเงินในบัญชีเป็น ${formatBaht(actualBankBalance)} แล้ว`, 'success');
      return true;
    },
    [capitalCfg, data, markSavedTemporarily, recomputeAppData, showToast]
  );

  const updateReminderTemplate = useCallback(
    async (nextTemplate: string): Promise<boolean> => {
      const trimmed = nextTemplate.trim();
      if (!trimmed) {
        showToast('ข้อความทวงหนี้ต้องไม่ว่างเปล่า', 'error');
        return false;
      }

      const prevTemplate = reminderTemplate;
      setReminderTemplate(trimmed);
      writeCachedReminderTemplate(trimmed);
      setTransientWrite({ active: 'saving', label: 'กำลังบันทึกข้อความ…' });

      const ok = await saveReminderTemplate(trimmed);
      if (!ok) {
        setReminderTemplate(prevTemplate);
        writeCachedReminderTemplate(prevTemplate);
        setTransientWrite({ active: 'failed', label: 'บันทึกข้อความไม่สำเร็จ' });
        showToast('บันทึกข้อความทวงหนี้ไม่สำเร็จ', 'error');
        return false;
      }

      markSavedTemporarily('บันทึกแล้ว');
      showToast('บันทึกข้อความทวงหนี้เรียบร้อย', 'success');
      return true;
    },
    [markSavedTemporarily, reminderTemplate, showToast]
  );

  const writeStatus: WriteStatusInfo = useMemo(() => {
    const sendingItem = queueState.find((q) => q.state === 'sending');
    const failedItems = queueState.filter((q) => q.state === 'failed');
    const queuedOfflineItems = queueState.filter((q) => q.state === 'queued_offline');
    const pendingCount = queueState.length;

    if (sendingItem || transientWrite.active === 'saving') {
      return {
        state: 'saving',
        pendingCount,
        failedCount: failedItems.length,
        currentLabel:
          transientWrite.label ||
          (sendingItem ? `กำลังบันทึก ${sendingItem.label}…` : 'กำลังบันทึก…'),
      };
    }

    if (failedItems.length > 0 || transientWrite.active === 'failed') {
      return {
        state: 'failed',
        pendingCount,
        failedCount: failedItems.length,
        currentLabel:
          failedItems.length > 0
            ? `บันทึกล้มเหลว (${failedItems[0].label})`
            : transientWrite.label || 'บันทึกล้มเหลว',
      };
    }

    if (queuedOfflineItems.length > 0) {
      return {
        state: isOnline ? 'saving' : 'queued',
        pendingCount,
        failedCount: 0,
        currentLabel: isOnline
          ? `กำลังส่งคิว ${queuedOfflineItems.length} รายการ…`
          : `ออฟไลน์ · รอส่ง ${queuedOfflineItems.length} รายการ`,
      };
    }

    if (transientWrite.active === 'saved') {
      return {
        state: 'saved',
        pendingCount: 0,
        failedCount: 0,
        currentLabel: transientWrite.label || 'บันทึกแล้ว',
      };
    }

    return {
      state: 'idle',
      pendingCount: 0,
      failedCount: 0,
    };
  }, [isOnline, queueState, transientWrite]);

  const isWriting = writeStatus.state === 'saving';
  const isSyncing = isRefreshing || isWriting;

  return {
    data,
    loading,
    error,
    isSyncing,
    isRefreshing,
    isWriting,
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
  };
}
