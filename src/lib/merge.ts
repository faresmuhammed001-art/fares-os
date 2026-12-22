import type { Rec } from './types.ts'
/** Merges two copies of one record field by field: for each field the newest edit wins. */
export function merge(a: Rec, b: Rec): Rec {
  const data: Record<string, unknown> = {}, t: Record<string, number> = {}
  for (const k of new Set([...Object.keys(a.t), ...Object.keys(b.t)])) {
    const win = (a.t[k] ?? -1) >= (b.t[k] ?? -1) ? a : b
    t[k] = win.t[k]
    if (k !== '_del' && win.data[k] !== undefined) data[k] = win.data[k]
  }
  const d = (a.t._del ?? -1) >= (b.t._del ?? -1) ? a : b
  return { id: a.id, kind: a.kind, data, t, u: Math.max(a.u, b.u), del: d.del }
}
export const same = (a: Rec, b: Rec) => { const k = Object.keys(a.t); return k.length === Object.keys(b.t).length && k.every(x => a.t[x] === b.t[x]) }
