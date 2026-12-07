/** Small dependency-free SVG charts. They render real data only and show an empty state otherwise. */
import { Empty } from './ui';

interface Pt { label: string; value: number | null }

export function LineChart({ points, max, min = 0, format = (v) => String(Math.round(v)), color = 'var(--accent)', target, height = 180, ariaLabel }: {
  points: Pt[]; max?: number; min?: number; format?: (v: number) => string; color?: string; target?: number; height?: number; ariaLabel: string;
}) {
  const vals = points.map((p) => p.value).filter((v): v is number => v !== null);
  if (!vals.length) return <Empty title="No data yet">It appears once you log some.</Empty>;
  const W = 600, H = height, L = 40, R = 12, T = 12, B = 26;
  const hi = max ?? Math.max(...vals, target ?? -Infinity, 1);
  const lo = Math.min(min, ...vals);
  const x = (i: number) => L + (points.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks = [lo, lo + (hi - lo) / 2, hi];
  const path = points.map((p, i) => (p.value === null ? null : `${x(i)},${y(p.value)}`)).filter(Boolean);
  const step = Math.ceil(points.length / 8);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
      {ticks.map((t, i) => (
        <g key={i}><line className="grid-line" x1={L} x2={W - R} y1={y(t)} y2={y(t)} /><text x={L - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text></g>
      ))}
      {target !== undefined && <line className="target-line" x1={L} x2={W - R} y1={y(target)} y2={y(target)} />}
      <polyline fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" points={path.join(' ')} />
      {points.map((p, i) => p.value === null ? null : (
        <g key={i}>
          <circle cx={x(i)} cy={y(p.value)} r={3.5} fill="var(--surface)" stroke={color} strokeWidth={2}><title>{`${p.label}: ${format(p.value)}`}</title></circle>
        </g>
      ))}
      {points.map((p, i) => (i % step === 0 || i === points.length - 1) && <text key={`l${i}`} x={x(i)} y={H - 6} textAnchor="middle">{p.label}</text>)}
    </svg>
  );
}

export function BarChart({ bars, max, format = (v) => String(Math.round(v)), target, height = 180, ariaLabel, color = 'var(--accent)' }: {
  bars: { label: string; value: number; color?: string }[]; max?: number; format?: (v: number) => string; target?: number; height?: number; ariaLabel: string; color?: string;
}) {
  if (!bars.length || bars.every((b) => !b.value)) return <Empty title="No data yet">It appears once you log some.</Empty>;
  const W = 600, H = height, L = 40, R = 8, T = 12, B = 26;
  const hi = max ?? Math.max(...bars.map((b) => b.value), target ?? 0, 1);
  const bw = (W - L - R) / bars.length;
  const y = (v: number) => T + (1 - v / hi) * (H - T - B);
  const step = Math.ceil(bars.length / 10);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={ariaLabel}>
      {[0, hi / 2, hi].map((t, i) => (
        <g key={i}><line className="grid-line" x1={L} x2={W - R} y1={y(t)} y2={y(t)} /><text x={L - 6} y={y(t) + 4} textAnchor="end">{format(t)}</text></g>
      ))}
      {bars.map((b, i) => {
        const h = Math.max(0, H - B - y(Math.min(b.value, hi)));
        return (
          <g key={i}>
            <rect x={L + i * bw + bw * 0.18} y={H - B - h} width={bw * 0.64} height={h} rx={3} fill={b.color ?? color}><title>{`${b.label}: ${format(b.value)}`}</title></rect>
            {(i % step === 0 || i === bars.length - 1) && <text x={L + i * bw + bw / 2} y={H - 6} textAnchor="middle">{b.label}</text>}
          </g>
        );
      })}
      {target !== undefined && <line className="target-line" x1={L} x2={W - R} y1={y(target)} y2={y(target)} />}
    </svg>
  );
}

export function HBars({ rows, format = (v) => String(v), max }: { rows: { label: string; value: number; sub?: string; tone?: 'green' | 'amber' }[]; format?: (v: number) => string; max?: number }) {
  if (!rows.length) return <Empty title="No data yet" />;
  const hi = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="stack tight">
      {rows.map((r) => (
        <div className="hbar-row" key={r.label}>
          <span className="truncate" title={r.label}>{r.label}</span>
          <div className={`bar ${r.tone ?? ''}`}><span style={{ width: `${Math.min(100, (r.value / hi) * 100)}%` }} /></div>
          <span className="num small r" style={{ textAlign: 'right' }}>{format(r.value)}</span>
        </div>
      ))}
    </div>
  );
}
