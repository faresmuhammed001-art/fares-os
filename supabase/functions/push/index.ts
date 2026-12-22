// Runs every minute from Supabase Cron: sends the reminders that are due, once each.
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'
const env = (k: string) => Deno.env.get(k)!
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))

Deno.serve(async req => {
  if (req.headers.get('x-cron-secret') !== env('CRON_SECRET')) return new Response('no', { status: 401 })
  const now = new Date(), old = new Date(now.getTime() - 30 * 60_000)
  // Claiming first means a slow run and the next one never send the same reminder twice.
  const { data: due, error } = await db.from('reminders').update({ sent: now.toISOString() }).is('sent', null).lte('at', now.toISOString()).gte('at', old.toISOString()).select()
  if (error) return new Response(error.message, { status: 500 })
  let sent = 0
  for (const r of due ?? []) {
    const { data: subs } = await db.from('push_subs').select().eq('user_id', r.user_id)
    for (const s of subs ?? []) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: r.title, body: r.body, url: r.url, tag: r.key }), { TTL: 3600, urgency: 'high' }); sent++ }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); else console.error('push failed', c) }
    }
  }
  await db.from('reminders').delete().lt('at', new Date(now.getTime() - 7 * 864e5).toISOString())
  return Response.json({ due: due?.length ?? 0, sent })
})
