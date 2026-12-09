// ─────────────────────────────────────────────────────────────
// components/ui/StatusBadge.tsx — ป้ายสถานะแบบมินิมอลพร้อมจุดสีสื่อความหมาย (Dot Indicator)
// ─────────────────────────────────────────────────────────────
import type { CustomerSummary, LoanRecord } from '../../types/loan';
import { cn, diffCalendarDays, parseSheetDate, startOfDay } from '../../lib/format';

export type BadgeTone = 'emerald' | 'amber' | 'rose' | 'neutral';

const TONE_STYLES: Record<BadgeTone, { pill: string; dot: string }> = {
  emerald: {
    pill: 'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/12 dark:text-emerald-400',
    dot: 'bg-emerald-500',
  },
  amber: {
    pill: 'bg-amber-500/10 text-amber-800 dark:bg-amber-500/12 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  rose: {
    pill: 'bg-red-500/10 text-red-700 dark:bg-red-500/14 dark:text-red-400',
    dot: 'bg-red-500',
  },
  neutral: {
    pill: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800/90 dark:text-zinc-300',
    dot: 'bg-zinc-400 dark:bg-zinc-500',
  },
};

export function Badge({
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
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        s.pill,
        className
      )}
    >
      {showDot && <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', s.dot)} />}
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

export function LoanStatusBadge({ loan }: { loan: LoanRecord }) {
  const { label, tone } = getLoanBadgeMeta(loan);
  return <Badge tone={tone}>{label}</Badge>;
}

export function CustomerTierBadge({ tier }: { tier: CustomerSummary['tier'] }) {
  if (tier === 'blacklist') return <Badge tone="rose">เคยบิด</Badge>;
  if (tier === 'vip') return <Badge tone="emerald">ลูกค้าประจำ</Badge>;
  if (tier === 'regular') return <Badge tone="neutral" showDot={false}>คุ้นเคย</Badge>;
  return <Badge tone="neutral" showDot={false}>รายใหม่</Badge>;
}
