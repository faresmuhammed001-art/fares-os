import { useEffect, useState } from 'react'
import { AREAS, PRAYERS, add, areaScore, average, diff, dueIn, money, of, parse, range, studyMin, today, weekStart, type View } from '../lib/logic.ts'
import { audio, create, patch, remove, setDay, setSettings } from '../lib/store.ts'
import { STANDARDS, STATES } from '../lib/standards.ts'
import type { AreaId, Day, Goal, Idea, Person, Rec, Session, Std, Task } from '../lib/types.ts'
import { Card, Chips, Empty, Field, Icon, N, Scale, num, toast } from '../ui/kit.tsx'
import { Cols, Line } from '../ui/charts.tsx'
import { go, shortDate } from '../ui/hooks.ts'
import { Entries, PrayerRows, Reconcile, TaskRow, Wird, weekGym } from './parts.tsx'
import duas from '../data/duas.json'

type Open = { task: (t?: Rec<Task>, seed?: Partial<Task>) => void; goal: (g?: Rec<Goal>, seed?: Partial<Goal>) => void; adhkar: (w: 'm' | 'e') => void; quran: () => void; add: (k?: string) => void }
type P = { v: View; date: string; o: Open }
const TABS: [string, string][] = [['faith', 'الدين'], ['study', 'المذاكرة'], ['work', 'الشغل'], ['gym', 'الجيم'], ['health', 'الصحة والأكل'], ['money', 'الفلوس'], ['people', 'العلاقات'], ['ideas', 'الأفكار']]
const last = (date: string, n: number) => range(add(date, -n + 1), date)
const Stat = ({ n, v, u }: { n: string; v: React.ReactNode; u?: string }) => <div className="stat"><b>{v}</b>{u && <em>{u}</em>}<span>{n}</span></div>

function Faith({ v, date, o }: P) {
  const d = v.day(date), ds = last(date, 30).filter(v.hasDay), dua = duas[Math.abs(diff('2027-01-01', date)) % duas.length]
  const rate = PRAYERS.map(([k, n]) => { const l = ds.map(x => v.day(x)[k]).filter(Boolean); return { n, v: l.length ? Math.round(l.filter(x => x === 'on').length / l.length * 100) : undefined } })
  return <div className="grid"><Card title="صلوات اليوم" area="faith"><PrayerRows v={v} date={date} /></Card>
    <Card title="الورد" area="faith" side={<span className="muted">واقف عند صفحة <N>{v.settings.qpos}</N></span>}><Wird v={v} date={date} onOpen={o.quran} /></Card>
    <Card title="الأذكار" area="faith"><div className="two"><button className={'btn' + (d.adhM ? ' okb' : '')} onClick={() => o.adhkar('m')}>{d.adhM && <Icon n="check" s={18} />}الصباح</button><button className={'btn' + (d.adhE ? ' okb' : '')} onClick={() => o.adhkar('e')}>{d.adhE && <Icon n="check" s={18} />}المساء</button></div></Card>
    <Card title="دعاء اليوم" area="faith"><p className="dua">{dua.t}</p><small className="muted">{dua.ref}</small></Card>
    <Card className="span2" title="في الوقت، آخر 30 يوم" area="faith">{rate.some(r => r.v !== undefined) ? <Cols items={rate} max={100} c="var(--faith)" /> : <p className="muted">سجّل صلواتك كام يوم وهتظهر النسبة لكل صلاة.</p>}</Card></div>
}
function Study({ v, date, o }: P) {
  const d = v.day(date), s = v.settings, [topic, setTopic] = useState(''), [min, setMin] = useState<number>(), [focus, setFocus] = useState<number>(), [q, setQ] = useState<number>(), [k, setK] = useState(0)
  const stds = of<Std>(v, 'std'), left = diff(date, s.examDate), weeks = Array.from({ length: 8 }, (_, i) => { const st = add(weekStart(date), -7 * (7 - i)); return { n: shortDate(st), v: Math.round(range(st, add(st, 6)).reduce((a, x) => a + studyMin(v.day(x)), 0) / 6) / 10, hot: i === 7 } })
  const total = Math.round([...v.recs].filter(r => r.kind === 'day').reduce((a, r) => a + studyMin(r.data as Day), 0) / 6) / 10
  const save = () => { if (!topic.trim() || !(min! > 0)) return toast('اكتب الموضوع والمدة'); setDay(date, { study: [...(d.study ?? []), { id: crypto.randomUUID().slice(0, 8), topic: topic.trim(), min: min!, focus, q }] }); setMin(undefined); setQ(undefined); setFocus(undefined); setK(k + 1); toast('الجلسة اتسجلت واتحسبت على أهدافك') }
  return <div className="grid">
    <Card area="study" className="exam"><p>{s.examName} بعد</p><strong><N>{Math.max(0, left)}</N></strong><p>يوم · {parse(s.examDate).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' })}</p><div className="stats"><Stat n="إجمالي المذاكرة" v={<N>{num(total)}</N>} u="ساعة" /><Stat n="جاهز للامتحان" v={<N>{stds.filter(x => x.data.state === 3).length}/{stds.length || '–'}</N>} u="معيار" /></div></Card>
    <Card title="سجّل جلسة" area="study"><div className="form" key={k}>
      <label className="field"><span>الموضوع أو المعيار</span><input list="stds" value={topic} onChange={e => setTopic(e.target.value)} placeholder="مثال: IFRS 15" /><datalist id="stds">{stds.map(x => <option key={x.id} value={x.data.name} />)}</datalist></label>
      <div className="two"><Field label="المدة" type="number" value={min} onSave={setMin} unit="دقيقة" /><Field label="أسئلة حليتها" type="number" value={q} onSave={setQ} /></div>
      <Scale label="التركيز" value={focus} onPick={setFocus} lo="مشتت" hi="مركز" /><button className="btn pri" onClick={save}>ضيف الجلسة</button></div>
      {(d.study ?? []).map((x: Session) => <div className="row" key={x.id}><span className="grow"><b>{x.topic}</b><small><N>{x.min}</N> دقيقة{x.q ? <> · <N>{x.q}</N> سؤال</> : null}</small></span><button className="icon" aria-label="امسح الجلسة" onClick={() => setDay(date, { study: d.study!.filter(y => y.id !== x.id) })}><Icon n="trash" s={18} /></button></div>)}
    </Card>
    <Card className="span2" title="ساعات كل أسبوع" area="study"><Cols items={weeks} c="var(--study)" /></Card>
    <Card className="span2" title="المعايير" area="study" side={stds.length > 0 && <span className="muted">اضغط لتغيير الحالة</span>}>
      {stds.length ? <div className="stds">{stds.sort((a, b) => a.data.name.localeCompare(b.data.name, 'en', { numeric: true })).map(x => <button key={x.id} className={'s' + x.data.state} onClick={() => patch('std', x.id, { state: (x.data.state + 1) % 4 })}><b>{x.data.name}</b><small>{x.data.title}</small><em>{STATES[x.data.state]}</em></button>)}</div>
        : <Empty icon="study" action={<button className="btn pri" onClick={() => STANDARDS.forEach(([name, title]) => patch('std', 'std:' + name, { name, title, state: 0 }))}>حمّل قائمة المعايير</button>}>قائمة مبدئية بمعايير IAS و IFRS. راجعها على منهج ACCA الحالي واحذف أو ضيف.</Empty>}
      <form className="inline" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget), name = String(f.get('n')).trim(); if (name) { patch('std', 'std:' + name, { name, title: '', state: 0 }); e.currentTarget.reset() } }}><input name="n" placeholder="ضيف معيار أو موضوع" aria-label="معيار جديد" /><button className="btn">ضيف</button></form>
    </Card>
    <Card className="span2" title="تاسكات المذاكرة" area="study">{of<Task>(v, 'task').filter(t => t.data.area === 'study' && t.data.date >= date).slice(0, 8).map(t => <TaskRow key={t.id} t={t} v={v} onEdit={x => o.task(x)} />)}<button className="btn ghost" onClick={() => o.task(undefined, { area: 'study', date })}><Icon n="plus" s={18} />تاسك مذاكرة</button></Card>
  </div>
}
function Work({ v, date, o }: P) {
  const d = v.day(date), set = (p: Partial<Day>) => setDay(date, p), done = of<Task>(v, 'task').filter(t => t.data.area === 'work' && t.data.date === date), [t, setT] = useState(''), [df, setDf] = useState<number>(2)
  const wk = last(date, 7), hrs = wk.reduce((a, x) => a + (v.day(x).hours ?? 0), 0), n = of<Task>(v, 'task').filter(x => x.data.area === 'work' && x.data.done && x.data.date >= wk[0] && x.data.date <= date)
  return <div className="grid">
    <Card title="يوم الشغل" area="work"><div className="form"><Chips label="حالة اليوم" value={d.workDay} options={[['work', 'يوم شغل'], ['off', 'إجازة']]} onPick={workDay => set({ workDay })} />
      {d.workDay !== 'off' && <><Field label="اشتغلت كام ساعة؟" type="number" value={d.hours} onSave={hours => set({ hours })} unit="ساعة" /><Scale label="تقييمك ليوم الشغل" value={d.workRate} onPick={workRate => set({ workRate })} lo="ضعيف" hi="ممتاز" /><Field label="إنجاز حسيت بيه" value={d.workBest} onSave={workBest => set({ workBest })} placeholder="مثال: قفلت فرق مورد قديم" /><Field label="ملاحظات" area value={d.workNote} onSave={workNote => set({ workNote })} /></>}</div></Card>
    <Card title="تاسكات الشغل النهارده" area="work" side={<span className="muted"><N>{done.filter(x => x.data.done).length}</N> خلصت</span>}>
      {done.map(x => <TaskRow key={x.id} t={x} v={v} onEdit={y => o.task(y)} />)}
      <form className="form" onSubmit={e => { e.preventDefault(); if (!t.trim()) return; create('task', { title: t.trim(), area: 'work', date, done: Date.now(), diff: df as 1 } satisfies Task); setT('') }}><label className="field"><span>تاسك خلصته</span><input value={t} onChange={e => setT(e.target.value)} placeholder="مثال: تسوية عهدة موقع" /></label><Chips label="الصعوبة" value={df} options={[[1, 'سهلة'], [2, 'متوسطة'], [3, 'صعبة']]} onPick={x => x && setDf(x)} /><div className="actions"><button className="btn pri">سجّله كمنتهي</button><button type="button" className="btn" onClick={() => o.task(undefined, { area: 'work', date })}>تاسك بتذكير</button></div></form></Card>
    <Card className="span2" title="آخر 7 أيام" area="work"><div className="stats"><Stat n="ساعات الشغل" v={<N>{num(hrs)}</N>} u="ساعة" /><Stat n="تاسكات خلصت" v={<N>{n.length}</N>} /><Stat n="منهم صعبة" v={<N>{n.filter(x => x.data.diff === 3).length}</N>} /><Stat n="متوسط تقييمك" v={<N>{num(average(v, wk[0], date, 'work'), 0)}</N>} u="من 100" /></div></Card>
  </div>
}
function Gym({ v, date }: P) {
  const d = v.day(date), s = v.settings, set = (p: Partial<Day>) => setDay(date, p), ws = weekStart(date), w = weekGym(v, date), [wt, setWt] = useState<number>(), [k, setK] = useState(0)
  const body = of<{ date: string; weight: number }>(v, 'body').sort((a, b) => a.data.date.localeCompare(b.data.date)), cur = body.at(-1)?.data.weight, bmi = cur && s.height ? cur / (s.height / 100) ** 2 : undefined
  return <div className="grid">
    <Card title={<><N>{w}</N> من <N>{s.gymTarget}</N> تمرينات الأسبوع ده</>} area="gym"><div className="week">{Array.from({ length: 7 }, (_, i) => { const x = add(ws, i), g = v.day(x).gym; return <span key={i} className={(g ?? '') + (x === date ? ' cur' : '')}><i />{'حنثرخجس'[i]}</span> })}</div>
      <div className="form"><Chips label="النهارده" value={d.gym} options={[['yes', 'اتمرنت'], ['rest', 'راحة']]} onPick={gym => set({ gym })} />
        {d.gym === 'yes' && <><Chips label="نوع التمرين" value={d.gymType} options={['Push', 'Pull', 'Upper', 'Leg', 'Cardio'].map(x => [x, x])} onPick={gymType => set({ gymType })} /><Field label="قعدت كام؟" type="number" value={d.gymMin} onSave={gymMin => set({ gymMin })} unit="دقيقة" /><Field label="اتمرنت إيه؟" area value={d.gymNote} onSave={gymNote => set({ gymNote })} placeholder="التمارين والأوزان" /></>}</div></Card>
    <Card title="الحركة" area="gym"><div className="form"><Field label="الخطوات" type="number" value={d.steps} onSave={steps => set({ steps })} unit="خطوة" /><Field label="السعرات المحروقة" type="number" value={d.kcal} onSave={kcal => set({ kcal })} unit="سعرة" /></div></Card>
    <Card className="span2" title="الوزن" area="gym" side={bmi && <span className="muted">مؤشر الكتلة <N>{num(bmi)}</N></span>}>
      {body.length > 1 ? <Line label="الوزن" data={body.slice(-16).map(b => ({ x: shortDate(b.data.date), y: b.data.weight }))} c="var(--gym)" unit="كجم" /> : <p className="muted">{body.length ? 'سجّل وزن تاني الأسبوع الجاي وهيظهر الاتجاه.' : 'سجّل وزنك مرة كل أسبوع، ويفضّل نفس اليوم والوقت.'}</p>}
      <div className="form two" key={k}><Field label="وزنك النهارده" type="number" value={wt} onSave={setWt} unit="كجم" /><Field label="الطول" type="number" value={s.height} onSave={height => setSettings({ height })} unit="سم" /></div>
      <button className="btn pri" onClick={() => { if (!(wt! > 20)) return toast('اكتب الوزن'); patch('body', 'body:' + date, { date, weight: wt }); setWt(undefined); setK(k + 1); toast('الوزن اتسجل') }}>سجّل الوزن</button></Card>
  </div>
}
function Health({ v, date }: P) {
  const d = v.day(date), set = (p: Partial<Day>) => setDay(date, p), ds = last(date, 14)
  return <div className="grid">
    <Card title="النوم" area="health"><div className="form"><Field label="نمت كام ساعة؟" type="number" value={d.sleep} onSave={sleep => set({ sleep })} unit="ساعة" /><Scale label="جودة النوم" value={d.sleepQ} onPick={sleepQ => set({ sleepQ })} lo="متقطع" hi="عميق" /></div></Card>
    <Card title="الأكل والمياه" area="health"><div className="form"><Chips label="الوجبات" value={undefined} options={[['b', 'الفطار'], ['l', 'الغدا'], ['d', 'العشا'], ['s', 'سناك']].map(([k, n]) => [k, <>{d.meals?.includes(k) && <Icon n="check" s={16} />}{n}</>])} onPick={k => k && set({ meals: d.meals?.includes(k) ? d.meals.filter(x => x !== k) : [...(d.meals ?? []), k] })} />
      <Scale label="جودة الأكل" value={d.foodQ} onPick={foodQ => set({ foodQ })} lo="عشوائي" hi="متوازن" />
      <div className="row"><span className="grow">المياه <small>الكوباية ربع لتر</small></span><button className="icon" aria-label="شيل كوباية" onClick={() => set({ water: Math.max(0, (d.water ?? 0) - 1) || undefined })}>−</button><b><N>{num((d.water ?? 0) * 0.25, 2)}</N> لتر</b><button className="btn sm pri" onClick={() => set({ water: (d.water ?? 0) + 1 })}>+ كوباية</button></div></div></Card>
    <Card className="span2" title="النوم، آخر 14 يوم" area="health">{ds.some(x => v.day(x).sleep !== undefined) ? <Line label="النوم" data={ds.map(x => ({ x: shortDate(x), y: v.day(x).sleep }))} c="var(--health)" unit="ساعة" min={3} max={10} h={170} /> : <p className="muted">سجّل نومك كل صبح وهيظهر الاتجاه هنا.</p>}</Card>
  </div>
}
function Money({ v, date, o }: P) {
  const ds = last(date, 30), pts = ds.map(x => ({ x: shortDate(x), y: v.hasDay(x) || x === date ? money(v, x).actual ?? (x === date ? money(v, x).expected : undefined) : undefined })), spent = ds.reduce((a, x) => a + money(v, x).out, 0), gaps = ds.filter(x => money(v, x).ok === false)
  return <div className="grid">
    <Card title="مطابقة اليوم" area="money"><Reconcile v={v} date={date} /></Card>
    <Card title="حركات اليوم" area="money"><Entries v={v} date={date} kind="in" /><Entries v={v} date={date} kind="out" />{!(v.day(date).in?.length || v.day(date).out?.length) && <p className="muted">مفيش حركات متسجلة النهارده.</p>}<div className="two"><button className="btn pri" onClick={() => o.add('out')}>+ مصروف</button><button className="btn" onClick={() => o.add('in')}>+ دخل</button></div></Card>
    <Card className="span2" title="رصيدك، آخر 30 يوم" area="money">{pts.filter(p => p.y !== undefined).length > 1 ? <Line label="الرصيد" data={pts} c="var(--money)" unit="ريال" fmt={n => num(n, 0)} /> : <p className="muted">سجّل رصيدك الفعلي كل يوم وهيظهر الخط.</p>}
      <div className="stats"><Stat n="مصروف 30 يوم" v={<N>{num(spent, 0)}</N>} u="ريال" /><Stat n="متوسط اليوم" v={<N>{num(spent / 30, 0)}</N>} u="ريال" /><Stat n="فروق من غير سبب" v={<N>{gaps.length}</N>} /></div>
      {gaps.length > 0 && <p className="bad">أقدم فرق يوم {shortDate(gaps[0])}. افتح اليوم ده من صفحة اليوم واكتب السبب.</p>}
      {v.settings.startDate === undefined && <p className="note">اكتب رصيد البداية من الإعدادات عشان الحساب يبدأ صح.</p>}</Card>
  </div>
}
function People({ v, date }: P) {
  const l = of<Person>(v, 'person').sort((a, b) => dueIn(a.data, date) - dueIn(b.data, date)), [f, setF] = useState<{ name?: string; rel?: string; every: number }>({ every: 30 }), [k, setK] = useState(0)
  return <div className="grid">
    <Card className="span2" title="ناسك" area="people">{l.length ? l.map(p => { const due = dueIn(p.data, date); return <div className="row" key={p.id}><span className="grow"><b>{p.data.name}</b><small>{p.data.rel} · كل <N>{p.data.every}</N> يوم</small></span><span className={'tag ' + (due <= 0 ? 'behind' : 'ok')}>{due <= 0 ? due === 0 ? 'النهارده' : <>متأخر <N>{-due}</N></> : <>بعد <N>{due}</N> يوم</>}</span><button className="btn sm" onClick={() => { const old = p.data.last; patch('person', p.id, { last: date }); toast('اتسجل', () => patch('person', p.id, { last: old })) }}>كلمته</button><button className="icon" aria-label={`امسح ${p.data.name}`} onClick={() => toast('اتمسح', remove(p.id))}><Icon n="trash" s={18} /></button></div> })
      : <Empty icon="people">ضيف الناس اللي عايز تفضل على تواصل معاهم، وكل قد إيه.</Empty>}</Card>
    <Card title="ضيف شخص" area="people"><div className="form" key={k}><Field label="الاسم" value={f.name} onSave={name => setF(x => ({ ...x, name }))} /><Field label="علاقتك بيه" value={f.rel} onSave={rel => setF(x => ({ ...x, rel }))} placeholder="صديق، قريب، زميل" />
      <div><div className="lab">تكلمه كل</div><Chips label="المدة" value={f.every} options={[[7, 'أسبوع'], [14, 'أسبوعين'], [30, 'شهر'], [90, '3 شهور']]} onPick={e => e && setF(x => ({ ...x, every: e }))} /></div>
      <button className="btn pri" onClick={() => { if (!f.name?.trim()) return toast('اكتب الاسم'); create('person', { name: f.name.trim(), rel: f.rel?.trim() || 'معرفة', every: f.every, last: date } satisfies Person); setF({ every: 30 }); setK(k + 1) }}>ضيف</button></div></Card>
  </div>
}
function Player({ k }: { k: string }) { const [u, setU] = useState<string>(); useEffect(() => { let url: string; audio.get(k).then(b => { if (b) setU(url = URL.createObjectURL(b)) }); return () => { if (url) URL.revokeObjectURL(url) } }, [k]); return u ? <audio controls src={u} /> : <small className="muted">التسجيل على الجهاز اللي اتسجل منه</small> }
function Ideas({ v, o }: P) {
  const l = of<Idea>(v, 'idea').filter(i => i.data.state === 'inbox').sort((a, b) => b.data.created - a.data.created), done = of<Idea>(v, 'idea').filter(i => i.data.state === 'done').length
  return <div className="grid"><Card className="span2" title="صندوق الأفكار" area="self" side={<button className="btn sm pri" onClick={() => o.add('idea')}><Icon n="plus" s={16} />فكرة</button>}>
    {l.length ? l.map(i => { const age = Math.floor((Date.now() - i.data.created) / 864e5); return <div className="idea" key={i.id}><p>{i.data.text}</p>{i.data.audio && <Player k={i.data.audio} />}<small className={age >= 7 ? 'bad' : 'muted'}>{age ? <>من <N>{age}</N> يوم</> : 'النهارده'}{age >= 7 && ' · مستنية قرار'}</small>
      <div className="actions"><button className="btn sm" onClick={() => { o.task(undefined, { title: i.data.text, area: 'self', note: 'من صندوق الأفكار' }); patch('idea', i.id, { state: 'done' }) }}>حوّلها تاسك</button><button className="btn sm" onClick={() => { o.goal(undefined, { title: i.data.text }); patch('idea', i.id, { state: 'done' }) }}>حوّلها هدف</button><button className="btn sm" onClick={() => { patch('idea', i.id, { state: 'archived' }); toast('اتأرشفت', () => patch('idea', i.id, { state: 'inbox' })) }}>أرشفها</button></div></div> })
      : <Empty icon="ideas" action={<button className="btn pri" onClick={() => o.add('idea')}>سجّل فكرة</button>}>أي فكرة تيجي في بالك، اكتبها أو قولها هنا من غير ترتيب. هتفرزها بعدين.</Empty>}
    {done > 0 && <p className="muted"><N>{done}</N> فكرة اتحولت لتاسك أو هدف.</p>}</Card></div>
}
export function Life({ v, date, tab, o }: P & { tab: string }) {
  const T = { faith: Faith, study: Study, work: Work, gym: Gym, health: Health, money: Money, people: People, ideas: Ideas }[tab] ?? Faith, sc = areaScore(v, date, tab as AreaId), isToday = date === today()
  return <div className="page"><header className="top"><div><h1>حياتي</h1><p>{isToday ? 'تسجيل النهارده' : `تسجيل يوم ${shortDate(date)}`}{sc !== undefined && <> · درجة {AREAS[tab as AreaId]?.n} <N>{sc}</N></>}</p></div></header>
    <nav className="tabs" aria-label="جوانب الحياة">{TABS.map(([k, n]) => <button key={k} aria-current={k === tab ? 'page' : undefined} onClick={() => go('life-' + k)}><Icon n={k} s={18} />{n}</button>)}</nav>
    <T v={v} date={date} o={o} /></div>
}
