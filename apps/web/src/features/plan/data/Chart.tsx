// Owned by plan. A small SVG chart for My data: one y-axis, days along x, phase bands behind, and a hover/keyboard layer
// (crosshair + tooltip). Marks: 2px lines, 8px dots, bars with 4px rounded tops and a 2px gap. Monochrome on purpose
// (the brand is black and white): identity comes from the mark (dot, line, bar, dashed target) and the legend.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

type Values = (number | null)[];
export interface Band { from: string; to: string | null; label: string }
export interface ChartProps {
  label: string;
  dates: string[];
  /** A line each; step: holds its value until the next one (a target); dashed: a reference. */
  lines?: { values: Values; step?: boolean; dashed?: boolean; faint?: boolean }[];
  dots?: Values;
  /** Bars, white when they reach the target that day. */
  bars?: { values: Values; target: number[] };
  bands?: Band[];
  /** Start the y-axis at 0 (counts); otherwise fit the data (weight). */
  fromZero?: boolean;
  fmtY: (n: number) => string;
  tip: (i: number) => ReactNode;
  height?: number;
}

const M = { l: 48, r: 10, t: 22, b: 24 };
// Quest Mode: amber marks on the dark board, warm muted labels.
const INK = '#ffc487', MUTED = '#d9b89c', LINE = '#865f4e66';

function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
function scaleY(all: number[], fromZero: boolean) {
  let lo = fromZero ? 0 : Math.min(...all), hi = Math.max(...all);
  if (!all.length) [lo, hi] = [0, 1];
  if (hi === lo) [lo, hi] = [lo - 1, hi + 1];
  const step = niceStep((hi - lo) / 4);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return { lo, hi, ticks };
}
const short = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function Chart({ label, dates, lines = [], dots, bars, bands = [], fromZero = false, fmtY, tip, height = 220 }: ChartProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);
  const [at, setAt] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(e!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => setAt(null), [dates.length]);

  const n = dates.length, H = height;
  const bw = Math.max(0, W - M.l - M.r) / Math.max(1, n); // 0 while the box is narrower than the margins (mid-layout)
  const x = (i: number) => M.l + (i + 0.5) * bw;
  const all = [...lines.flatMap((l) => l.values), ...(dots ?? []), ...(bars?.values ?? []), ...(bars?.target ?? [])].filter((v): v is number => v !== null);
  const { lo, hi, ticks } = scaleY(all, fromZero);
  const y = (v: number) => M.t + (1 - (v - lo) / (hi - lo)) * (H - M.t - M.b);

  const path = (vals: Values, step?: boolean) => {
    let d = '', open = false;
    vals.forEach((v, i) => {
      if (v === null) { open = false; return; }
      if (!open) d += `M${step ? x(i) - bw / 2 : x(i)},${y(v)}`;
      else if (step) d += `V${y(v)}`;
      else d += `L${x(i)},${y(v)}`;
      if (step) d += `H${x(i) + bw / 2}`;
      open = true;
    });
    return d;
  };
  const bar = (i: number, v: number) => {
    const w = Math.max(1, bw - 2), x0 = x(i) - w / 2, top = y(v), base = y(Math.max(lo, 0)), r = Math.min(4, w / 2, Math.max(0, base - top));
    return `M${x0},${base}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + w - r}Q${x0 + w},${top} ${x0 + w},${top + r}V${base}Z`;
  };
  const idx = (d: string) => dates.indexOf(d);
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - M.l) / 70))));

  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(n - 1, Math.max(0, Math.floor((e.clientX - r.left) / bw))));
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'End' ? n : e.key === 'Home' ? -n : 0;
    if (!step) return;
    e.preventDefault();
    setAt((a) => Math.min(n - 1, Math.max(0, (a ?? (step > 0 ? -1 : n)) + step)));
  };

  return (
    <div ref={wrap} className="relative mt-3 outline-offset-4" style={{ height: H }} tabIndex={0} onKeyDown={onKey} onBlur={() => setAt(null)}
      aria-label={`${label}. Use the left and right arrow keys to read each day.`}>
      <svg width={W} height={H} role="img" aria-label={label} className="absolute inset-0 overflow-visible">
        {bands.map((b, k) => {
          const i0 = Math.max(0, idx(b.from) < 0 ? (b.from < dates[0]! ? 0 : n) : idx(b.from));
          const i1 = b.to === null || b.to > dates[n - 1]! ? n : Math.max(0, idx(b.to));
          if (i1 <= i0 || !bw) return null;
          const x0 = M.l + i0 * bw, w = (i1 - i0) * bw;
          return (
            <g key={k}>
              <rect x={x0} y={M.t} width={w} height={H - M.t - M.b} fill={INK} opacity={k % 2 ? 0.03 : 0.06} />
              {w > 70 && <text x={x0 + 4} y={M.t - 8} fill={MUTED} fontSize={10} fontWeight={600} letterSpacing="0.08em">{b.label.toUpperCase()}</text>}
            </g>
          );
        })}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke={LINE} />
            <text x={M.l - 8} y={y(t) + 4} textAnchor="end" fill={MUTED} fontSize={11}>{fmtY(t)}</text>
          </g>
        ))}
        {dates.map((d, i) => (i % every === 0 ? <text key={d} x={x(i)} y={H - 6} textAnchor="middle" fill={MUTED} fontSize={11}>{short(d)}</text> : null))}
        {bars?.values.map((v, i) => (v === null || v <= 0 ? null : <path key={i} d={bar(i, v)} fill={v >= bars.target[i]! ? INK : MUTED} opacity={v >= bars.target[i]! ? 1 : 0.5} />))}
        {lines.map((l, k) => (
          <path key={k} d={path(l.values, l.step)} fill="none" stroke={l.faint ? MUTED : INK} strokeWidth={2} strokeDasharray={l.dashed ? '5 4' : undefined} strokeLinejoin="round" />
        ))}
        {dots?.map((v, i) => (v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={MUTED} stroke="#22141c" strokeWidth={2} />))}
        {at !== null && <line x1={x(at)} x2={x(at)} y1={M.t} y2={H - M.b} stroke={INK} strokeOpacity={0.5} />}
        <rect x={M.l} y={0} width={Math.max(0, W - M.l - M.r)} height={H} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setAt(null)} />
      </svg>
      <div role="status" className={`pointer-events-none absolute top-0 z-10 -translate-x-1/2 -translate-y-[calc(100%+6px)] whitespace-nowrap bg-[#ffc487] px-2.5 py-1.5 text-xs text-[#1a0f17] ${at === null ? 'opacity-0' : ''}`}
        style={{ left: at === null ? 0 : Math.min(W - 80, Math.max(80, x(at))) }}>
        {at !== null && tip(at)}
      </div>
    </div>
  );
}

/** A legend entry: the mark, then its name in the text colour. */
export function Key({ mark, children }: { mark: 'dot' | 'line' | 'dashed' | 'bar' | 'bar-faint' | 'band'; children: ReactNode }) {
  const m = {
    dot: <circle cx={8} cy={6} r={4} fill={MUTED} />,
    line: <line x1={0} x2={16} y1={6} y2={6} stroke={INK} strokeWidth={2} />,
    dashed: <line x1={0} x2={16} y1={6} y2={6} stroke={INK} strokeWidth={2} strokeDasharray="5 4" />,
    bar: <rect x={4} y={0} width={8} height={12} rx={2} fill={INK} />,
    'bar-faint': <rect x={4} y={0} width={8} height={12} rx={2} fill={MUTED} opacity={0.5} />,
    band: <rect x={0} y={0} width={16} height={12} fill={INK} opacity={0.08} />,
  }[mark];
  return <span className="inline-flex items-center gap-1.5"><svg width={16} height={12} aria-hidden>{m}</svg>{children}</span>;
}
