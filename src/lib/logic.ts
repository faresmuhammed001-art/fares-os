import { Coordinates, CalculationMethod, PrayerTimes } from 'adhan'
import type { AreaId, Day, Goal, Idea, Person, PrayerId, Rec, Settings, Source, Task } from './types.ts'

/* ---------- dates: every date is a local YYYY-MM-DD string ---------- */
const p2 = (n: number) => String(n).padStart(2, '0')
export const iso = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const add = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d) }
export const diff = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5)
/** The day rolls over at 3 AM, so closing the day after midnight still counts for that day. */
export const today = (now = new Date()) => iso(new Date(now.getTime() - 3 * 36e5))
export const range = (a: string, b: string) => Array.from({ length: Math.max(0, diff(a, b) + 1) }, (_, i) => add(a, i))
export const weekStart = (s: string) => add(s, -parse(s).getDay())
export const monthStart = (s: string) => s.slice(0, 8) + '01'
export const monthEnd = (s: string) => { const d = parse(s); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)) }
export const at = (date: string, time: string) => { const d = parse(date); const [h, m] = time.split(':').map(Number); d.setHours(h, m, 0, 0); return d }
export const mins = (time: string) => { const [h, m] = time.split(':').map(Number); return h * 60 + m }

/* ---------- prayers ---------- */
export const PRAYERS: [PrayerId, string][] = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']]
export function prayerTimes(s: Pick<Settings, 'lat' | 'lng' | 'method'>, date: string): Record<PrayerId, Date> {
  const params = s.method === 'egypt' ? CalculationMethod.Egyptian() : CalculationMethod.UmmAlQura()
  const t = new PrayerTimes(new Coordinates(s.lat, s.lng), parse(date), params)
  return { fajr: t.fajr, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha }
}

/* ---------- a read-only view over the records ---------- */
export type View = { recs: Rec[]; day: (d: string) => Day; hasDay: (d: string) => boolean; settings: Settings }
export function view(recs: Rec[], settings: Settings): View {
  const live = recs.filter(r => !r.del), days = new Map(live.filter(r => r.kind === 'day').map(r => [r.id.slice(4), r.data as Day]))
  return { recs: live, settings, day: d => days.get(d) ?? {}, hasDay: d => days.has(d) }
}
export const of = <T,>(v: View, kind: Rec['kind']) => v.recs.filter(r => r.kind === kind) as Rec<T>[]

/* ---------- money: opening + in − out = expected, compared with what is in hand ---------- */
const sum = (l?: { a: number }[]) => (l ?? []).reduce((s, e) => s + e.a, 0)
export function money(v: View, date: string) {
  const first = v.settings.startDate ?? date
  let open = v.settings.startBalance, exp = open
  const from = diff(first, date) > 800 ? add(date, -800) : first
  for (const d of range(from, date)) {
    const x = v.day(d)
    open = exp
    exp = open + sum(x.in) - sum(x.out)
    if (d === date) break
    if (x.actual !== undefined) exp = x.actual
  }
  const x = v.day(date), gap = x.actual === undefined ? undefined : Math.round((x.actual - exp) * 100) / 100
  return { open, in: sum(x.in), out: sum(x.out), expected: exp, actual: x.actual, gap, ok: gap === undefined ? undefined : gap === 0 || !!x.why?.trim() }
}

/* ---------- goals ---------- */
export const studyMin = (d: Day) => (d.study ?? []).reduce((s, x) => s + x.min, 0)
const onTime = (d: Day) => PRAYERS.filter(([k]) => d[k] === 'on').length
export const SOURCES: Record<Source, { n: string; unit: string; how: string }> = {
  tasks: { n: 'التاسكات المربوطة بيه', unit: 'خطوة', how: 'كل تاسك تخلصه بيزوّد التقدم' },
  study: { n: 'ساعات المذاكرة', unit: 'ساعة', how: 'من جلسات المذاكرة' },
  gym: { n: 'أيام التمرين', unit: 'تمرينة', how: 'من تسجيل الجيم' },
  quran: { n: 'صفحات القرآن', unit: 'صفحة', how: 'من الورد اليومي' },
  prayer: { n: 'الصلوات في وقتها', unit: 'صلاة', how: 'من تسجيل الصلوات' },
  matched: { n: 'أيام الفلوس المطابقة', unit: 'يوم', how: 'من مطابقة الرصيد' },
  steps: { n: 'الخطوات', unit: 'خطوة', how: 'من تسجيل الحركة' },
  closed: { n: 'أيام اتقفلت', unit: 'يوم', how: 'من قفل اليوم' },
  balance: { n: 'الرصيد يوصل لرقم', unit: 'ريال', how: 'من آخر رصيد سجلته' },
  weight: { n: 'الوزن يوصل لرقم', unit: 'كجم', how: 'من آخر وزن سجلته' },
}
const descendants = (gs: Rec<Goal>[], id: string): string[] => [id, ...gs.filter(g => g.data.parent === id).flatMap(g => descendants(gs, g.id))]
export function progress(v: View, g: Rec<Goal>, now = today()) {
  const { source, start, end, target, base = 0 } = g.data, last = end < now ? end : now
  let val = 0
  if (source === 'tasks') {
    const ids = new Set(descendants(of<Goal>(v, 'goal'), g.id))
    val = of<Task>(v, 'task').filter(t => t.data.done && t.data.goal && ids.has(t.data.goal)).reduce((s, t) => s + (t.data.amount ?? 1), 0)
  } else if (source === 'weight') {
    const w = of<{ date: string; weight: number }>(v, 'body').filter(b => b.data.date <= last).sort((a, b) => a.data.date.localeCompare(b.data.date)).at(-1)
    val = w?.data.weight ?? base
  } else if (source === 'balance') {
    val = range(start, last).reverse().map(d => v.day(d).actual).find(x => x !== undefined) ?? base
  } else for (const d of range(start, last)) {
    const x = v.day(d)
    val += source === 'study' ? studyMin(x) / 60 : source === 'gym' ? +(x.gym === 'yes') : source === 'quran' ? x.quran?.length ?? 0 : source === 'prayer' ? onTime(x)
      : source === 'steps' ? x.steps ?? 0 : source === 'closed' ? +!!x.closed : source === 'matched' ? +(x.actual !== undefined && money(v, d).ok === true) : 0
  }
  const level = source === 'weight' || source === 'balance'
  const span = target - (level ? base : 0), got = val - (level ? base : 0)
  const pct = span === 0 ? 1 : Math.max(0, Math.min(1, got / span))
  const total = diff(start, end) + 1, gone = Math.max(0, Math.min(total, diff(start, now)))
  const due = gone / total
  const state: 'done' | 'soon' | 'ok' | 'behind' = pct >= 1 ? 'done' : start > now ? 'soon' : pct + 0.02 < due * 0.92 ? 'behind' : 'ok'
  return { val: Math.round(val * 10) / 10, pct, due, state, left: Math.max(0, diff(now, end)), gap: Math.round(Math.abs(span) * Math.max(0, due - pct) * 10) / 10 }
}

/* ---------- scores: only what was recorded counts, a blank is never a zero ---------- */
export const AREAS: Record<AreaId, { n: string; c: string }> = {
  faith: { n: 'الدين', c: 'var(--faith)' }, study: { n: 'المذاكرة', c: 'var(--study)' }, work: { n: 'الشغل', c: 'var(--work)' }, gym: { n: 'الجيم', c: 'var(--gym)' },
  health: { n: 'الصحة', c: 'var(--health)' }, money: { n: 'الفلوس', c: 'var(--money)' }, people: { n: 'العلاقات', c: 'var(--people)' }, self: { n: 'شخصي', c: 'var(--self)' },
}
export const SCORED: AreaId[] = ['faith', 'study', 'work', 'gym', 'health', 'money']
const mean = (a: (number | undefined)[]) => { const b = a.filter((x): x is number => x !== undefined && !Number.isNaN(x)); return b.length ? b.reduce((s, x) => s + x, 0) / b.length : undefined }
const cap = (x: number) => Math.max(0, Math.min(1, x))
export function areaScore(v: View, d: string, a: AreaId): number | undefined {
  const x = v.day(d), s = v.settings
  const r = a === 'faith' ? (() => {
    const pr = PRAYERS.map(([k]) => x[k]).filter(Boolean).map(z => z === 'on' ? 1 : z === 'late' ? 0.6 : 0)
    const p = mean(pr), q = x.quran?.length ? cap(x.quran.length / s.quranTarget) : undefined, ad = x.adhM || x.adhE ? (+!!x.adhM + +!!x.adhE) / 2 : undefined
    return mean([p, p, q, ad])
  })() : a === 'study' ? (x.study?.length ? cap(studyMin(x) / s.studyMin) : undefined)
    : a === 'work' ? (x.workDay === 'off' ? undefined : mean([x.hours === undefined ? undefined : cap(x.hours / s.workHours), x.workRate === undefined ? undefined : x.workRate / 5]))
      : a === 'gym' ? (x.gym ? cap(range(add(d, -6), d).filter(z => v.day(z).gym === 'yes').length / s.gymTarget) : undefined)
        : a === 'health' ? mean([x.sleep === undefined ? undefined : cap(1 - Math.abs(x.sleep - 7.5) / 5), x.foodQ === undefined ? undefined : x.foodQ / 5, x.water ? cap(x.water / 10) : undefined, x.energy === undefined ? undefined : x.energy / 5])
          : a === 'money' ? (x.actual === undefined ? undefined : money(v, d).ok ? 1 : 0.4) : undefined
  return r === undefined ? undefined : Math.round(r * 100)
}
export function dayScore(v: View, d: string): number | undefined {
  const l = SCORED.map(a => areaScore(v, d, a)).filter((x): x is number => x !== undefined)
  return l.length >= 3 ? Math.round(l.reduce((s, x) => s + x, 0) / l.length) : undefined
}
export function streak(v: View, now = today()) {
  let n = 0, d = v.day(now).closed ? now : add(now, -1)
  while (v.day(d).closed) { n++; d = add(d, -1) }
  return n
}

/* ---------- insights: each one carries the days behind it ---------- */
export type Insight = { tone: 'up' | 'down' | 'tip'; title: string; body: string; days: number; area: AreaId }
export const corr = (xs: number[], ys: number[]) => {
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n
  const c = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0), d = Math.sqrt(xs.reduce((s, x) => s + (x - mx) ** 2, 0) * ys.reduce((s, y) => s + (y - my) ** 2, 0))
  return d ? c / d : 0
}
const WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const f1 = (n: number) => String(Math.round(n * 10) / 10)
export function insights(v: View, from: string, to: string): Insight[] {
  const ds = range(from, to).filter(v.hasDay), out: Insight[] = []
  const split = (pick: (d: Day) => boolean | undefined, val: (d: Day) => number | undefined) => {
    const a: number[] = [], b: number[] = []
    for (const d of ds) { const x = v.day(d), k = pick(x), y = val(x); if (k === undefined || y === undefined) continue; (k ? a : b).push(y) }
    return a.length >= 4 && b.length >= 4 ? { a: mean(a)!, b: mean(b)!, n: a.length + b.length } : null
  }
  const sl = split(d => d.sleep === undefined ? undefined : d.sleep >= 7, d => d.closed ? studyMin(d) : undefined)
  if (sl && Math.abs(sl.a - sl.b) >= 10) out.push({ tone: 'tip', area: 'study', title: sl.a > sl.b ? 'نومك بيزوّد مذاكرتك' : 'بتذاكر أكتر في الأيام اللي نومها قليل', body: `متوسط المذاكرة ${f1(sl.a)} دقيقة لما تنام 7 ساعات أو أكتر، و${f1(sl.b)} دقيقة لما تنام أقل.`, days: sl.n })
  const ge = split(d => d.gym ? d.gym === 'yes' : undefined, d => d.energy)
  if (ge && Math.abs(ge.a - ge.b) >= 0.4) out.push({ tone: 'tip', area: 'gym', title: ge.a > ge.b ? 'طاقتك أعلى أيام التمرين' : 'طاقتك أقل أيام التمرين', body: `متوسط الطاقة ${f1(ge.a)} من 5 يوم التمرين، و${f1(ge.b)} يوم الراحة.`, days: ge.n })
  const ws = split(d => d.hours === undefined ? undefined : d.hours > v.settings.workHours, d => d.closed ? studyMin(d) : undefined)
  if (ws && ws.b - ws.a >= 10) out.push({ tone: 'down', area: 'work', title: 'الأوفر تايم بياكل من المذاكرة', body: `بتذاكر ${f1(ws.a)} دقيقة في الأيام الطويلة، مقابل ${f1(ws.b)} في العادية. انقل الجلسة لقبل الشغل في الأيام دي.`, days: ws.n })
  const byP = PRAYERS.map(([k, n]) => { const l = ds.map(d => v.day(d)[k]).filter(Boolean); return { n, c: l.length, r: l.filter(x => x === 'on').length / (l.length || 1) } }).filter(x => x.c >= 5).sort((a, b) => a.r - b.r)
  if (byP.length && byP[0].r < 0.8) out.push({ tone: 'down', area: 'faith', title: `${byP[0].n} محتاجة اهتمام`, body: `صليتها في وقتها ${Math.round(byP[0].r * 100)}% من المرات. جرّب تنبيه قبلها بعشر دقايق.`, days: byP[0].c })
  const wd = WD.map((n, i) => { const l = ds.filter(d => parse(d).getDay() === i).map(d => dayScore(v, d)).filter((x): x is number => x !== undefined); return { n, c: l.length, m: mean(l) ?? 0 } }).filter(x => x.c >= 2).sort((a, b) => b.m - a.m)
  if (wd.length >= 4 && wd[0].m - wd.at(-1)!.m >= 8) out.push({ tone: 'up', area: 'self', title: `${wd[0].n} أقوى أيامك`, body: `متوسطه ${Math.round(wd[0].m)}، وأضعف يوم ${wd.at(-1)!.n} بمتوسط ${Math.round(wd.at(-1)!.m)}. حط أصعب تاسك في يومك القوي.`, days: wd.reduce((s, x) => s + x.c, 0) })
  const gaps = ds.filter(d => money(v, d).ok === false)
  if (gaps.length) out.push({ tone: 'down', area: 'money', title: `${gaps.length} فروق في الفلوس من غير سبب`, body: `مجموعها ${f1(gaps.reduce((s, d) => s + Math.abs(money(v, d).gap!), 0))}. راجع أقدم واحد فيهم الأول.`, days: gaps.length })
  const st = split(d => d.steps === undefined ? undefined : d.steps >= 8000, d => d.mood)
  if (st && st.a - st.b >= 0.4) out.push({ tone: 'up', area: 'health', title: 'المشي بيحسّن مزاجك', body: `مزاجك ${f1(st.a)} من 5 لما تمشي 8,000 خطوة أو أكتر، و${f1(st.b)} في الباقي.`, days: st.n })
  for (const g of of<Goal>(v, 'goal').filter(g => g.data.level === 'year')) {
    const p = progress(v, g, to)
    if (p.state === 'behind') out.push({ tone: 'down', area: g.data.area, title: `"${g.data.title}" متأخر`, body: `ناقصك ${p.gap} ${g.data.unit} عن المفروض. قسّمهم على الأسبوعين الجايين أو راجع الرقم.`, days: diff(g.data.start, to) })
  }
  return out
}
export function average(v: View, from: string, to: string, a?: AreaId) {
  return mean(range(from, to).map(d => a ? areaScore(v, d, a) : dayScore(v, d)))
}

/* ---------- people ---------- */
export const dueIn = (p: Person, now = today()) => p.every - diff(p.last, now)

/* ---------- reminders: the plan the server sends from ---------- */
export type Reminder = { key: string; at: number; title: string; body: string; url: string }
export const NOTIFS: [string, string, string][] = [
  ['morning', 'خطة الصبح', 'أهم التاسكات أول ما تصحى'], ['prayers', 'سؤال بعد كل صلاة', 'بعد الأذان بـ25 دقيقة'], ['adhkar', 'أذكار الصباح والمساء', 'مرتين في اليوم'],
  ['duas', 'دعاء مرتين في اليوم', 'أدعية قرآنية'], ['tasks', 'التاسكات في معادها', 'لأي تاسك ليه وقت'], ['people', 'الناس اللي جه وقتهم', 'الساعة 6 مساءً'], ['ideas', 'فكرة مستنياك', 'لو عدّى عليها أسبوع'], ['close', 'قفل اليوم', 'قبل النوم بنص ساعة'],
]
export function plan(v: View, duas: { t: string; ref: string }[], now = new Date(), days = 7): Reminder[] {
  const s = v.settings, on = (k: string) => s.notif[k] !== false, out: Reminder[] = [], first = today(now)
  const put = (key: string, when: Date, title: string, body: string, url: string) => { if (when > now) out.push({ key, at: when.getTime(), title, body, url }) }
  const tasks = of<Task>(v, 'task'), people = of<Person>(v, 'person'), ideas = of<Idea>(v, 'idea')
  range(first, add(first, days - 1)).forEach((d, i) => {
    const pt = prayerTimes(s, d), x = v.day(d), mine = tasks.filter(t => t.data.date === d && !t.data.done)
    const later = (t: Date, m: number) => new Date(t.getTime() + m * 6e4)
    if (on('morning')) put(`m:${d}`, at(d, s.wake), 'صباح الخير يا ' + s.name, mine.length ? mine.slice(0, 3).map(t => t.data.title).join('، ') : 'اختار أهم 3 حاجات لليوم', '#today')
    if (on('prayers')) for (const [k, n] of PRAYERS) if (!x[k]) put(`p:${d}:${k}`, later(pt[k], 25), `صليت ${n}؟`, 'سجّلها: في الوقت أو متأخرة', '#today')
    if (on('adhkar')) { if (!x.adhM) put(`am:${d}`, later(pt.fajr, 75), 'أذكار الصباح', 'اقرأها من هنا', '#adhkar-m'); if (!x.adhE) put(`ae:${d}`, later(pt.asr, 60), 'أذكار المساء', 'اقرأها من هنا', '#adhkar-e') }
    if (on('duas')) { const n = Math.abs(diff('2027-01-01', d)) * 2; [['11:30', 0], ['21:00', 1]].forEach(([t, k]) => { const q = duas[(n + +k) % duas.length]; put(`d:${d}:${k}`, at(d, String(t)), 'دعاء', q.t, '#life-faith') }) }
    if (on('tasks')) for (const t of mine) if (t.data.time) put(`t:${t.id}:${d}:${t.data.time}`, at(d, t.data.time), t.data.title, AREAS[t.data.area].n, '#today')
    if (on('people')) { const due = people.filter(p => dueIn(p.data, d) <= 0); if (due.length && (i === 0 || due.some(p => dueIn(p.data, d) === 0))) put(`c:${d}`, at(d, '18:00'), 'اتواصل مع ' + due[0].data.name, due.length > 1 ? `و${due.length - 1} غيره جه وقتهم` : due[0].data.rel, '#life-people') }
    if (on('ideas') && parse(d).getDay() === 5) { const old = ideas.filter(q => q.data.state === 'inbox' && diff(iso(new Date(q.data.created)), d) >= 7); if (old.length) put(`i:${d}`, at(d, '17:00'), 'فكرة مستنية قرارك', old[0].data.text.slice(0, 80), '#life-ideas') }
    if (on('close')) { const c = later(at(d, s.sleep), -30); if (mins(s.sleep) < 180) c.setDate(c.getDate() + 1); if (!x.closed) put(`z:${d}`, c, 'اقفل يومك', 'رصيدك وتقييمك في دقيقتين', '#close') }
  })
  return out.sort((a, b) => a.at - b.at)
}
