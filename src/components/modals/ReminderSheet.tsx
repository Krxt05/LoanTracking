// ─────────────────────────────────────────────────────────────
// components/modals/ReminderSheet.tsx — ข้อความทวงหนี้ Messenger และแก้ไข Template
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Send } from 'lucide-react';
import type { LoanRecord } from '../../types/loan';
import { cn, formatBaht } from '../../lib/format';
import { estimateLoanPenalty } from '../../lib/loanCalc';
import {
  REMINDER_TOKENS,
  type ReminderMode,
  isReminderTemplatePlaceholder,
  renderReminderMessage,
} from '../../lib/reminder';
import { BottomSheet } from '../ui/BottomSheet';

interface ReminderSheetProps {
  loan: LoanRecord | null;
  editTemplateOnly?: boolean;
  template: string;
  onClose: () => void;
  onCopySuccess: (msg: string) => void;
  onCopyError: () => void;
  onSaveTemplate: (nextTemplate: string) => Promise<boolean>;
}

export function ReminderSheet({
  loan,
  editTemplateOnly = false,
  template,
  onClose,
  onCopySuccess,
  onCopyError,
  onSaveTemplate,
}: ReminderSheetProps) {
  const [isEditingTemplate, setIsEditingTemplate] = useState(editTemplateOnly);
  const [draft, setDraft] = useState(template);
  const [isSaving, setIsSaving] = useState(false);
  const [mode, setMode] = useState<ReminderMode>('standard');
  const saveLockRef = useRef(false);

  const lastLoanRef = useRef<LoanRecord | null>(loan);
  if (loan) lastLoanRef.current = loan;
  const open = Boolean(loan) || editTemplateOnly;
  const viewLoan = open ? (loan ?? (editTemplateOnly ? null : lastLoanRef.current)) : lastLoanRef.current;

  const penEst = useMemo(
    () => (viewLoan ? estimateLoanPenalty(viewLoan, new Date()) : null),
    [viewLoan]
  );

  useEffect(() => {
    setIsEditingTemplate(editTemplateOnly);
    setDraft(template);
    saveLockRef.current = false;
    setIsSaving(false);
    if (loan) {
      const est = estimateLoanPenalty(loan, new Date());
      setMode(est.suggestedAmount > 0 ? 'late-with-penalty' : 'standard');
    }
  }, [loan, editTemplateOnly, template]);

  const renderedText = viewLoan
    ? renderReminderMessage(template, viewLoan, {
        mode,
        penaltyEstimate: penEst ?? undefined,
      })
    : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(renderedText);
      onCopySuccess('คัดลอกข้อความแล้ว วางในแชทได้เลย');
    } catch {
      onCopyError();
    }
  };

  const handleShareMessenger = async () => {
    try {
      await navigator.clipboard.writeText(renderedText);
    } catch {
      // ignore
    }

    if (navigator.share) {
      try {
        await navigator.share({ text: renderedText });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    window.open('https://www.messenger.com/', '_blank', 'noopener,noreferrer');
    onCopySuccess('คัดลอกแล้ว เปิด Messenger แล้ววางได้เลย');
  };

  const handleSaveTemplate = async () => {
    if (isSaving || saveLockRef.current) return;
    saveLockRef.current = true;
    setIsSaving(true);
    try {
      const ok = await onSaveTemplate(draft);
      if (ok) {
        if (editTemplateOnly) onClose();
        else setIsEditingTemplate(false);
      }
    } finally {
      saveLockRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      subtitle={
        isEditingTemplate
          ? 'บันทึกไว้บน Vercel KV ไม่เก็บเลขบัญชีลงซอร์สโค้ด'
          : viewLoan
            ? `${viewLoan.name} · ${viewLoan.id}`
            : undefined
      }
      title={isEditingTemplate ? 'แก้ไขข้อความทวงหนี้' : 'ข้อความทวงหนี้'}
      headerRight={
        !editTemplateOnly && viewLoan ? (
          <button
            type="button"
            onClick={() => {
              setDraft(template);
              setIsEditingTemplate((v) => !v);
            }}
            className="h-9 rounded-xl border border-hairline bg-surface px-3 text-xs font-semibold text-zinc-700 hover:bg-subtle dark:text-zinc-200"
          >
            {isEditingTemplate ? 'ดูตัวอย่าง' : 'แก้ข้อความหลัก'}
          </button>
        ) : undefined
      }
      footer={
        isEditingTemplate ? (
          <button
            type="button"
            disabled={isSaving || !draft.trim()}
            onClick={handleSaveTemplate}
            className="h-12 w-full rounded-xl bg-zinc-950 text-sm font-bold text-white disabled:opacity-45 dark:bg-zinc-100 dark:text-zinc-950"
          >
            {isSaving ? 'กำลังบันทึก…' : 'บันทึกข้อความ'}
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-hairline bg-surface text-sm font-semibold text-zinc-900 hover:bg-subtle dark:text-zinc-100"
            >
              <Copy className="h-4 w-4 stroke-[1.9]" />
              <span>คัดลอก</span>
            </button>
            <button
              type="button"
              onClick={handleShareMessenger}
              className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-zinc-950 text-sm font-bold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              <Send className="h-4 w-4 stroke-[1.9]" />
              <span>ส่ง Messenger</span>
            </button>
          </div>
        )
      }
    >
      {isEditingTemplate ? (
        <div className="space-y-3">
          <textarea
            rows={8}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="พิมพ์ข้อความทวงหนี้และบัญชีรับโอน…"
            className="w-full rounded-xl border border-hairline bg-elevated p-3.5 text-base leading-relaxed text-zinc-950 outline-none focus:border-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-300"
          />

          <div className="flex flex-wrap gap-1.5">
            {REMINDER_TOKENS.map(({ token, desc }) => (
              <button
                key={token}
                type="button"
                title={desc}
                onClick={() => setDraft((d) => `${d}${token}`)}
                className="h-9 rounded-lg border border-hairline bg-subtle/80 px-2.5 text-xs font-semibold text-zinc-700 hover:bg-subtle dark:text-zinc-200"
              >
                {token}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {penEst && penEst.suggestedAmount > 0 && (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1">
              <button
                type="button"
                onClick={() => setMode('late-with-penalty')}
                className={cn(
                  'h-10 rounded-lg text-xs font-semibold transition-colors',
                  mode === 'late-with-penalty'
                    ? 'bg-surface font-bold text-zinc-950 shadow-2xs dark:text-zinc-50'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                รวมค่าปรับ (<span className="num">+{formatBaht(penEst.suggestedAmount)}</span>)
              </button>
              <button
                type="button"
                onClick={() => setMode('standard')}
                className={cn(
                  'h-10 rounded-lg text-xs font-semibold transition-colors',
                  mode === 'standard'
                    ? 'bg-surface font-bold text-zinc-950 shadow-2xs dark:text-zinc-50'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                ข้อความปกติ
              </button>
            </div>
          )}

          {isReminderTemplatePlaceholder(template) && (
            <div className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              ยังไม่ได้ระบุเลขบัญชีรับโอน กด "แก้ข้อความหลัก" ด้านบนเพื่อตั้งค่า
            </div>
          )}

          <div className="rounded-xl border border-hairline bg-canvas p-4 text-sm leading-relaxed whitespace-pre-wrap break-words text-zinc-800 select-all dark:text-zinc-200">
            {renderedText}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}

export default ReminderSheet;
