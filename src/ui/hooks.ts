import { useEffect, useState } from 'react'
export function useNow(ms = 30_000) { const [n, set] = useState(() => new Date()); useEffect(() => { const k = setInterval(() => set(new Date()), ms); const f = () => !document.hidden && set(new Date()); document.addEventListener('visibilitychange', f); return () => { clearInterval(k); document.removeEventListener('visibilitychange', f) } }, [ms]); return n }
export function useHash() { const [h, set] = useState(() => location.hash.slice(1) || 'today'); useEffect(() => { const f = () => set(location.hash.slice(1) || 'today'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []); return h }
export const go = (h: string) => { if (location.hash.slice(1) === h) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h }
export const dayName = (d: Date) => d.toLocaleDateString('ar-EG', { weekday: 'long' })
export const longDate = (d: Date) => d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' })
export const hijri = (d: Date) => { try { return d.toLocaleDateString('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }) } catch { return '' } }
export const shortDate = (s: string) => { const [, m, d] = s.split('-'); return `${+d}/${+m}` }
export const clock = (t?: string) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}` }
