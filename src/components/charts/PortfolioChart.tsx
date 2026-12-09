// ─────────────────────────────────────────────────────────────
// components/charts/PortfolioChart.tsx — กราฟพอร์ตสุทธิสไตล์ Editorial Fintech
// ปรับจูน Touch Scrubbing 60/120fps บน iPhone: แคช BoundingRect ไม่เกิด Layout Thrash ขณะลากนิ้ว
// ─────────────────────────────────────────────────────────────
import React, { memo, useMemo, useRef, useState } from 'react';
import type { PortfolioPoint } from '../../lib/analytics';
import { cn, formatBaht } from '../../lib/format';

type Timeframe = '1M' | '3M' | 'ALL';

interface PortfolioChartProps {
  series: PortfolioPoint[];
  initialCapital: number;
}

const W = 540;
const H = 180;
const padL = 6;
const padR = 46;
const padT = 12;
const padB = 24;
const cW = W - padL - padR;
const cH = H - padT - padB;

export const PortfolioChart = memo(function PortfolioChart({
  series,
  initialCapital,
}: PortfolioChartProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('3M');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const cachedRectRef = useRef<{ left: number; width: number } | null>(null);

  const pts = useMemo(() => {
    if (timeframe === 'ALL') return series;
    const days = timeframe === '1M' ? 30 : 90;
    const cutoff = Date.now() - days * 86_400_000;
    const filtered = series.filter((p) => p.ms >= cutoff || p.isForecast);
    return filtered.length >= 2 ? filtered : series;
  }, [series, timeframe]);

  // คำนวณเส้น SVG Path เฉพาะตอนข้อมูลหรือช่วงเวลาเปลี่ยน ไม่คำนวณซ้ำทุกเฟรมขณะลากนิ้ว
  const geometry = useMemo(() => {
    if (pts.length < 2) return null;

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

    return { minV, range, histPath, fcPath, fillPath, yTicks };
  }, [pts, initialCapital]);

  if (!geometry) {
    return (
      <div className="flex h-44 items-center justify-center text-xs text-zinc-400">
        ข้อมูลยังไม่เพียงพอสำหรับแสดงกราฟ
      </div>
    );
  }

  const { minV, range, histPath, fcPath, fillPath, yTicks } = geometry;
  const toX = (i: number) => padL + (i / Math.max(1, pts.length - 1)) * cW;
  const toY = (v: number) => padT + cH - ((v - minV) / range) * cH;
  const fmtAxis = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)));

  const selected = activeIdx !== null && pts[activeIdx] ? pts[activeIdx] : null;
  const selectedVal = selected ? (selected.portfolio ?? selected.forecast ?? 0) : 0;

  const captureRect = (svg: SVGSVGElement) => {
    const r = svg.getBoundingClientRect();
    cachedRectRef.current = { left: r.left, width: Math.max(1, r.width) };
    return cachedRectRef.current;
  };

  const resolveIndexFromClientX = (svg: SVGSVGElement, clientX: number, useCache: boolean) => {
    const rect = useCache && cachedRectRef.current ? cachedRectRef.current : captureRect(svg);
    const relX = ((clientX - rect.left) / rect.width) * W;
    const idx = Math.round(((relX - padL) / cW) * (pts.length - 1));
    return Math.max(0, Math.min(pts.length - 1, idx));
  };

  const handleTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 0) return;
    captureRect(e.currentTarget);
    const clamped = resolveIndexFromClientX(e.currentTarget, e.touches[0].clientX, true);
    setActiveIdx((prev) => (prev === clamped ? prev : clamped));
  };

  const handleTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 0) return;
    const clamped = resolveIndexFromClientX(e.currentTarget, e.touches[0].clientX, true);
    setActiveIdx((prev) => (prev === clamped ? prev : clamped));
  };

  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
            มูลค่าพอร์ตสุทธิ
          </h3>
          {selected ? (
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="num text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {formatBaht(selectedVal)}
              </span>
              <span className="text-zinc-500 dark:text-zinc-400">
                {selected.isForecast ? `คาดการณ์ ${selected.label}` : selected.label}
              </span>
              {selected.earned > 0 && (
                <span className="num font-semibold text-emerald-700 dark:text-emerald-400">
                  +{formatBaht(selected.earned)}
                </span>
              )}
              {selected.scam > 0 && (
                <span className="num font-semibold text-red-600 dark:text-red-400">
                  −{formatBaht(selected.scam)}
                </span>
              )}
            </div>
          ) : (
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              แตะหรือลากบนกราฟเพื่อดูยอดรายวัน · เส้นประคือคาดการณ์
            </p>
          )}
        </div>

        <div className="flex shrink-0 gap-0.5 rounded-xl bg-subtle p-1">
          {(['1M', '3M', 'ALL'] as Timeframe[]).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                setTimeframe(tf);
                setActiveIdx(null);
              }}
              className={cn(
                'h-7 rounded-lg px-2.5 text-xs font-semibold transition-colors',
                timeframe === tf
                  ? 'bg-surface text-zinc-950 shadow-2xs dark:text-white'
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
        className="h-44 w-full touch-pan-y select-none overflow-visible text-zinc-950 dark:text-zinc-100"
        onClick={(e) => {
          const clamped = resolveIndexFromClientX(e.currentTarget, e.clientX, false);
          setActiveIdx((prev) => (prev === clamped ? null : clamped));
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
      >
        <defs>
          <linearGradient id="pf-mono-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.11" />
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
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {fcPath && (
          <path
            d={fcPath}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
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
              strokeOpacity="0.28"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle
              cx={toX(activeIdx)}
              cy={toY(selectedVal)}
              r="4.5"
              fill="currentColor"
            />
          </g>
        )}
      </svg>
    </div>
  );
});
