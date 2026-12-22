import test from 'node:test'
import assert from 'node:assert/strict'
import { add, areaScore, dayScore, diff, insights, money, monthEnd, plan, prayerTimes, progress, today, view, weekStart } from '../src/lib/logic.ts'
import { merge, same } from '../src/lib/merge.ts'
const S: any = { name: 'ف', lat: 24.7136, lng: 46.6753, method: 'umm', wake: '06:00', sleep: '23:30', gymTarget: 4, quranTarget: 5, studyMin: 90, workHours: 8, startBalance: 1000, startDate: '2027-01-01', notif: {} }
const day = (d: string, data: any) => ({ id: 'day:' + d, kind: 'day', data, t: {}, u: 0 }) as any
const goal = (id: string, data: any) => ({ id, kind: 'goal', data, t: {}, u: 0 }) as any
test('dates', () => {
  assert.equal(add('2027-02-28', 1), '2027-03-01'); assert.equal(diff('2027-01-13', '2027-06-11'), 149)
  assert.equal(weekStart('2027-01-13'), '2027-01-10'); assert.equal(monthEnd('2028-02-05'), '2028-02-29')
  assert.equal(today(new Date(2027, 0, 5, 1, 30)), '2027-01-04'); assert.equal(today(new Date(2027, 0, 5, 3, 1)), '2027-01-05')
})
test('an empty day has no score', () => {
  const v = view([day('2027-01-02', {})], S)
  assert.equal(dayScore(v, '2027-01-02'), undefined); assert.equal(areaScore(v, '2027-01-02', 'work'), undefined)
})
test('money carries the counted balance forward and finds gaps', () => {
  const v = view([day('2027-01-01', { out: [{ id: 'a', a: 100, n: '' }], actual: 880 }), day('2027-01-03', { in: [{ id: 'b', a: 50, n: '' }], actual: 930 })], S)
  assert.deepEqual([money(v, '2027-01-01').expected, money(v, '2027-01-01').gap, money(v, '2027-01-01').ok], [900, -20, false])
  assert.deepEqual([money(v, '2027-01-02').open, money(v, '2027-01-03').expected, money(v, '2027-01-03').ok], [880, 930, true])
})
test('a finished task moves every goal above it', () => {
  const b = { area: 'self', start: '2027-01-01', source: 'tasks', unit: 'x', target: 10 }
  const v = view([goal('y', { ...b, level: 'year', end: '2027-12-31' }), goal('m', { ...b, level: 'month', parent: 'y', end: '2027-01-31' }), goal('w', { ...b, level: 'week', parent: 'm', end: '2027-01-09' }),
    { id: 't', kind: 'task', data: { goal: 'w', done: 1, amount: 2 }, t: {}, u: 0 } as any], S)
  for (const id of ['y', 'm', 'w']) assert.equal(progress(v, v.recs.find(r => r.id === id)!, '2027-01-03').val, 2)
})
test('goal pace and falling targets', () => {
  const g = goal('g', { level: 'year', source: 'weight', base: 90, target: 80, start: '2027-01-01', end: '2027-12-31', unit: '', area: 'gym' })
  const v = view([g, { id: 'b', kind: 'body', data: { date: '2027-02-01', weight: 85 }, t: {}, u: 0 } as any], S)
  assert.equal(progress(v, g, '2027-03-01').pct, 0.5); assert.equal(progress(v, g, '2027-11-01').state, 'behind')
})
test('prayer times are in order for Riyadh', () => {
  const p = prayerTimes(S, '2027-01-13'), l = [p.fajr, p.dhuhr, p.asr, p.maghrib, p.isha].map(d => d.getTime())
  assert.deepEqual([...l].sort((a, b) => a - b), l); assert.equal(Math.round((p.isha.getTime() - p.maghrib.getTime()) / 6e4), 90)
})
test('reminders skip what is already done', () => {
  const now = new Date(2027, 0, 5, 4, 0), duas = [{ t: 'a', ref: '' }, { t: 'b', ref: '' }]
  const v = view([day('2027-01-05', { dhuhr: 'on', closed: 1 })], S), k = plan(v, duas, now, 1).map(r => r.key)
  assert.ok(!k.includes('p:2027-01-05:dhuhr') && !k.includes('z:2027-01-05') && k.includes('m:2027-01-05'))
  assert.equal(k.filter(x => x.startsWith('d:')).length, 2)
  assert.equal(plan(view([], { ...S, notif: { duas: false } }), duas, now, 1).filter(r => r.key.startsWith('d:')).length, 0)
})
test('no insight without enough days', () => assert.deepEqual(insights(view([day('2027-01-01', { sleep: 8 })], S), '2027-01-01', '2027-01-07'), []))
test('two devices editing one day both keep their edits', () => {
  const a: any = { id: 'day:x', kind: 'day', data: { sleep: 7, mood: 3 }, t: { sleep: 1, mood: 5 }, u: 5 }, b: any = { id: 'day:x', kind: 'day', data: { sleep: 8, steps: 9 }, t: { sleep: 2, steps: 3 }, u: 3 }
  const m = merge(a, b); assert.deepEqual(m.data, { sleep: 8, mood: 3, steps: 9 }); assert.ok(same(m, merge(b, a)))
  const c = merge(m, { ...m, data: {}, t: { ...m.t, _del: 9 }, del: true, u: 9 } as any); assert.equal(c.del, true)
})
test('gym score follows the weekly target, rest days included', () => {
  const v = view([day('2027-01-04', { gym: 'yes' }), day('2027-01-05', { gym: 'yes' }), day('2027-01-06', { gym: 'rest' })], S)
  assert.equal(areaScore(v, '2027-01-06', 'gym'), 50); assert.equal(areaScore(v, '2027-01-07', 'gym'), undefined)
})
