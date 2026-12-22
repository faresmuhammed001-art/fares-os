import { add, diff, monthEnd, monthStart, parse, range, weekStart } from './logic.ts'
import type { Day, Kind, PState, Rec } from './types.ts'
/** Made-up records for the "try it with sample data" mode. They live in memory only and never sync. */
export function sampleRecs(now: string): Rec[] {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const out: Rec[] = [], put = (kind: Kind, id: string, data: object) => out.push({ id, kind, data, t: {}, u: 0 })
  const start = add(now, -83), N = 83
  put('settings', 'settings', { ready: true, name: 'فارس', startBalance: 3200, startDate: start, qpos: 1 + ((N * 5 - 14) % 600), height: 178 })
  let bal = 3200, page = 1
  const topics = ['IFRS 15', 'IFRS 16', 'IAS 36', 'IAS 16', 'IFRS 9', 'IAS 37'], types = ['Push', 'Pull', 'Upper', 'Leg']
  range(start, now).forEach((d, i) => {
    const k = i / N, wd = parse(d).getDay(), off = wd >= 5, last = d === now
    if (!last && rnd() < 0.06 * (1 - k)) return
    const sleep = Math.round((5.6 + k * 1.2 + rnd() * 1.9) * 2) / 2, gym = [0, 2, 3, 6].includes(wd) ? rnd() < 0.72 + k * 0.25 : rnd() < 0.1
    const pr = (p: number): PState => rnd() < p ? 'on' : rnd() < 0.8 ? 'late' : 'miss'
    const x: Day = { sleep, sleepQ: Math.min(5, Math.round(sleep - 3 + rnd())), fajr: pr(0.42 + k * 0.35) }
    const pages = (n: number) => Array.from({ length: n }, () => page++)
    if (last) { x.quran = pages(2); x.workDay = off ? 'off' : 'work'; x.water = 3; x.meals = ['b']; put('day', 'day:' + d, x); return }
    const hours = off ? undefined : Math.round((7.5 + rnd() * 2.8) * 2) / 2
    const min = rnd() < 0.62 + k * 0.25 ? Math.round((25 + k * 45 + (sleep >= 7 ? 32 : 0) - (hours && hours > 9 ? 22 : 0) + rnd() * 30) / 5) * 5 : 0
    Object.assign(x, {
      dhuhr: pr(0.86), asr: pr(0.72 + k * 0.15), maghrib: pr(0.92), isha: pr(0.8), adhM: rnd() < 0.5 + k * 0.4, adhE: rnd() < 0.45 + k * 0.4, quran: pages(rnd() < 0.7 + k * 0.25 ? 5 : 2),
      workDay: off ? 'off' : 'work', hours, workRate: off ? undefined : Math.min(5, 3 + Math.round(rnd() * 1.4 + k * 0.6)), workBest: !off && rnd() < 0.3 ? 'قفلت مطابقة مورد متأخرة' : undefined,
      study: min ? [{ id: 's' + i, topic: topics[Math.floor(k * 5.99)], min, focus: Math.min(5, 3 + Math.round(rnd() * 2)) }] : [],
      gym: gym ? 'yes' : 'rest', gymType: gym ? types[i % 4] : undefined, gymMin: gym ? 50 + Math.round(rnd() * 30) : undefined, steps: Math.round((4600 + k * 2600 + (gym ? 2100 : 0) + rnd() * 2600) / 10) * 10,
      meals: ['b', 'l', 'd'].filter(() => rnd() < 0.85), water: 5 + Math.round(rnd() * 5), foodQ: Math.min(5, 2 + Math.round(rnd() * 1.6 + k * 1.3)), rating: Math.min(5, 3 + Math.round(k + rnd())), closed: 1,
    })
    x.energy = Math.max(1, Math.min(5, Math.round(1.9 + (sleep - 5) * 0.6 + (gym ? 0.8 : 0) + rnd() * 0.6))); x.mood = Math.max(1, Math.min(5, Math.round(2.4 + (x.steps! > 8000 ? 1 : 0) + rnd() * 1.2)))
    const spend = Math.round(25 + rnd() * 110), inc = d.slice(8) === '01' ? 2600 : 0
    x.out = [{ id: 'o' + i, a: spend, n: 'مصروف اليوم' }]; if (inc) x.in = [{ id: 'n' + i, a: inc, n: 'دخل' }]
    bal += inc - spend; const lost = rnd() < 0.09 ? 20 : 0; bal -= lost; x.actual = bal; if (lost && rnd() < 0.7) x.why = 'مواصلات نسيت أسجلها'
    put('day', 'day:' + d, x)
    if (wd === 5) put('body', 'b' + i, { date: d, weight: Math.round((84.5 - k * 4.2 + rnd() * 0.7) * 10) / 10 })
  })
  const g = (id: string, data: object) => put('goal', id, data), end = add(start, 364), ms = monthStart(now), me = monthEnd(now), ws = weekStart(now), we = add(ws, 6)
  g('g1', { title: 'النجاح في DipIFR', area: 'study', level: 'year', start, end: add(now, 149), unit: 'ساعة', target: 260, source: 'study', why: 'خطوة لتقارير مالية دولية' })
  g('g1m', { title: 'خلّص مجموعة الإيراد والإيجارات', area: 'study', level: 'month', parent: 'g1', start: ms, end: me, unit: 'ساعة', target: 38, source: 'study' })
  g('g1w', { title: 'IAS 37 كامل مع 20 سؤال', area: 'study', level: 'week', parent: 'g1m', start: ws, end: we, unit: 'ساعة', target: 9, source: 'study' })
  g('g2', { title: 'أوصل 78 كيلو', area: 'gym', level: 'year', start, end, unit: 'كجم', target: 78, base: 85, source: 'weight' })
  g('g2w', { title: '4 تمرينات', area: 'gym', level: 'week', parent: 'g2', start: ws, end: we, unit: 'تمرينة', target: 4, source: 'gym' })
  g('g3', { title: 'ختمتين و5 صفحات كل يوم', area: 'faith', level: 'year', start, end, unit: 'صفحة', target: 1825, source: 'quran' })
  g('g4', { title: 'أنشر 24 بوست عن مالية المقاولات', area: 'work', level: 'year', start, end, unit: 'بوست', target: 24, source: 'tasks' })
  g('g4m', { title: 'بوستين الشهر ده', area: 'work', level: 'month', parent: 'g4', start: ms, end: me, unit: 'بوست', target: 2, source: 'tasks' })
  const t = (id: string, data: object) => put('task', id, { date: now, ...data })
  t('t1', { title: 'مطابقة رصيد مورد قبل الإقفال', area: 'work', time: '10:30', diff: 3 }); t('t2', { title: 'ملخص العهد للمدير', area: 'work', time: '13:00', diff: 2 })
  t('t3', { title: 'ساعة ونص على IAS 37', area: 'study', time: '20:00', goal: 'g1w', amount: 1.5 }); t('t4', { title: 'اكتب بوست عن أخطاء العهد', area: 'work', time: '21:30', goal: 'g4m', amount: 1, diff: 2 }); t('t5', { title: 'تمرين Push', area: 'gym', time: '18:30', goal: 'g2w' })
  t('t6', { title: 'مراجعة أسئلة IFRS 16', area: 'study', date: add(now, 1), time: '20:00', goal: 'g1w' })
  for (let i = 0; i < 5; i++) t('p' + i, { title: 'بوست ' + (i + 1), area: 'work', date: add(now, -10 - i * 14), done: 1, goal: 'g4', amount: 1 })
  range(add(now, -20), add(now, -1)).forEach((d, i) => t('w' + i, { title: 'مهمة شغل', area: 'work', date: d, done: 1, diff: (1 + (i % 3)) as 1 }))
  const ago = (n: number) => parse(add(now, -n)).getTime()
  put('idea', 'i1', { text: 'لوحة Power BI لمتابعة عهد المواقع', created: ago(9), state: 'inbox' }); put('idea', 'i2', { text: 'سلسلة بوستات: إزاي تكتشف فرق في رصيد مورد', created: ago(2), state: 'inbox' })
  put('person', 'c1', { name: 'أحمد', rel: 'صديق من الجامعة', every: 14, last: add(now, -16) }); put('person', 'c2', { name: 'محمود', rel: 'زميل شغل سابق', every: 30, last: add(now, -21) }); put('person', 'c3', { name: 'خالد', rel: 'قريب', every: 7, last: add(now, -3) })
  topics.forEach((n, i) => put('std', 'std:' + n, { name: n, state: [3, 3, 2, 2, 1, 1][i] }))
  void diff
  return out
}
