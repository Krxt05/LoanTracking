// ─────────────────────────────────────────────────────────────
// components/ui/StatusBadge.tsx — ป้ายสถานะสัญญาและระดับลูกค้า
// ─────────────────────────────────────────────────────────────
import type { CustomerSummary, LoanRecord } from '../../types/loan';
import { cn, diffCalendarDays, parseSheetDate, startOfDay } from '../../lib/format';

export type BadgeTone = 'emerald' | 'amber' | 'rose' | 'violet' | 'slate';

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald:
    'bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25',
  amber:
    'bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25',
  rose:
    'bg-rose-500/12 text-rose-700 ring-1 ring-rose-500/25 dark:bg-rose-500/18 dark:text-rose-300 dark:ring-rose-400/30',
  violet:
    'bg-indigo-500/12 text-indigo-700 ring-1 ring-indigo-500/25 dark:bg-indigo-500/18 dark:text-indigo-300 dark:ring-indigo-400/30',
  slate:
    'bg-slate-500/10 text-slate-700 ring-1 ring-slate-500/20 dark:bg-slate-700/50 dark:text-slate-300 dark:ring-slate-600',
};

export function Badge({
  tone = 'slate',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap',
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function getLoanBadgeMeta(
  loan: LoanRecord,
  now: Date = new Date()
): { label: string; tone: BadgeTone } {
  if (loan.isScam) return { label: 'โดนบิด', tone: 'rose' };
  if (loan.isPaid) return { label: 'ชำระแล้ว', tone: 'emerald' };
  if (loan.isRenewed) return { label: 'ต่อดอก', tone: 'violet' };
  if (loan.isWithdrawn) return { label: 'เบิกเงิน', tone: 'amber' };
  if (loan.isOverdue) {
    return { label: `เลยกำหนด ${loan.daysLate} วัน`, tone: 'rose' };
  }

  const due = parseSheetDate(loan.dueDate);
  if (due) {
    const diff = diffCalendarDays(due, startOfDay(now));
    if (diff === 0) return { label: 'ครบวันนี้', tone: 'amber' };
    if (diff === 1) return { label: 'ครบพรุ่งนี้', tone: 'violet' };
    if (diff > 1) return { label: `อีก ${diff} วัน`, tone: 'slate' };
  }
  return { label: 'ยังไม่ชำระ', tone: 'slate' };
}

export function LoanStatusBadge({ loan }: { loan: LoanRecord }) {
  const { label, tone } = getLoanBadgeMeta(loan);
  return <Badge tone={tone}>{label}</Badge>;
}

export function CustomerTierBadge({ tier }: { tier: CustomerSummary['tier'] }) {
  if (tier === 'blacklist') return <Badge tone="rose">เคยบิด!</Badge>;
  if (tier === 'vip') return <Badge tone="emerald">ลูกค้าประจำ VIP</Badge>;
  if (tier === 'regular') return <Badge tone="violet">ลูกค้าคุ้นเคย</Badge>;
  return <Badge tone="slate">ลูกค้าใหม่</Badge>;
}
