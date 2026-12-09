// ─────────────────────────────────────────────────────────────
// components/charts/PortfolioChart.tsx — กราฟ SVG การเติบโตของพอร์ต (0 KB external lib)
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
      <div className="flex h-40 items-center justify-center text-xs text-slate-400">
        ข้อมูลยังไม่เพียงพอสำหรับแสดงกราฟ
      </div>
    );
  }

  const W = 560;
  const H = 185;
  const padL = 10;
  const padR = 46;
  const padT = 14;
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
      const cmd = histPath === '' ? 'M' : 'L';
      histPath += `${cmd}${toX(i).toFixed(1)},${toY(p.portfolio).toFixed(1)} `;
    }
    if (p.forecast !== undefined) {
      const cmd = fcPath === '' ? 'M' : 'L';
      fcPath += `${cmd}${toX(i).toFixed(1)},${toY(p.forecast).toFixed(1)} `;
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
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
            มูลค่าพอร์ตสุทธิ & แนวโน้มดอกรอเก็บ
          </div>
          {selected ? (
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="num text-base font-extrabold text-slate-900 dark:text-white">
                {formatBaht(selectedVal)}
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                ({selected.isForecast ? `คาดการณ์ ${selected.label}` : `วันที่ ${selected.label}`})
              </span>
              {selected.earned > 0 && (
                <span className="num font-bold text-emerald-600 dark:text-emerald-400">
                  +{formatBaht(selected.earned)}
                </span>
              )}
              {selected.scam > 0 && (
                <span className="num font-bold text-rose-600 dark:text-rose-400">
                  บิด −{formatBaht(selected.scam)}
                </span>
              )}
              {selected.withdrawn > 0 && (
                <span className="num font-bold text-amber-600 dark:text-amber-400">
                  เบิก −{formatBaht(selected.withdrawn)}
                </span>
              )}
            </div>
          ) : (
            <div className="mt-0.5 text-[11px] text-slate-400">
              แตะบนกราฟเพื่อดูยอดรายวัน (เส้นประ = คาดการณ์จากสัญญาที่ยังไม่ครบ)
            </div>
          )}
        </div>

        <div className="flex shrink-0 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(['1M', '3M', 'ALL'] as Timeframe[]).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => {
                setTimeframe(tf);
                setActiveIdx(null);
              }}
              className={cn(
                'rounded-lg px-2.5 py-1 text-[11px] font-bold',
                timeframe === tf
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 dark:text-slate-400'
              )}
            >
              {tf === '1M' ? '1 เดือน' : tf === '3M' ? '3 เดือน' : 'ทั้งหมด'}
            </button>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-44 w-full select-none overflow-visible"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * W;
          const idx = Math.round(((relX - padL) / cW) * (pts.length - 1));
          const clamped = Math.max(0, Math.min(pts.length - 1, idx));
          setActiveIdx((prev) => (prev === clamped ? null : clamped));
        }}
      >
        <defs>
          <linearGradient id="pf-area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Grid lines & Y-Axis */}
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
                className="text-slate-200 dark:text-slate-800"
                strokeDasharray="3 4"
              />
              <text
                x={W - padR + 6}
                y={y + 3.5}
                fontSize="10"
                className="num fill-slate-400 dark:fill-slate-500"
              >
                {fmtAxis(v)}
              </text>
            </g>
          );
        })}

        {/* เส้นทุนตั้งต้น */}
        <line
          x1={padL}
          y1={toY(initialCapital)}
          x2={W - padR}
          y2={toY(initialCapital)}
          stroke="#94a3b8"
          strokeOpacity="0.45"
          strokeDasharray="2 3"
        />

        {fillPath && <path d={fillPath} fill="url(#pf-area-grad)" />}

        {histPath && (
          <path
            d={histPath}
            fill="none"
            stroke="#10b981"
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {fcPath && (
          <path
            d={fcPath}
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeOpacity="0.55"
            strokeLinejoin="round"
          />
        )}

        {/* X labels */}
        {pts.map((p, i) => {
          const step = Math.max(1, Math.ceil(pts.length / 6));
          if (i % step !== 0 && i !== pts.length - 1) return null;
          return (
            <text
              key={p.ms}
              x={toX(i)}
              y={H - 4}
              textAnchor="middle"
              fontSize="10"
              className="num fill-slate-400 dark:fill-slate-500"
            >
              {p.label}
            </text>
          );
        })}

        {/* Active crosshair */}
        {activeIdx !== null && pts[activeIdx] && (
          <g>
            <line
              x1={toX(activeIdx)}
              y1={padT}
              x2={toX(activeIdx)}
              y2={padT + cH}
              stroke="#10b981"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <circle
              cx={toX(activeIdx)}
              cy={toY(selectedVal)}
              r="5.5"
              fill="#10b981"
              stroke="#ffffff"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
