// ─────────────────────────────────────────────────────────────
// components/modals/ReminderSheet.tsx — ข้อความทวงหนี้ Messenger + แก้ไข Template บน KV
// ─────────────────────────────────────────────────────────────
import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Copy, Edit3, Save, Send } from 'lucide-react';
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
      onCopySuccess('คัดลอกข้อความแล้ว วางในแชท Messenger ได้เลย');
    } catch {
      onCopyError();
    }
  };

  const handleShareMessenger = async () => {
    try {
      await navigator.clipboard.writeText(renderedText);
    } catch {
      // ignore clipboard fallback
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
    onCopySuccess('คัดลอกแล้ว เปิด Messenger แล้วกดวางได้เลย');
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
          ? 'บันทึกบน Vercel KV ปลอดภัย ไม่เก็บเลขบัญชีในโค้ด'
          : loan
            ? `${loan.name} · ${loan.id} · ปิดยอด ${formatBaht(loan.totalExpected)}`
            : undefined
      }
      title={isEditingTemplate ? 'ตั้งค่าข้อความทวงหนี้' : 'ส่งข้อความทวงหนี้'}
      headerRight={
        !editTemplateOnly && loan ? (
          <button
            type="button"
            onClick={() => {
              setDraft(template);
              setIsEditingTemplate((v) => !v);
            }}
            className="flex h-9 items-center gap-1 rounded-full bg-slate-100 px-3 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>{isEditingTemplate ? 'ดูตัวอย่าง' : 'แก้ข้อความหลัก'}</span>
          </button>
        ) : undefined
      }
      footer={
        isEditingTemplate ? (
          <button
            type="button"
            disabled={isSaving || !draft.trim()}
            onClick={handleSaveTemplate}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-sm font-extrabold text-white disabled:opacity-50 dark:bg-white dark:text-slate-950"
          >
            <Save className="h-4 w-4" />
            <span>{isSaving ? 'กำลังบันทึก…' : 'บันทึกข้อความทวงหนี้'}</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-slate-900 text-sm font-extrabold text-white dark:bg-slate-100 dark:text-slate-950"
            >
              <Copy className="h-4 w-4" />
              <span>คัดลอกข้อความ</span>
            </button>
            <button
              type="button"
              onClick={handleShareMessenger}
              className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#0866FF] text-sm font-extrabold text-white shadow-md shadow-blue-600/25"
            >
              <Send className="h-4 w-4" />
              <span>ส่งทาง Messenger</span>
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
            placeholder="พิมพ์ข้อความทวงหนี้และช่องทางโอนเงินของคุณ…"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />

          <div>
            <div className="mb-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
              แตะเพื่อแทรกตัวแปรอัตโนมัติ:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {REMINDER_TOKENS.map(({ token, desc }) => (
                <button
                  key={token}
                  type="button"
                  title={desc}
                  onClick={() => setDraft((d) => `${d}${token}`)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {token}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            ข้อความและเลขบัญชีจะถูกเก็บไว้ในฐานข้อมูลส่วนตัวบนเซิร์ฟเวอร์ (Vercel KV) เท่านั้น
            ไม่ถูกบันทึกลงในโค้ดสาธารณะบน GitHub
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* สลับรูปแบบข้อความเมื่อมีค่าปรับ */}
          {penEst && penEst.suggestedAmount > 0 && (
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode('late-with-penalty')}
                className={cn(
                  'rounded-xl py-2 text-xs font-extrabold transition-colors',
                  mode === 'late-with-penalty'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                )}
              >
                แจ้งค้าง + ค่าปรับ ({formatBaht(penEst.suggestedAmount)})
              </button>
              <button
                type="button"
                onClick={() => setMode('standard')}
                className={cn(
                  'rounded-xl py-2 text-xs font-extrabold transition-colors',
                  mode === 'standard'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                )}
              >
                ข้อความเตือนปกติ
              </button>
            </div>
          )}

          {isReminderTemplatePlaceholder(template) && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>ยังไม่ได้ตั้งค่าเลขบัญชี กดปุ่ม "แก้ข้อความหลัก" ด้านบนเพื่อใส่บัญชีรับโอน</span>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed whitespace-pre-wrap break-words text-slate-800 select-all dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100">
            {renderedText}
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
