import { useEffect, useRef, useState, type ReactNode } from 'react'
import { num } from './kit.tsx'
/** Draws at the real width of its box, so text never stretches. Time runs left to right. */
export function useWidth() { const r = useRef<HTMLDivElement>(null), [w, setW] = useState(0); useEffect(() => { const o = new ResizeObserver(e => setW(e[0].contentRect.width)); o.observe(r.current!); return () => o.disconnect() }, []); return [r, w] as const }
export type Pt = { x: string; y?: number }
export function Line({ data, c = 'var(--emerald)', h = 200, min, max, unit = '', target, fmt = num, label }: { data: Pt[]; c?: string; h?: number; min?: number; max?: number; unit?: string; target?: (number | undefined)[]; fmt?: (n: number) => string; label: string }) {
  const [r, w] = useWidth(), [hov, setHov] = useState<number | null>(null)
  const ys = [...data.map(d => d.y), ...(target ?? [])].filter((y): y is number => y !== undefined)
  let lo = min ?? Math.min(...ys), hi = max ?? Math.max(...ys); if (hi === lo) { hi += 1; lo -= 1 } const pad = min === undefined ? (hi - lo) * 0.12 : 0; lo -= pad; if (max === undefined) hi += pad || (hi - lo) * 0.1
  const X = (i: number) => 38 + (i / Math.max(1, data.length - 1)) * (w - 52), Y = (y: number) => 12 + (1 - (y - lo) / (hi - lo)) * (h - 42)
  const pts = data.map((d, i) => ({ ...d, i })).filter(d => d.y !== undefined) as { x: string; y: number; i: number }[]
  const path = pts.map((p, k) => { if (!k) return `M${X(p.i)} ${Y(p.y)}`; const q = pts[k - 1], m = (X(q.i) + X(p.i)) / 2; return `C${m} ${Y(q.y)} ${m} ${Y(p.y)} ${X(p.i)} ${Y(p.y)}` }).join('')
  const id = 'g' + label.length + data.length + h, last = pts.at(-1), cur = hov === null ? last : pts.reduce((a, p) => Math.abs(p.i - hov) < Math.abs(a.i - hov) ? p : a, pts[0])
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(w / 85))))
  return <div ref={r} className="chart" style={{ height: h }} onPointerMove={e => { const b = e.currentTarget.getBoundingClientRect(); setHov(Math.round((e.clientX - b.left - 38) / (w - 52) * (data.length - 1))) }} onPointerLeave={() => setHov(null)}>
    {w > 0 && pts.length > 0 && <svg width={w} height={h} role="img" aria-label={`${label}: من ${fmt(pts[0].y)} إلى ${fmt(last!.y)} ${unit}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity=".32" /><stop offset="1" stopColor={c} stopOpacity="0" /></linearGradient></defs>
      {[0, 0.5, 1].map(k => { const y = lo + (hi - lo) * k; return <g key={k}><line x1="38" x2={w - 14} y1={Y(y)} y2={Y(y)} className="grid" /><text x="32" y={Y(y) + 4} textAnchor="end">{fmt(Math.round(y * 10) / 10)}</text></g> })}
      {target && <path d={target.map((y, i) => y === undefined ? '' : `${i ? 'L' : 'M'}${X(i)} ${Y(y)}`).join('')} className="tgt" />}
      {pts.length > 1 && <path d={`${path}L${X(last!.i)} ${h - 30}L${X(pts[0].i)} ${h - 30}Z`} fill={`url(#${id})`} />}
      <path d={path} fill="none" stroke={c} strokeWidth="2.600" strokeLinecap="round" />
      {data.map((d, i) => i % every === 0 && <text key={i} x={X(i)} y={h - 8} textAnchor={i ? 'middle' : 'start'}>{d.x}</text>)}
      {cur && <g><line x1={X(cur.i)} x2={X(cur.i)} y1="12" y2={h - 30} className="cur" style={{ opacity: hov === null ? 0 : 1 }} /><circle cx={X(cur.i)} cy={Y(cur.y)} r="5.500" fill={c} stroke="var(--card)" strokeWidth="3" /></g>}
    </svg>}
    {cur && w > 0 && <output className="tip" style={{ left: Math.max(4, Math.min(w - 96, X(cur.i) - 48)), top: Math.max(0, Y(cur.y) - 46) }}><b dir="ltr">{fmt(cur.y)}</b> {unit}{hov !== null && <span>{cur.x}</span>}</output>}
  </div>
}
export function Radar({ items, prev }: { items: { n: string; v?: number; c: string }[]; prev?: (number | undefined)[] }) {
  const R = 92, P = (i: number, v: number) => { const a = -Math.PI / 2 + (i / items.length) * 2 * Math.PI; return [150 + Math.cos(a) * R * v, 128 + Math.sin(a) * R * v] }
  const poly = (l: number[]) => l.map((v, i) => P(i, v).join()).join(' ')
  return <svg viewBox="0 0 300 256" className="radar" role="img" aria-label={items.map(i => `${i.n} ${num(i.v, 0)}`).join('، ')}>
    {[0.25, 0.5, 0.75, 1].map(k => <circle key={k} cx="150" cy="128" r={R * k} className="grid" fill="none" />)}
    {items.map((_, i) => { const [x, y] = P(i, 1); return <line key={i} x1="150" y1="128" x2={x} y2={y} className="grid" /> })}
    {prev && <polygon points={poly(prev.map(v => (v ?? 0) / 100))} className="prev" />}
    <polygon points={poly(items.map(i => (i.v ?? 0) / 100))} className="now" />
    {items.map((it, i) => { const [x, y] = P(i, (it.v ?? 0) / 100), [tx, ty] = P(i, 1.24); return <g key={i}><circle cx={x} cy={y} r="4.500" fill={it.c} /><text x={tx} y={ty} textAnchor="middle">{it.n}</text><text x={tx} y={ty + 15} textAnchor="middle" className="v">{num(it.v, 0)}</text></g> })}
  </svg>
}
export const Ring = ({ v, s = 64, w = 6, c = 'var(--emerald)', children }: { v: number; s?: number; w?: number; c?: string; children?: ReactNode }) => { const r = (s - w) / 2, l = 2 * Math.PI * r; return <span className="ring" style={{ width: s, height: s }}><svg width={s} height={s} aria-hidden="true"><circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={w} /><circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${l * Math.min(1, Math.max(0, v))} ${l}`} transform={`rotate(-90 ${s / 2} ${s / 2})`} style={{ transition: 'stroke-dasharray .6s', opacity: v > 0 ? 1 : 0 }} /></svg><b>{children}</b></span> }
export const Cols = ({ items, c = 'var(--emerald)', max }: { items: { n: string; v?: number; hot?: boolean }[]; c?: string; max?: number }) => { const m = max ?? Math.max(1, ...items.map(i => i.v ?? 0)); return <div className="cols">{items.map(i => <div key={i.n}><small dir="ltr">{i.v === undefined ? '' : num(i.v, 0)}</small><span><i style={{ height: `${((i.v ?? 0) / m) * 100}%`, background: i.hot ? 'var(--gold)' : c }} /></span><small>{i.n}</small></div>)}</div> }
