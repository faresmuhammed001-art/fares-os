import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { AREAS } from '../lib/logic.ts'
import type { AreaId } from '../lib/types.ts'

const I: Record<string, string> = {
  today: 'M12 3v2M5 6l1.400 1.400M19 6l-1.400 1.400M3 13h2M19 13h2M8 13a4 4 0 0 1 8 0M3 18h18M8 21h8', goals: 'M5 21V4M5 5h12l-2.500 4L17 13H5', life: 'M12 21a9 9 0 1 0-9-9M12 16a4 4 0 1 0-4-4M12 12h.01M3 17v4h4', insights: 'M4 20h16M7 16v-3M12 16V8M17 16V5', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M8 15v4',
  plus: 'M12 5v14M5 12h14', check: 'M5 12.500l4.500 4.500L19 7.500', x: 'M6 6l12 12M18 6 6 18', back: 'M9 6l6 6-6 6', next: 'M15 6l-6 6 6 6', bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4', mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4', stop: 'M7 7h10v10H7z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', cloud: 'M7 18a4 4 0 0 1-.500-8A6 6 0 0 1 18 11a3.500 3.500 0 0 1 0 7z', flame: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z', edit: 'M4 20h4L19 9l-4-4L4 16z', phone: 'M6 3h4l1.500 5L9 10a12 12 0 0 0 5 5l2-2.500 5 1.500v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z',
  faith: 'M4 20h16M6 20v-7a6 6 0 0 1 12 0v7M12 7V4M10 20v-4a2 2 0 0 1 4 0v4', study: 'M12 6c-2-1.500-5-2-8-1.500v13c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500v-13C17 4 14 4.500 12 6zM12 6v13', work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', gym: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', health: 'M12 20C5 15 3 12 3 9a4.500 4.500 0 0 1 9-1.500A4.500 4.500 0 0 1 21 9c0 3-2 6-9 11z', money: 'M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7a2 2 0 0 1 2-2h10v2M16 13.500h.01', people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 4.500a3.500 3.500 0 0 1 0 6M18 20a6 6 0 0 0-2-4.500', self: 'M12 3l2.500 6 6.500.500-5 4.200 1.600 6.300L12 16.500 6.400 20 8 13.700 3 9.500 9.500 9z', ideas: 'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.700.700-1 1.500-1 2.500H9c0-1-.300-1.800-1-2.500z',
}
export const Icon = ({ n, s = 22 }: { n: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={I[n] ?? ''} /></svg>
export const Mark = ({ s = 40 }: { s?: number }) => <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true"><path d="M50 14A25 25 0 1 0 57 32" fill="none" stroke="var(--gold)" strokeWidth="4.500" strokeLinecap="round" /><circle cx="54.500" cy="20.500" r="4.500" fill="var(--gold)" /><path d="M42 22H25.500V44M25.500 33.500H38" fill="none" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></svg>

export const num = (n: number | undefined, d = 1) => n === undefined ? '–' : (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('en-US')
export const N = ({ children }: { children: ReactNode }) => <bdi dir="ltr" className="num">{children}</bdi>
export const Dot = ({ a }: { a: AreaId }) => <i className="dot" style={{ background: AREAS[a].c }} />

export function Card({ title, side, children, className = '', area }: { title?: ReactNode; side?: ReactNode; children: ReactNode; className?: string; area?: AreaId }) {
  return <section className={'card ' + className} style={area ? { ['--c' as string]: AREAS[area].c } : undefined}>{title && <header><h2>{title}</h2>{side}</header>}{children}</section>
}
export function Chips<T extends string | number>({ value, options, onPick, label }: { value?: T; options: [T, ReactNode][]; onPick: (v: T | undefined) => void; label: string }) {
  return <div className="chips" role="group" aria-label={label}>{options.map(([v, n]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onPick(v === value ? undefined : v)}>{n}</button>)}</div>
}
export const Scale = ({ value, onPick, label, lo, hi }: { value?: number; onPick: (v?: number) => void; label: string; lo: string; hi: string }) =>
  <div className="scale"><div className="lab">{label}</div><div role="group" aria-label={label}>{[1, 2, 3, 4, 5].map(i => <button type="button" key={i} className={value && i <= value ? 'on' : ''} aria-pressed={i === value} onClick={() => onPick(i === value ? undefined : i)}>{i}</button>)}</div><div className="ends"><span>{lo}</span><span>{hi}</span></div></div>

const west = (s: string) => s.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace('٫', '.').replace(/[,٬\s]/g, '')
/** Saves while typing, and again when leaving the field. */
export function Field({ label, value, onSave, type = 'text', placeholder, area, unit }: { label: string; value?: string | number; onSave: (v: any) => void; type?: 'text' | 'number' | 'time' | 'date'; placeholder?: string; area?: boolean; unit?: string }) {
  const id = useId(), [v, setV] = useState(value === undefined ? '' : String(value)), live = useRef(false), t = useRef(0), pending = useRef<(() => void) | null>(null)
  useEffect(() => { if (!live.current) setV(value === undefined ? '' : String(value)) }, [value])
  useEffect(() => () => { clearTimeout(t.current); pending.current?.() }, [])
  const bad = type === 'number' && v !== '' && !/^-?\d*\.?\d*$/.test(west(v))
  const commit = (x: string) => { pending.current = null; if (type === 'number') { const n = west(x); if (n === '') onSave(undefined); else if (Number.isFinite(+n)) onSave(+n) } else if (x || type === 'text') onSave(x || undefined) }
  const change = (x: string) => { live.current = true; setV(x); clearTimeout(t.current); pending.current = () => commit(x); t.current = window.setTimeout(() => commit(x), 500) }
  const p = { id, value: v, placeholder, onChange: (e: any) => change(e.target.value), onBlur: () => { clearTimeout(t.current); pending.current?.(); live.current = false } }
  return <label className="field" htmlFor={id}><span>{label}</span>{area ? <textarea rows={3} {...p} /> : <span className="inp"><input type={type === 'number' ? 'text' : type} inputMode={type === 'number' ? 'decimal' : undefined} aria-invalid={bad} {...p} />{unit && <em>{unit}</em>}</span>}{bad && <small className="bad">اكتب رقم بس</small>}</label>
}
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = r.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close() }, [open])
  return <dialog ref={r} className={wide ? 'wide' : ''} onClose={onClose} onClick={e => e.target === r.current && onClose()}>{open && <div className="sheet"><header><h2>{title}</h2><button className="icon" onClick={onClose} aria-label="اقفل"><Icon n="x" /></button></header>{children}</div>}</dialog>
}
type T = { id: number; msg: string; undo?: () => void }
let push: (t: T) => void = () => {}
export const toast = (msg: string, undo?: () => void) => push({ id: Date.now(), msg, undo })
export function Toasts() {
  const [t, setT] = useState<T | null>(null)
  push = setT
  useEffect(() => { if (!t) return; const k = setTimeout(() => setT(null), t.undo ? 6000 : 3000); return () => clearTimeout(k) }, [t])
  return <div className="toast" role="status">{t && <div key={t.id}><span>{t.msg}</span>{t.undo && <button onClick={() => { t.undo!(); setT(null) }}>رجّعها</button>}</div>}</div>
}
export const Empty = ({ icon, children, action }: { icon: string; children: ReactNode; action?: ReactNode }) => <div className="empty"><Icon n={icon} s={30} /><p>{children}</p>{action}</div>
export const Bar = ({ v, due, c }: { v: number; due?: number; c?: string }) => <div className="bar" style={{ ['--c' as string]: c }}><i style={{ width: `${Math.min(100, v * 100)}%` }} />{due !== undefined && due < 1 && <b style={{ insetInlineStart: `${due * 100}%` }} title="المفروض تكون هنا" />}</div>
