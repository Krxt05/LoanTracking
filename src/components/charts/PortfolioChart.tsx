// ─────────────────────────────────────────────────────────────
// components/charts/PortfolioChart.tsx — กราฟพอร์ตสุทธิสไตล์ Editorial Fintech (Monochrome Stroke)
// ─────────────────────────────────────────────────────────────
import { useMemo, useState } from 'react';
import type { PortfolioPoint } from '../../lib/analytics';
import { cn, formatBaht } from '../../lib/format';

type Timeframe = '1M' | '3M' | 'ALL';

interface PortfolioChartProps {
  series: PortfolioPoint[];
  initialCapital: number;
}

export function PortfolioChart({ series, initialCapital }: PortfolioChartProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('3M');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const pts = useMemo(() => {
    if (timeframe === 'ALL') return series;
    const days = timeframe === '1M' ? 30 : 90;
    const cutoff = Date.now() - days * 86_400_000;
    const filtered = series.filter((p) => p.ms >= cutoff || p.isForecast);
    return filtered.length >= 2 ? filtered : series;
  }, [series, timeframe]);

  if (pts.length < 2) {
    return (
      <div className="flex h-44 items-center justify-center text-xs text-zinc-400">
        ข้อมูลยังไม่เพียงพอสำหรับแสดงกราฟ
      </div>
    );
  }

  const W = 540;
  const H = 180;
  const padL = 6;
  const padR = 44;
  const padT = 12;
  const padB = 24;
  const cW = W - padL - padR;
  const cH = H - padT - padB;

  const allValues = pts
    .flatMap((p) => [p.portfolio, p.forecast])
    .filter((v): v is number => v !== undefined);
  const minV = Math.min(...allValues, initialCapital) * 0.97;
  const maxV = Math.max(...allValues, initialCapital) * 1.03;
  const range = Math.max(1, maxV - minV);

  const toX = (i: number) => padL + (i / Math.max(1, pts.length - 1)) * cW;
  const toY = (v: number) => padT + cH - ((v - minV) / range) * cH;

  let histPath = '';
  let fcPath = '';
  let firstHistIdx = -1;
  let lastHistIdx = -1;

  pts.forEach((p, i) => {
    if (p.portfolio !== undefined) {
      if (firstHistIdx === -1) firstHistIdx = i;
      lastHistIdx = i;
      histPath += `${histPath === '' ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p.portfolio).toFixed(1)} `;
    }
    if (p.forecast !== undefined) {
      fcPath += `${fcPath === '' ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p.forecast).toFixed(1)} `;
    }
  });

  const fillPath =
    firstHistIdx !== -1 && lastHistIdx > firstHistIdx
      ? `${histPath}L${toX(lastHistIdx).toFixed(1)},${(padT + cH).toFixed(1)} L${toX(firstHistIdx).toFixed(1)},${(padT + cH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.5, 1].map((f) => minV + f * range);
  const fmtAxis = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)));

  const selected = activeIdx !== null && pts[activeIdx] ? pts[activeIdx] : null;
  const selectedVal = selected ? (selected.portfolio ?? selected.forecast ?? 0) : 0;

  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            มูลค่าพอร์ตสุทธิ
          </h3>
          {selected ? (
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="num font-semibold text-zinc-950 dark:text-zinc-50">
                {formatBaht(selectedVal)}
              </span>
              <span className="text-zinc-500">
                {selected.isForecast ? `คาดการณ์ ${selected.label}` : selected.label}
              </span>
              {selected.earned > 0 && (
                <span className="num text-emerald-700 dark:text-emerald-400">
                  +{formatBaht(selected.earned)}
                </span>
              )}
              {selected.scam > 0 && (
                <span className="num text-red-600 dark:text-red-400">
                  −{formatBaht(selected.scam)}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              แตะบนกราฟเพื่อดูยอดรายวัน · เส้นประคือคาดการณ์
            </p>
          )}
        </div>

        <div className="flex shrink-0 gap-0.5 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
          {(['1M', '3M', 'ALL'] as Timeframe[]).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                setTimeframe(tf);
                setActiveIdx(null);
              }}
              className={cn(
                'rounded-md px-2 py-1 text-xs font-medium',
                timeframe === tf
                  ? 'bg-white text-zinc-950 shadow-2xs dark:bg-zinc-700 dark:text-white'
                  : 'text-zinc-500 dark:text-zinc-400'
              )}
            >
              {tf === '1M' ? '1ด' : tf === '3M' ? '3ด' : 'ทั้งหมด'}
            </button>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-44 w-full select-none overflow-visible text-zinc-950 dark:text-zinc-100"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * W;
          const idx = Math.round(((relX - padL) / cW) * (pts.length - 1));
          const clamped = Math.max(0, Math.min(pts.length - 1, idx));
          setActiveIdx((prev) => (prev === clamped ? null : clamped));
        }}
      >
        <defs>
          <linearGradient id="pf-mono-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.10" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {yTicks.map((v, i) => {
          const y = toY(v);
          return (
            <g key={i}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.08"
              />
              <text
                x={W - padR + 8}
                y={y + 3.5}
                fontSize="11"
                className="num fill-zinc-400 dark:fill-zinc-500"
              >
                {fmtAxis(v)}
              </text>
            </g>
          );
        })}

        {fillPath && <path d={fillPath} fill="url(#pf-mono-grad)" />}

        {histPath && (
          <path
            d={histPath}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {fcPath && (
          <path
            d={fcPath}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeOpacity="0.4"
            strokeLinejoin="round"
          />
        )}

        {pts.map((p, i) => {
          const step = Math.max(1, Math.ceil(pts.length / 6));
          if (i % step !== 0 && i !== pts.length - 1) return null;
          return (
            <text
              key={p.ms}
              x={toX(i)}
              y={H - 4}
              textAnchor="middle"
              fontSize="11"
              className="num fill-zinc-400 dark:fill-zinc-500"
            >
              {p.label}
            </text>
          );
        })}

        {activeIdx !== null && pts[activeIdx] && (
          <g>
            <line
              x1={toX(activeIdx)}
              y1={padT}
              x2={toX(activeIdx)}
              y2={padT + cH}
              stroke="currentColor"
              strokeOpacity="0.25"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle
              cx={toX(activeIdx)}
              cy={toY(selectedVal)}
              r="4"
              fill="currentColor"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
