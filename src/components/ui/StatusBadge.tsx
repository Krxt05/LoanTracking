// ─────────────────────────────────────────────────────────────
// components/ui/StatusBadge.tsx — ป้ายสถานะแบบมินิมอลพร้อมจุดสีสื่อความหมายชัดเจนทั้ง Light/Dark
// ─────────────────────────────────────────────────────────────
import React, { memo } from 'react';
import type { CustomerSummary, LoanRecord } from '../../types/loan';
import { cn, diffCalendarDays, parseSheetDate, startOfDay } from '../../lib/format';

export type BadgeTone = 'emerald' | 'amber' | 'rose' | 'neutral';

const TONE_STYLES: Record<BadgeTone, { pill: string; dot: string }> = {
  emerald: {
    pill: 'bg-emerald-500/10 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/14 dark:text-emerald-300 dark:ring-emerald-400/25',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
  },
  amber: {
    pill: 'bg-amber-500/12 text-amber-800 ring-1 ring-inset ring-amber-600/25 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-400/25',
    dot: 'bg-amber-500 dark:bg-amber-400',
  },
  rose: {
    pill: 'bg-red-500/10 text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-500/16 dark:text-red-300 dark:ring-red-400/25',
    dot: 'bg-red-500 dark:bg-red-400',
  },
  neutral: {
    pill: 'bg-subtle text-zinc-700 ring-1 ring-inset ring-zinc-300/70 dark:text-zinc-300 dark:ring-zinc-700/80',
    dot: 'bg-zinc-400 dark:bg-zinc-500',
  },
};

export const Badge = memo(function Badge({
  tone = 'neutral',
  showDot = true,
  children,
  className,
}: {
  tone?: BadgeTone;
  showDot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const s = TONE_STYLES[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
        s.pill,
        className
      )}
    >
      {showDot && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', s.dot)} />}
      {children}
    </span>
  );
});

export function getLoanBadgeMeta(
  loan: LoanRecord,
  now: Date = new Date()
): { label: string; tone: BadgeTone } {
  if (loan.isScam) return { label: 'โดนบิด', tone: 'rose' };
  if (loan.isPaid) return { label: 'ชำระแล้ว', tone: 'emerald' };
  if (loan.isRenewed) return { label: 'ต่อดอก', tone: 'neutral' };
  if (loan.isWithdrawn) return { label: 'เบิกออก', tone: 'neutral' };
  if (loan.isOverdue) {
    return { label: `เลย ${loan.daysLate} วัน`, tone: 'rose' };
  }

  const due = parseSheetDate(loan.dueDate);
  if (due) {
    const diff = diffCalendarDays(due, startOfDay(now));
    if (diff === 0) return { label: 'ครบวันนี้', tone: 'amber' };
    if (diff === 1) return { label: 'พรุ่งนี้', tone: 'neutral' };
    if (diff > 1) return { label: `อีก ${diff} วัน`, tone: 'neutral' };
  }
  return { label: 'กำลังกู้', tone: 'neutral' };
}

export const LoanStatusBadge = memo(function LoanStatusBadge({ loan }: { loan: LoanRecord }) {
  const { label, tone } = getLoanBadgeMeta(loan);
  return <Badge tone={tone}>{label}</Badge>;
});

export const CustomerTierBadge = memo(function CustomerTierBadge({
  tier,
}: {
  tier: CustomerSummary['tier'];
}) {
  if (tier === 'blacklist') return <Badge tone="rose">เคยบิด</Badge>;
  if (tier === 'vip') return <Badge tone="emerald">ลูกค้าประจำ</Badge>;
  if (tier === 'regular') return <Badge tone="neutral" showDot={false}>คุ้นเคย</Badge>;
  return <Badge tone="neutral" showDot={false}>รายใหม่</Badge>;
});
