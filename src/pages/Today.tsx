import { useState } from 'react'
import { AREAS, PRAYERS, add, at, dayScore, dueIn, mins, money, of, parse, prayerTimes, streak, today, type View } from '../lib/logic.ts'
import { patch, setDay } from '../lib/store.ts'
import type { AreaId, Person, PrayerId, Rec, Task } from '../lib/types.ts'
import { Card, Chips, Dot, Empty, Icon, N, num, toast } from '../ui/kit.tsx'
import { Dial } from '../ui/Dial.tsx'
import { clock, dayName, go, hijri, longDate, useNow } from '../ui/hooks.ts'
import { Wird, TaskRow, toggleTask, weekGym } from './parts.tsx'

type Open = { task: (t: Rec<Task>) => void; prayer: (k: string) => void; adhkar: (w: 'm' | 'e') => void; quran: () => void; close: () => void; add: (k?: string) => void }
type Prompt = { title: string; body?: string; acts: [string, () => void, boolean?][] }

function prompts(v: View, date: string, now: Date, o: Open): Prompt[] {
  const d = v.day(date), s = v.settings, t = prayerTimes(s, date), out: Prompt[] = [], h = now.getHours() * 60 + now.getMinutes()
  if (d.closed) return [{ title: 'اليوم اتقفل', body: 'تقدر تعدّل أي حاجة فيه أو تفتحه تاني.', acts: [['راجع اليوم', o.close]] }]
  if (d.sleep === undefined && now < t.asr) out.push({ title: `صباح الخير يا ${s.name}. نمت كام ساعة؟`, acts: [5, 6, 7, 8, 9].map(n => [String(n), () => setDay(date, { sleep: n })] as [string, () => void]) })
  const due = PRAYERS.filter(([k]) => t[k] <= now && !d[k]).at(-1)
  if (due) out.push({ title: `صليت ${due[1]}؟`, acts: [['في الوقت', () => setDay(date, { [due[0]]: 'on' }), true], ['متأخرة', () => setDay(date, { [due[0]]: 'late' })], ['لسه', () => toast('تمام، هتفضل قدامك لحد ما تسجلها')]] })
  if (!d.adhM && now >= t.fajr && now < t.dhuhr) out.push({ title: 'أذكار الصباح', body: 'اقرأها من هنا وعدّ بالضغط.', acts: [['افتحها', () => o.adhkar('m'), true]] })
  if (!d.adhE && now >= t.asr && now < t.isha) out.push({ title: 'أذكار المساء', body: 'اقرأها من هنا وعدّ بالضغط.', acts: [['افتحها', () => o.adhkar('e'), true]] })
  const tasks = of<Task>(v, 'task').filter(x => x.data.date === date && !x.data.done && x.data.time).sort((a, b) => a.data.time!.localeCompare(b.data.time!))
  const nxt = tasks.find(x => mins(x.data.time!) - h <= 90)
  if (nxt) out.push({ title: nxt.data.title, body: mins(nxt.data.time!) < h ? `كان معادها ${clock(nxt.data.time)}` : `الساعة ${clock(nxt.data.time)}`, acts: [['خلصتها', () => toggleTask(nxt), true], ['أجّلها ساعة', () => { const m = Math.min(1439, Math.max(h, mins(nxt.data.time!)) + 60); patch('task', nxt.id, { time: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }) }]] })
  if (!d.gym && now >= at(date, s.workEnd) && parse(date).getDay() !== 5) { const w = weekGym(v, date); if (w < s.gymTarget) out.push({ title: 'هتتمرن النهارده؟', body: `عملت ${w} من ${s.gymTarget} تمرينات الأسبوع ده.`, acts: [['هتمرن', () => { setDay(date, { gym: 'yes' }); go('life-gym') }, true], ['راحة', () => setDay(date, { gym: 'rest' })]] }) }
  const bed = mins(s.sleep) < 180 ? mins(s.sleep) + 1440 : mins(s.sleep)
  if (h >= bed - 90 || h < 180) out.push({ title: 'اقفل يومك في دقيقتين', body: 'الرصيد، التقييم، وأهم حاجات بكرة.', acts: [['اقفل اليوم', o.close, true]] })
  if (!out.length) out.push(tasks[0] ? { title: 'اللي جاي: ' + tasks[0].data.title, body: `الساعة ${clock(tasks[0].data.time)}`, acts: [['خلصتها', () => toggleTask(tasks[0])]] } : { title: 'مفيش حاجة مستعجلة دلوقتي', body: 'سجّل فكرة أو ضيف تاسك لباقي اليوم.', acts: [['ضيف تاسك', () => o.add('task')], ['فكرة', () => o.add('idea')]] })
  return out
}

export function Today({ v, date, setDate, o }: { v: View; date: string; setDate: (d: string) => void; o: Open }) {
  const now = useNow(), real = today(now), isToday = date === real, d = v.day(date), s = v.settings, [filter, setFilter] = useState<AreaId>()
  const all = of<Task>(v, 'task'), mine = all.filter(t => t.data.date === date), late = isToday ? all.filter(t => t.data.date < date && !t.data.done && t.data.date >= add(date, -14)) : []
  const list = [...late, ...mine].filter(t => !filter || t.data.area === filter).sort((a, b) => +!!a.data.done - +!!b.data.done || (a.data.time ?? '99').localeCompare(b.data.time ?? '99'))
  const ps = isToday ? prompts(v, date, now, o) : [], score = dayScore(v, date), st = streak(v, real), m = money(v, date), people = of<Person>(v, 'person').filter(p => dueIn(p.data, date) <= 0)
  const D = parse(date), used = [...new Set([...late, ...mine].map(t => t.data.area))]
  return <div className="page today">
    <header className="top"><div><h1>{isToday ? dayName(D) : `${dayName(D)} ${longDate(D)}`}</h1><p>{isToday ? <>{longDate(D)} · {hijri(D)}</> : 'بتراجع يوم فات'}</p></div>
      <div className="nav2">{st > 0 && <span className="streak" title="أيام متتالية اتقفلت"><Icon n="flame" s={18} /><N>{st}</N></span>}<button className="icon" aria-label="اليوم اللي قبله" onClick={() => setDate(add(date, -1))}><Icon n="back" /></button>{!isToday && <button className="btn sm" onClick={() => setDate(real)}>النهارده</button>}<button className="icon" aria-label="اليوم اللي بعده" disabled={date >= real} onClick={() => setDate(add(date, 1))}><Icon n="next" /></button></div></header>
    <div className="hero">
      <Dial v={v} date={date} now={isToday ? now : at(date, '12:00')} score={score} tasks={mine} onPrayer={o.prayer} onTask={id => { const t = mine.find(x => x.id === id); if (t) o.task(t) }} />
      <div className="nowcol">{isToday ? ps.slice(0, 2).map((p, i) => <section key={p.title} className={'now' + (i ? ' sec' : '')}><h2>{p.title}</h2>{p.body && <p>{p.body}</p>}<div className="actions">{p.acts.map(([n, f, pri]) => <button key={n} className={'btn' + (pri ? ' pri' : '')} onClick={f}>{n}</button>)}</div></section>)
        : <section className="now"><h2>{d.closed ? 'اليوم ده مقفول' : 'اليوم ده ما اتقفلش'}</h2><p>{score === undefined ? 'المسجل فيه قليل، فملوش درجة.' : `درجته ${score} من 100.`}</p><div className="actions"><button className="btn pri" onClick={o.close}>راجعه وكمّله</button></div></section>}
        {isToday && ps.length > 2 && <small className="more">وباقي <N>{ps.length - 2}</N> حاجات بعدها</small>}
        <label className="hard"><input type="checkbox" checked={!!d.hard} onChange={e => setDay(date, { hard: e.target.checked || undefined })} /><span><b>يوم صعب</b><small>يسيب الحد الأدنى بس: الصلوات، صفحة قرآن، والرصيد</small></span></label></div>
    </div>
    <div className="grid">
      {!d.hard && <Card className="span2" title="تاسكات اليوم" side={<span className="muted"><N>{mine.filter(t => t.data.done).length}/{mine.length}</N></span>}>
        {used.length > 1 && <Chips label="فلتر" value={filter} options={used.map(a => [a, <><Dot a={a} />{AREAS[a].n}</>])} onPick={setFilter} />}
        {list.length ? list.map(t => <TaskRow key={t.id} t={t} v={v} onEdit={o.task} late={t.data.date < date} />) : <Empty icon="today" action={<button className="btn pri" onClick={() => o.add('task')}>ضيف أول تاسك</button>}>مفيش تاسكات لليوم ده.</Empty>}
        {list.length > 0 && <button className="btn ghost" onClick={() => o.add('task')}><Icon n="plus" s={18} />تاسك أو ملاحظة</button>}
      </Card>}
      <Card title="الورد" area="faith" side={<span className="muted"><N>{d.quran?.length ?? 0}/{s.quranTarget}</N> صفحات</span>}><Wird v={v} date={date} onOpen={o.quran} /></Card>
      <Card title="الصلوات والأذكار" area="faith">
        <div className="prow">{PRAYERS.map(([k, n]) => <button key={k} className={'pchip ' + (d[k as PrayerId] ?? '')} onClick={() => o.prayer(k)}><i>{d[k as PrayerId] === 'on' ? <Icon n="check" s={16} /> : d[k as PrayerId] === 'late' ? 'م' : d[k as PrayerId] === 'miss' ? <Icon n="x" s={16} /> : ''}</i>{n}</button>)}</div>
        <div className="two"><button className={'btn' + (d.adhM ? ' okb' : '')} onClick={() => o.adhkar('m')}>{d.adhM && <Icon n="check" s={18} />}أذكار الصباح</button><button className={'btn' + (d.adhE ? ' okb' : '')} onClick={() => o.adhkar('e')}>{d.adhE && <Icon n="check" s={18} />}أذكار المساء</button></div>
      </Card>
      <Card title="الفلوس" area="money" side={<button className="link" onClick={() => go('life-money')}>التفاصيل</button>}>
        <div className="kpi"><b><N>{num(m.expected, 2)}</N></b><span>ريال المفروض معاك</span></div>
        {m.ok === false && <p className="bad">فرق <N>{num(Math.abs(m.gap!), 2)}</N> ريال محتاج سبب</p>}{m.ok === true && <p className="good"><Icon n="check" s={18} />مطابق النهارده</p>}
        <div className="two"><button className="btn" onClick={() => o.add('out')}>+ مصروف</button><button className="btn" onClick={() => o.add('in')}>+ دخل</button></div>
      </Card>
      {!d.hard && <Card title="جسمك النهارده" area="health" side={<button className="link" onClick={() => go('life-health')}>التفاصيل</button>}>
        <div className="row"><span className="grow">المياه</span><button className="icon" aria-label="شيل كوباية" onClick={() => setDay(date, { water: Math.max(0, (d.water ?? 0) - 1) || undefined })}>−</button><b><N>{num((d.water ?? 0) * 0.25, 2)}</N> لتر</b><button className="btn sm pri" onClick={() => setDay(date, { water: (d.water ?? 0) + 1 })}>+ كوباية</button></div>
        <div className="row"><span className="grow">النوم</span><b>{d.sleep === undefined ? 'لسه' : <><N>{d.sleep}</N> ساعة</>}</b></div>
        <div className="row"><span className="grow">الجيم</span><Chips label="الجيم" value={d.gym} options={[['yes', 'اتمرنت'], ['rest', 'راحة']]} onPick={gym => setDay(date, { gym })} /></div>
      </Card>}
      {!d.hard && people.length > 0 && <Card title="جه وقت تكلمهم" area="people">{people.map(p => <div className="row" key={p.id}><span className="grow"><b>{p.data.name}</b><small>{p.data.rel} · متأخر <N>{-dueIn(p.data, date)}</N> يوم</small></span><button className="btn sm" onClick={() => { const old = p.data.last; patch('person', p.id, { last: date }); toast(`اتسجل إنك كلمت ${p.data.name}`, () => patch('person', p.id, { last: old })) }}>كلمته</button></div>)}</Card>}
    </div>
  </div>
}
