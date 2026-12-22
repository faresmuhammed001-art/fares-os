import { useSyncExternalStore } from 'react'
import { merge } from './merge.ts'
import { today, view, type View } from './logic.ts'
import type { Day, Kind, Rec, Settings } from './types.ts'
import { sampleRecs } from './sample.ts'

export const DEFAULTS: Settings = {
  name: 'فارس', city: 'riyadh', lat: 24.7136, lng: 46.6753, method: 'umm', wake: '06:30', sleep: '23:30', workStart: '08:00', workEnd: '17:00',
  gymTarget: 4, quranTarget: 5, qpos: 1, studyMin: 90, workHours: 8, startBalance: 0, examDate: '2027-06-11', examName: 'DipIFR', theme: 'dark', notif: {},
}
/* ---------- IndexedDB: the phone and the PC each hold a full copy ---------- */
const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('fares-os', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('recs', { keyPath: 'id' }); r.result.createObjectStore('audio'); r.result.createObjectStore('meta') }
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)
})
let dbp: Promise<IDBDatabase> | undefined
const tx = async <T,>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> => {
  const db = await (dbp ??= open())
  return new Promise((ok, no) => { const t = db.transaction(store, mode), r = f(t.objectStore(store)); t.oncomplete = () => ok(r ? r.result : undefined); t.onerror = () => no(t.error); t.onabort = () => no(t.error) })
}
export const audio = { put: (k: string, b: Blob) => tx('audio', 'readwrite', s => s.put(b, k)), get: (k: string) => tx<Blob>('audio', 'readonly', s => s.get(k)), del: (k: string) => tx('audio', 'readwrite', s => { s.delete(k) }) }
export const meta = { get: <T,>(k: string) => tx<T>('meta', 'readonly', s => s.get(k)), set: (k: string, v: unknown) => tx('meta', 'readwrite', s => s.put(v, k)) }

let recs = new Map<string, Rec>(), demo = false, ready = false, snap: View = view([], DEFAULTS), failed = false
const subs = new Set<() => void>(), changed = new Set<() => void>()
export const onLocalChange = (f: () => void) => { changed.add(f); return () => { changed.delete(f) } }
const settingsOf = (m: Map<string, Rec>): Settings => ({ ...DEFAULTS, ...(m.get('settings')?.data ?? {}) })
const emit = () => { snap = view([...recs.values()], settingsOf(recs)); subs.forEach(f => f()) }
export const useView = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => snap)
export const getView = () => snap
export const isDemo = () => demo
export const isReady = () => ready
export const saveFailed = () => failed

const persist = (l: Rec[]) => demo ? Promise.resolve() : tx('recs', 'readwrite', s => { l.forEach(r => s.put(r)) }).then(() => { failed = false }, () => { failed = true; emit() })
export async function load() {
  try { recs = new Map(((await tx<Rec[]>('recs', 'readonly', s => s.getAll())) ?? []).map(r => [r.id, r])) } catch { failed = true }
  navigator.storage?.persist?.().catch(() => {})
  ready = true; emit()
}
export async function setDemo(on: boolean) {
  demo = on
  if (on) { recs = new Map(sampleRecs(today()).map(r => [r.id, r])); emit() } else await load()
}
export const uid = () => crypto.randomUUID()
/** Writes only the given fields, stamping each one so another device's edits to other fields survive. */
export function patch(kind: Kind, id: string, fields: Record<string, unknown>) {
  const old = recs.get(id), now = Math.max(Date.now(), (old?.u ?? 0) + 1), t = { ...(old?.t ?? {}) }, data = { ...(old?.data ?? {}) }
  for (const [k, v] of Object.entries(fields)) { t[k] = now; if (v === undefined) delete data[k]; else data[k] = v }
  if (old?.del) t._del = now
  const r: Rec = { id, kind, data, t, u: now, dirty: true }
  recs = new Map(recs).set(id, r); emit(); void persist([r]); if (!demo) changed.forEach(f => f())
}
export const create = (kind: Kind, data: object) => { const id = uid(); patch(kind, id, data as Record<string, unknown>); return id }
export function remove(id: string) {
  const old = recs.get(id); if (!old) return () => {}
  const now = Math.max(Date.now(), old.u + 1), r: Rec = { ...old, del: true, t: { ...old.t, _del: now }, u: now, dirty: true }
  recs = new Map(recs).set(id, r); emit(); void persist([r]); if (!demo) changed.forEach(f => f())
  return () => patch(old.kind, id, {})
}
export const setDay = (date: string, f: Partial<Day>) => patch('day', 'day:' + date, f)
export const setSettings = (f: Partial<Settings>) => patch('settings', 'settings', f)

/* ---------- used by sync and by restoring a backup ---------- */
export const dirtyRecs = () => demo ? [] : [...recs.values()].filter(r => r.dirty)
export async function absorb(incoming: Rec[], markDirty = false) {
  if (demo || !incoming.length) return
  const out: Rec[] = []
  for (const r of incoming) {
    const mine = recs.get(r.id), m = mine ? merge(mine, r) : { ...r }
    const equalsRemote = Object.keys(m.t).every(k => m.t[k] === r.t[k]) && Object.keys(m.t).length === Object.keys(r.t).length
    m.dirty = markDirty || !equalsRemote; recs.set(r.id, m); out.push(m)
  }
  recs = new Map(recs); emit(); await persist(out)
}
export async function markClean(sent: Rec[]) {
  const out: Rec[] = []
  for (const s of sent) { const r = recs.get(s.id); if (r && r.u === s.u) { const c = { ...r, dirty: false }; recs.set(r.id, c); out.push(c) } }
  await persist(out)
}
export const allRecs = () => [...recs.values()]
export async function wipe() { await tx('recs', 'readwrite', s => { s.clear() }); await tx('audio', 'readwrite', s => { s.clear() }); await tx('meta', 'readwrite', s => { s.clear() }); recs = new Map(); emit() }
