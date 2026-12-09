// ─────────────────────────────────────────────────────────────
// components/modals/ReminderSheet.tsx — ข้อความทวงหนี้ Messenger และแก้ไข Template (Monochrome)
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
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

  const penEst = useMemo(() => (loan ? estimateLoanPenalty(loan, new Date()) : null), [loan]);

  useEffect(() => {
    setIsEditingTemplate(editTemplateOnly);
    setDraft(template);
    if (loan) {
      const est = estimateLoanPenalty(loan, new Date());
      setMode(est.suggestedAmount > 0 ? 'late-with-penalty' : 'standard');
    }
  }, [loan, editTemplateOnly, template]);

  const open = Boolean(loan) || editTemplateOnly;
  if (!open) return null;

  const renderedText = loan
    ? renderReminderMessage(template, loan, {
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
    setIsSaving(true);
    const ok = await onSaveTemplate(draft);
    setIsSaving(false);
    if (ok) {
      if (editTemplateOnly) onClose();
      else setIsEditingTemplate(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      subtitle={
        isEditingTemplate
          ? 'บันทึกไว้บน Vercel KV ไม่เก็บเลขบัญชีลงซอร์สโค้ด'
          : loan
            ? `${loan.name} · ${loan.id}`
            : undefined
      }
      title={isEditingTemplate ? 'แก้ไขข้อความทวงหนี้' : 'ข้อความทวงหนี้'}
      headerRight={
        !editTemplateOnly && loan ? (
          <button
            type="button"
            onClick={() => {
              setDraft(template);
              setIsEditingTemplate((v) => !v);
            }}
            className="h-8 rounded-lg border border-zinc-200 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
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
            className="h-10 w-full rounded-lg bg-zinc-950 text-sm font-semibold text-white disabled:opacity-45 dark:bg-zinc-100 dark:text-zinc-950"
          >
            {isSaving ? 'กำลังบันทึก…' : 'บันทึกข้อความ'}
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white text-sm font-medium text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#1f1f1f] dark:text-zinc-100"
            >
              <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>คัดลอก</span>
            </button>
            <button
              type="button"
              onClick={handleShareMessenger}
              className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
            >
              <Send className="h-3.5 w-3.5 stroke-[1.75]" />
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
            className="w-full rounded-lg border border-zinc-200 bg-white p-3 text-sm leading-relaxed text-zinc-950 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-[#1f1f1f] dark:text-zinc-100 dark:focus:border-zinc-300"
          />

          <div className="flex flex-wrap gap-1.5">
            {REMINDER_TOKENS.map(({ token, desc }) => (
              <button
                key={token}
                type="button"
                title={desc}
                onClick={() => setDraft((d) => `${d}${token}`)}
                className="h-7 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#1f1f1f] dark:text-zinc-300"
              >
                {token}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {penEst && penEst.suggestedAmount > 0 && (
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setMode('late-with-penalty')}
                className={cn(
                  'h-8 rounded-md text-xs font-medium',
                  mode === 'late-with-penalty'
                    ? 'bg-white font-semibold text-zinc-950 shadow-2xs dark:bg-zinc-950 dark:text-zinc-50'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                รวมค่าปรับ (+{formatBaht(penEst.suggestedAmount)})
              </button>
              <button
                type="button"
                onClick={() => setMode('standard')}
                className={cn(
                  'h-8 rounded-md text-xs font-medium',
                  mode === 'standard'
                    ? 'bg-white font-semibold text-zinc-950 shadow-2xs dark:bg-zinc-950 dark:text-zinc-50'
                    : 'text-zinc-500 dark:text-zinc-400'
                )}
              >
                ข้อความปกติ
              </button>
            </div>
          )}

          {isReminderTemplatePlaceholder(template) && (
            <div className="text-xs text-amber-700 dark:text-amber-400">
              ยังไม่ได้ระบุเลขบัญชีรับโอน กด "แก้ข้อความหลัก" ด้านบนเพื่อตั้งค่า
            </div>
          )}

          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-zinc-800 select-all dark:border-zinc-800 dark:bg-[#1f1f1f] dark:text-zinc-200">
            {renderedText}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
