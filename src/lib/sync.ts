import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { absorb, allRecs, dirtyRecs, getView, isDemo, markClean, meta, onLocalChange } from './store.ts'
import { plan } from './logic.ts'
import duas from '../data/duas.json'
import type { Rec } from './types.ts'

type Config = { supabaseUrl: string; supabaseKey: string; vapidPublicKey: string }
export type Status = { on: boolean; user?: string; state: 'off' | 'idle' | 'busy' | 'offline' | 'error'; last?: number; msg?: string; push?: boolean }
let st: Status = { on: false, state: 'off' }, sb: SupabaseClient | undefined, cfg: Config | undefined, session: Session | null = null
const subs = new Set<() => void>()
const set = (p: Partial<Status>) => { st = { ...st, ...p }; subs.forEach(f => f()) }
export const useSync = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => st)

/** config.json is public by design: it holds the project address and the publishable key only. Access is enforced by the database rules. */
export async function startSync() {
  try { cfg = await (await fetch('./config.json', { cache: 'no-cache' })).json() } catch { return }
  if (!cfg?.supabaseUrl || !cfg.supabaseKey) return
  const { createClient } = await import('@supabase/supabase-js')
  sb = createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { flowType: 'pkce' } })
  set({ on: true, state: 'idle' })
  sb.auth.onAuthStateChange((_e, s) => { const was = session?.user.id; session = s; set({ user: s?.user.email }); if (s && s.user.id !== was) setTimeout(() => void sync(), 0) })
  onLocalChange(() => { clearTimeout(timer); timer = window.setTimeout(() => void sync(), 1500) })
  addEventListener('online', () => void sync()); document.addEventListener('visibilitychange', () => { if (!document.hidden) void sync() })
  setInterval(() => { if (!document.hidden) void sync() }, 60_000)
}
let timer = 0, running = false, again = false
export const signIn = () => sb?.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
export const signOut = async () => { await sb?.auth.signOut(); set({ user: undefined }) }

const must = <T,>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data }
export async function sync() {
  if (!sb || !session || isDemo()) return
  if (running) { again = true; return }
  if (!navigator.onLine) return set({ state: 'offline' })
  running = true; set({ state: 'busy' })
  try {
    const uid = session.user.id
    if (await meta.get('owner') !== uid) { await meta.set('owner', uid); await meta.set('cursor', null) }
    let cur = (await meta.get<string | null>('cursor')) ?? '1970-01-01T00:00:00Z', lastId = ''
    for (;;) {
      let q = sb.from('items').select('id,kind,data,t,u,del,srv').order('srv').order('id').limit(500)
      q = lastId ? q.or(`srv.gt."${cur}",and(srv.eq."${cur}",id.gt."${lastId}")`) : q.gt('srv', cur)
      const rows = must(await q) as (Rec & { srv: string })[]
      await absorb(rows.map(({ srv: _s, ...r }) => r as Rec))
      if (rows.length) { cur = rows.at(-1)!.srv; lastId = rows.at(-1)!.id }
      if (rows.length < 500) break
    }
    // Re-read a few seconds next time, in case another device's write was still landing.
    await meta.set('cursor', new Date(Math.max(0, new Date(cur).getTime() - 10_000)).toISOString())
    const dirty = dirtyRecs()
    for (let i = 0; i < dirty.length; i += 200) {
      const part = dirty.slice(i, i + 200)
      must(await sb.from('items').upsert(part.map(({ id, kind, data, t, u, del }) => ({ user_id: uid, id, kind, data, t, u, del: !!del })), { onConflict: 'user_id,id' }))
      await markClean(part)
    }
    if (dirty.length || Date.now() - (st.last ?? 0) > 6 * 36e5) await pushPlan(uid)
    set({ state: 'idle', last: Date.now(), msg: undefined })
  } catch (e) { set({ state: navigator.onLine ? 'error' : 'offline', msg: (e as Error).message }) }
  running = false
  if (again) { again = false; void sync() }
}
/** Replaces the upcoming reminders, so the server only ever has to send what is due. */
async function pushPlan(uid: string) {
  if (!allRecs().length) return
  const now = Date.now(), rows = plan(getView(), duas).map(r => ({ user_id: uid, key: r.key, at: new Date(r.at).toISOString(), title: r.title, body: r.body, url: r.url }))
  must(await sb!.from('reminders').delete().is('sent', null).gt('at', new Date(now).toISOString()))
  if (rows.length) must(await sb!.from('reminders').upsert(rows, { onConflict: 'user_id,key', ignoreDuplicates: true }))
}
const key = (s: string) => Uint8Array.from(atob((s + '==='.slice((s.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
/** Must run from a tap: iPhone refuses the permission question otherwise. */
export async function enablePush(): Promise<string> {
  if (!('Notification' in window)) return 'ضيف البرنامج للشاشة الرئيسية الأول، وافتحه من أيقونته.'
  if (await Notification.requestPermission() !== 'granted') return 'الإذن مرفوض. فعّله من إعدادات الجهاز.'
  if (!sb || !session || !cfg?.vapidPublicKey) return 'الإذن اتفعّل. التنبيهات والبرنامج مقفول محتاجة الدخول بجوجل.'
  const reg = await navigator.serviceWorker.ready
  const s = (await reg.pushManager.getSubscription()) ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(cfg.vapidPublicKey) })
  const j = s.toJSON()
  const { error } = await sb.from('push_subs').upsert({ user_id: session.user.id, endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, device: navigator.userAgent.slice(0, 120) }, { onConflict: 'endpoint' })
  if (error) return 'الاشتراك ما اتسجلش: ' + error.message
  await pushPlan(session.user.id); set({ push: true })
  return 'التنبيهات شغالة على الجهاز ده.'
}
