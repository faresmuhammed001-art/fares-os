import { useEffect, useMemo, useRef, useState } from 'react'
import { AREAS, PRAYERS, SOURCES, add, diff, money, monthEnd, monthStart, of, progress, studyMin, today, weekStart, type View } from '../lib/logic.ts'
import { audio, create, patch, remove, setDay, setSettings } from '../lib/store.ts'
import type { AreaId, Day, Entry, Goal, Idea, Level, PState, PrayerId, Rec, Source, Task } from '../lib/types.ts'
import { Bar, Chips, Dot, Field, Icon, N, Scale, Sheet, num, toast } from '../ui/kit.tsx'
import { clock, go } from '../ui/hooks.ts'
import adhkar from '../data/adhkar.json'

export const areaOpts = (Object.keys(AREAS) as AreaId[]).map(a => [a, <><Dot a={a} />{AREAS[a].n}</>] as [AreaId, React.ReactNode])
const id = () => crypto.randomUUID().slice(0, 8)

/* ---------- tasks ---------- */
export function toggleTask(t: Rec<Task>) { patch('task', t.id, { done: t.data.done ? undefined : Date.now() }) }
export function TaskRow({ t, v, onEdit, late }: { t: Rec<Task>; v: View; onEdit: (t: Rec<Task>) => void; late?: boolean }) {
  const g = t.data.goal ? of<Goal>(v, 'goal').find(x => x.id === t.data.goal) : undefined
  return <div className={'row task' + (t.data.done ? ' done' : '')} style={{ ['--c' as string]: AREAS[t.data.area].c }}>
    <button className="tick" aria-pressed={!!t.data.done} aria-label={`تم: ${t.data.title}`} onClick={() => { toggleTask(t); if (!t.data.done && g) toast(`اتحسبت على: ${g.data.title}`) }}><Icon n="check" s={18} /></button>
    <button className="body" onClick={() => onEdit(t)}><span className="t">{t.data.title}</span><small>{[t.data.time && clock(t.data.time), AREAS[t.data.area].n, t.data.diff && ['سهلة', 'متوسطة', 'صعبة'][t.data.diff - 1], g?.data.title, late && 'من يوم فات'].filter(Boolean).join(' · ')}</small></button>
  </div>
}
export function TaskSheet({ v, task, seed, onClose }: { v: View; task?: Rec<Task>; seed?: Partial<Task>; onClose: () => void }) {
  const [d, setD] = useState<Partial<Task>>({}), open = !!task || !!seed
  useEffect(() => { if (open) setD(task?.data ?? { area: 'self', date: today(), ...seed }) }, [task?.id, open])
  const goals = of<Goal>(v, 'goal').filter(g => progress(v, g).state !== 'done'), set = (p: Partial<Task>) => setD(x => ({ ...x, ...p }))
  const save = () => { const title = d.title?.trim(); if (!title) return toast('اكتب المطلوب الأول'); const data = { ...d, title }; if (task) patch('task', task.id, data); else create('task', data); onClose() }
  return <Sheet open={open} onClose={onClose} title={task ? 'تعديل التاسك' : 'تاسك جديد'}><div className="form">
    <Field label="المطلوب" value={d.title} onSave={title => set({ title })} placeholder="مثال: مراجعة كشف حساب مورد" />
    <div><div className="lab">يخص إيه؟</div><Chips label="الجانب" value={d.area} options={areaOpts} onPick={a => a && set({ area: a })} /></div>
    <div className="two"><Field label="اليوم" type="date" value={d.date} onSave={date => date && set({ date })} /><Field label="فكرني الساعة" type="time" value={d.time} onSave={time => set({ time })} /></div>
    <label className="field"><span>مربوط بهدف</span><select value={d.goal ?? ''} onChange={e => { const g = goals.find(x => x.id === e.target.value); set({ goal: e.target.value || undefined, ...(g ? { area: g.data.area } : {}) }) }}><option value="">من غير هدف</option>{goals.map(g => <option key={g.id} value={g.id}>{'— '.repeat(['year', 'month', 'week'].indexOf(g.data.level))}{g.data.title}</option>)}</select></label>
    {d.goal && goals.find(g => g.id === d.goal)?.data.source === 'tasks' && <Field label="بيزوّد الهدف بكام؟" type="number" value={d.amount ?? 1} onSave={amount => set({ amount })} unit={goals.find(g => g.id === d.goal)?.data.unit} />}
    <div><div className="lab">الصعوبة</div><Chips label="الصعوبة" value={d.diff} options={[[1, 'سهلة'], [2, 'متوسطة'], [3, 'صعبة']]} onPick={x => set({ diff: x as 1 })} /></div>
    <Field label="ملاحظة" area value={d.note} onSave={note => set({ note })} />
    <div className="actions"><button className="btn pri" onClick={save}>احفظ</button>{task && <button className="btn" onClick={() => { const undo = remove(task.id); onClose(); toast('التاسك اتمسح', undo) }}><Icon n="trash" s={18} />امسح</button>}</div>
  </div></Sheet>
}

/* ---------- quick add ---------- */
export function AddSheet({ v, open, kind: k0, date, onClose }: { v: View; open: boolean; kind?: string; date: string; onClose: () => void }) {
  const [kind, setKind] = useState('task'), [text, setText] = useState(''), [amt, setAmt] = useState<number>(), [area, setArea] = useState<AreaId>('self'), [time, setTime] = useState<string>(), [rec, setRec] = useState<{ r?: MediaRecorder; blob?: Blob; sec: number }>({ sec: 0 })
  useEffect(() => { if (open) { setKind(k0 ?? 'task'); setText(''); setAmt(undefined); setTime(undefined); setRec({ sec: 0 }) } }, [open, k0])
  useEffect(() => { if (!rec.r) return; const k = setInterval(() => setRec(x => ({ ...x, sec: x.sec + 1 })), 1000); return () => clearInterval(k) }, [rec.r])
  const record = async () => {
    if (rec.r) return rec.r.stop()
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }), r = new MediaRecorder(s), parts: Blob[] = []; r.ondataavailable = e => parts.push(e.data); r.onstop = () => { s.getTracks().forEach(t => t.stop()); setRec(x => ({ sec: x.sec, blob: new Blob(parts, { type: r.mimeType }) })) }; r.start(); setRec({ r, sec: 0 }) }
    catch { toast('الميكروفون مش متاح. اسمح بيه من إعدادات المتصفح.') }
  }
  const save = async () => {
    const t = text.trim()
    if (kind === 'out' || kind === 'in') { if (!amt || amt <= 0) return toast('اكتب المبلغ'); const cur = v.day(date)[kind] ?? []; setDay(date, { [kind]: [...cur, { id: id(), a: amt, n: t }] }); toast(kind === 'out' ? 'المصروف اتسجل' : 'الدخل اتسجل') }
    else if (kind === 'idea') { if (!t && !rec.blob) return toast('اكتب الفكرة أو سجّلها'); const a = rec.blob ? id() : undefined; if (a) await audio.put(a, rec.blob!); create('idea', { text: t || 'فكرة صوتية', created: Date.now(), state: 'inbox', audio: a } satisfies Idea); toast('الفكرة في الصندوق') }
    else { if (!t) return toast('اكتب المطلوب'); create('task', { title: t, area, date, time } satisfies Task); toast('التاسك اتضاف') }
    onClose()
  }
  return <Sheet open={open} onClose={onClose} title="سجّل بسرعة"><div className="form">
    <Chips label="النوع" value={kind} options={[['task', 'تاسك'], ['idea', 'فكرة'], ['out', 'مصروف'], ['in', 'دخل']]} onPick={k => k && setKind(k)} />
    {(kind === 'out' || kind === 'in') && <Field key={kind} label="المبلغ" type="number" value={amt} onSave={setAmt} unit="ريال" />}
    <Field key={kind + 't'} label={kind === 'idea' ? 'الفكرة زي ما هي في دماغك' : kind === 'task' ? 'المطلوب' : 'على إيه؟'} area={kind === 'idea'} value={text} onSave={x => setText(x ?? '')} />
    {kind === 'task' && <><Chips label="الجانب" value={area} options={areaOpts} onPick={a => a && setArea(a)} /><Field label="فكرني الساعة" type="time" value={time} onSave={setTime} /></>}
    {kind === 'idea' && <div className="recbar"><button className={'btn' + (rec.r ? ' rec' : '')} onClick={record}><Icon n={rec.r ? 'stop' : 'mic'} s={18} />{rec.r ? `وقّف (${rec.sec} ث)` : rec.blob ? 'سجّل تاني' : 'سجّلها بصوتك'}</button>{rec.blob && !rec.r && <small>تسجيل {rec.sec} ثانية جاهز</small>}</div>}
    <button className="btn pri" onClick={save}>احفظ</button>
  </div></Sheet>
}

/* ---------- prayers ---------- */
export const P_STATES: [PState, string][] = [['on', 'في الوقت'], ['late', 'متأخرة'], ['miss', 'لم تتم']]
export function PrayerSheet({ v, date, k, onClose }: { v: View; date: string; k?: string; onClose: () => void }) {
  const name = PRAYERS.find(p => p[0] === k)?.[1]
  return <Sheet open={!!k} onClose={onClose} title={`صلاة ${name ?? ''}`}><div className="form">
    <div className="big3">{P_STATES.map(([s, n]) => <button key={s} className={'btn ' + s} aria-pressed={k ? v.day(date)[k as PrayerId] === s : false} onClick={() => { setDay(date, { [k!]: s }); onClose() }}>{n}</button>)}</div>
    {k && v.day(date)[k as PrayerId] && <button className="btn" onClick={() => { setDay(date, { [k]: undefined }); onClose() }}>امسح التسجيل</button>}
  </div></Sheet>
}
export const PrayerRows = ({ v, date }: { v: View; date: string }) => <div>{PRAYERS.map(([k, n]) => <div className="row" key={k}><b className="grow">{n}</b><Chips label={n} value={v.day(date)[k]} options={P_STATES} onPick={s => setDay(date, { [k]: s })} /></div>)}</div>

/* ---------- adhkar ---------- */
export function Adhkar({ which, date, v, onClose }: { which?: 'm' | 'e'; date: string; v: View; onClose: () => void }) {
  const list = useMemo(() => (adhkar as { t: string; n: number; f: string; s: string; k: number }[]).map((a, i) => ({ ...a, i })).filter(a => a.k === 0 || a.k === (which === 'm' ? 1 : 2)), [which])
  const key = `adhkar:${date}:${which}`, [c, setC] = useState<Record<number, number>>({}), [info, setInfo] = useState<number>()
  useEffect(() => { try { setC(JSON.parse(localStorage.getItem(key) ?? '{}')) } catch { setC({}) } }, [key])
  const field = which === 'm' ? 'adhM' : 'adhE', done = list.filter(a => (c[a.i] ?? 0) >= a.n).length
  const tap = (i: number, n: number) => { const x = { ...c, [i]: Math.min(n, (c[i] ?? 0) + 1) }; setC(x); try { localStorage.setItem(key, JSON.stringify(x)) } catch { /* private mode */ } navigator.vibrate?.(8); if (list.every(a => (x[a.i] ?? 0) >= a.n) && !v.day(date)[field]) { setDay(date, { [field]: true }); toast('تمت الأذكار، تقبل الله') } }
  return <Sheet open={!!which} onClose={onClose} wide title={<>أذكار {which === 'm' ? 'الصباح' : 'المساء'} <small><N>{done}/{list.length}</N></small></>}>
    <Bar v={done / list.length} c="var(--faith)" />
    <div className="adhkar">{list.map(a => { const n = c[a.i] ?? 0, ok = n >= a.n; return <article key={a.i} className={ok ? 'ok' : ''}>
      <button className="zikr" onClick={() => tap(a.i, a.n)} aria-label={`اضغط للعد، ${n} من ${a.n}`}><p>{a.t}</p><span className="cnt">{ok ? <Icon n="check" s={18} /> : <N>{n}/{a.n}</N>}</span></button>
      {(a.f || a.s) && <button className="link" onClick={() => setInfo(info === a.i ? undefined : a.i)}>{info === a.i ? 'اخفي' : 'الفضل والمصدر'}</button>}
      {info === a.i && <div className="src">{a.f && <p>{a.f}</p>}{a.s && <small>{a.s}</small>}</div>}
    </article> })}</div>
    <div className="actions"><button className="btn pri" onClick={() => { setDay(date, { [field]: !v.day(date)[field] || undefined }); onClose() }}>{v.day(date)[field] ? 'الغي إنها اتقرأت' : 'قرأتها كلها'}</button></div>
    <p className="note">النص من مشروع Seen-Arabic المفتوح، المأخوذ عن حصن المسلم. راجعه على مصدرك المعتمد.</p>
  </Sheet>
}

/* ---------- Quran ---------- */
type Q = { names: string[]; pages: [number, number, string][][] }
let qp: Promise<Q> | undefined
const ar = (n: number) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d])
export function readPage(v: View, date: string) { const p = v.settings.qpos; setDay(date, { quran: [...(v.day(date).quran ?? []), p] }); setSettings({ qpos: p % 604 + 1 }) }
export function unreadPage(v: View, date: string) { const l = v.day(date).quran ?? []; if (!l.length) return; setDay(date, { quran: l.slice(0, -1) }); setSettings({ qpos: l.at(-1)! }) }
export function Quran({ open, v, date, onClose }: { open: boolean; v: View; date: string; onClose: () => void }) {
  const [q, setQ] = useState<Q>(), [err, setErr] = useState(false), top = useRef<HTMLDivElement>(null), p = v.settings.qpos, read = v.day(date).quran?.length ?? 0
  useEffect(() => { if (open && !q) (qp ??= fetch('./data/quran.json').then(r => r.json())).then(setQ, () => { qp = undefined; setErr(true) }) }, [open])
  useEffect(() => { top.current?.scrollIntoView() }, [p])
  const page = q?.pages[p - 1]
  return <Sheet open={open} onClose={onClose} wide title={<>صفحة <N>{p}</N> <small>{read >= v.settings.quranTarget ? 'الورد خلص' : <>قرأت <N>{read}/{v.settings.quranTarget}</N> النهارده</>}</small></>}>
    <div ref={top} />
    {err ? <p className="note">النص ما اتحملش. افتح البرنامج مرة والنت شغال وهيتحفظ على الجهاز.</p> : !page ? <p className="note">بيحمّل...</p> :
      <div className="mushaf" lang="ar">{page.map(([s, a, t]) => <span key={s + ':' + a}>{a === 1 && <><span className="sura">سورة {q!.names[s - 1]}</span>{s !== 1 && s !== 9 && <span className="basm">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</span>}</>}{t} <span className="aya">﴿{ar(a)}﴾</span> </span>)}</div>}
    <div className="actions stick"><button className="btn pri" onClick={() => { readPage(v, date); if (read + 1 === v.settings.quranTarget) { toast('الورد خلص، تقبل الله'); onClose() } }}>قرأتها، اللي بعدها</button>{read > 0 && <button className="btn" onClick={() => unreadPage(v, date)}>ارجع صفحة</button>}</div>
    <p className="note">رواية حفص، الرسم العثماني، من موسوعة القرآن الكريم (quranenc.com). تقسيم الصفحات على مصحف المدينة.</p>
  </Sheet>
}
export function Wird({ v, date, onOpen }: { v: View; date: string; onOpen: () => void }) {
  const n = v.day(date).quran?.length ?? 0, t = v.settings.quranTarget
  return <div className="wird"><div className="pages">{Array.from({ length: Math.max(t, n) }, (_, i) => <i key={i} className={i < n ? 'f' : ''} />)}</div>
    <div className="actions"><button className="btn pri" onClick={onOpen}>{n >= t ? 'كمّل قراءة' : n ? 'كمّل الورد' : 'ابدأ الورد'}</button><button className="btn" onClick={() => readPage(v, date)} aria-label="قرأت صفحة من مصحفي">+ صفحة من مصحفي</button>{n > 0 && <button className="btn" onClick={() => unreadPage(v, date)}>تراجع</button>}</div></div>
}

/* ---------- money ---------- */
export function Entries({ v, date, kind }: { v: View; date: string; kind: 'in' | 'out' }) {
  const l = v.day(date)[kind] ?? []
  return <>{l.map((e: Entry) => <div className="row" key={e.id}><span className="grow">{e.n || (kind === 'in' ? 'دخل' : 'مصروف')}</span><b><N>{kind === 'in' ? '+' : '−'}{num(e.a, 2)}</N></b><button className="icon" aria-label="امسح" onClick={() => { setDay(date, { [kind]: l.filter(x => x.id !== e.id) }); toast('اتمسح', () => setDay(date, { [kind]: l })) }}><Icon n="trash" s={18} /></button></div>)}</>
}
export function Reconcile({ v, date }: { v: View; date: string }) {
  const m = money(v, date)
  return <div className="recon">
    <dl><div><dt>رصيد أول اليوم</dt><dd><N>{num(m.open, 2)}</N></dd></div><div><dt>دخل</dt><dd><N>+{num(m.in, 2)}</N></dd></div><div><dt>مصروف</dt><dd><N>−{num(m.out, 2)}</N></dd></div><div className="tot"><dt>المفروض معاك</dt><dd><N>{num(m.expected, 2)}</N> ريال</dd></div></dl>
    <Field label="الفلوس اللي معاك فعلًا" type="number" value={v.day(date).actual} onSave={actual => setDay(date, { actual })} unit="ريال" />
    {m.gap !== undefined && (m.gap === 0 ? <p className="good"><Icon n="check" s={18} />مطابق</p> : <><p className={m.ok ? 'good' : 'bad'}>{m.gap < 0 ? 'ناقص' : 'زيادة'} <N>{num(Math.abs(m.gap), 2)}</N> ريال. {m.ok ? 'السبب متسجل.' : m.gap < 0 ? 'راحت فين؟' : 'جت منين؟'}</p><Field label="سبب الفرق" value={v.day(date).why} onSave={why => setDay(date, { why })} placeholder="مثال: مواصلات نسيت أسجلها" /></>)}
  </div>
}

/* ---------- closing the day ---------- */
export function CloseSheet({ v, date, open, onClose }: { v: View; date: string; open: boolean; onClose: () => void }) {
  const d = v.day(date), m = money(v, date), [tom, setTom] = useState(''), set = (p: Partial<Day>) => setDay(date, p), next = add(date, 1)
  const tomorrow = of<Task>(v, 'task').filter(t => t.data.date === next)
  const missing = [PRAYERS.some(([k]) => !d[k]) && 'صلوات ما اتسجلتش', d.actual === undefined && 'رصيد الفلوس', m.ok === false && 'فرق فلوس من غير سبب', !d.rating && 'تقييم اليوم'].filter(Boolean)
  return <Sheet open={open} onClose={onClose} wide title="اقفل يومك"><div className="form">
    <section><h3>الصلوات</h3><PrayerRows v={v} date={date} /></section>
    <section><h3>الفلوس</h3><Reconcile v={v} date={date} /></section>
    <section><h3>يومك كان عامل إزاي؟</h3><Scale label="تقييم اليوم" value={d.rating} onPick={rating => set({ rating })} lo="صعب" hi="ممتاز" /><Scale label="الطاقة" value={d.energy} onPick={energy => set({ energy })} lo="منخفضة" hi="عالية" /><Scale label="المزاج" value={d.mood} onPick={mood => set({ mood })} lo="متضايق" hi="مبسوط" />
      <Field label="أكبر فوز النهارده" value={d.win} onSave={win => set({ win })} /><Field label="حاجة واحدة تتحسن بكرة" value={d.better} onSave={better => set({ better })} /></section>
    <section><h3>أهم حاجات بكرة</h3>{tomorrow.map(t => <div className="row" key={t.id}><Dot a={t.data.area} /><span className="grow">{t.data.title}</span></div>)}
      <form className="inline" onSubmit={e => { e.preventDefault(); if (tom.trim()) { create('task', { title: tom.trim(), area: 'self', date: next } satisfies Task); setTom('') } }}><input value={tom} onChange={e => setTom(e.target.value)} placeholder="اكتب تاسك لبكرة" aria-label="تاسك لبكرة" /><button className="btn">ضيف</button></form></section>
    {!d.closed && missing.length > 0 && <p className="note">ناقص: {missing.join('، ')}. تقدر تقفل وتكمّلهم بعدين.</p>}
    <button className="btn pri" onClick={() => { set({ closed: d.closed ? undefined : Date.now() }); onClose(); if (!d.closed) toast('اليوم اتقفل. تصبح على خير') }}>{d.closed ? 'افتح اليوم تاني' : 'اقفل اليوم'}</button>
  </div></Sheet>
}

/* ---------- goals ---------- */
/** In December, a new yearly goal is for the year about to start. */
export const planYear = (now: string) => +now.slice(0, 4) + +(now.slice(5, 7) === '12')
const LV: [Level, string][] = [['year', 'السنة'], ['month', 'الشهر'], ['week', 'الأسبوع']]
export function GoalSheet({ v, goal, seed, onClose }: { v: View; goal?: Rec<Goal>; seed?: Partial<Goal>; onClose: () => void }) {
  const open = !!goal || !!seed, [d, setD] = useState<Partial<Goal>>({}), set = (p: Partial<Goal>) => setD(x => ({ ...x, ...p })), now = today()
  const span = (l: Level): [string, string] => l === 'year' ? [planYear(now) + '-01-01', planYear(now) + '-12-31'] : l === 'month' ? [monthStart(now), monthEnd(now)] : [weekStart(now), add(weekStart(now), 6)]
  useEffect(() => { if (!open) return; if (goal) return setD(goal.data); const l = seed?.level ?? 'year', [start, end] = span(l); setD({ area: 'self', level: l, source: 'tasks', unit: 'خطوة', target: 10, start, end, ...seed }) }, [goal?.id, open])
  const parents = of<Goal>(v, 'goal').filter(g => g.id !== goal?.id && (d.level === 'month' ? g.data.level === 'year' : d.level === 'week' ? g.data.level !== 'week' : false))
  const lvl = d.source === 'weight' || d.source === 'balance'
  const save = () => { const title = d.title?.trim(); if (!title) return toast('اكتب الهدف'); if (!(d.target! > 0)) return toast('اكتب رقم مستهدف أكبر من صفر'); if (d.end! < d.start!) return toast('تاريخ النهاية قبل البداية'); const data = { ...d, title, parent: d.level === 'year' ? undefined : d.parent }; if (goal) patch('goal', goal.id, data); else create('goal', data); onClose() }
  return <Sheet open={open} onClose={onClose} title={goal ? 'تعديل الهدف' : 'هدف جديد'}><div className="form">
    <Field label="عايز توصل لإيه؟" value={d.title} onSave={title => set({ title })} placeholder="مثال: النجاح في DipIFR" />
    <div><div className="lab">على مستوى</div><Chips label="المستوى" value={d.level} options={LV} onPick={l => { if (l) { const [start, end] = span(l); set({ level: l, start, end, parent: undefined }) } }} /></div>
    {d.level !== 'year' && <label className="field"><span>جزء من هدف</span><select value={d.parent ?? ''} onChange={e => { const p = parents.find(x => x.id === e.target.value); set({ parent: e.target.value || undefined, ...(p ? { area: p.data.area, source: p.data.source === 'weight' || p.data.source === 'balance' ? 'tasks' : p.data.source, unit: p.data.unit } : {}) }) }}><option value="">مستقل</option>{parents.map(g => <option key={g.id} value={g.id}>{g.data.title}</option>)}</select></label>}
    <div><div className="lab">يخص إيه؟</div><Chips label="الجانب" value={d.area} options={areaOpts} onPick={a => a && set({ area: a })} /></div>
    <label className="field"><span>التقدم بيتحسب من</span><select value={d.source} onChange={e => { const s = e.target.value as Source; set({ source: s, unit: SOURCES[s].unit }) }}>{(Object.keys(SOURCES) as Source[]).map(s => <option key={s} value={s}>{SOURCES[s].n}</option>)}</select><small>{d.source && SOURCES[d.source].how}، من غير ما تدخّل حاجة بإيدك.</small></label>
    <div className="two">{lvl && <Field label="الرقم دلوقتي" type="number" value={d.base} onSave={base => set({ base })} unit={d.unit} />}<Field label="الرقم المستهدف" type="number" value={d.target} onSave={target => set({ target })} unit={d.unit} />{d.source === 'tasks' && <Field label="بيتقاس بإيه؟" value={d.unit} onSave={unit => set({ unit: unit ?? '' })} />}</div>
    <div className="two"><Field label="من" type="date" value={d.start} onSave={start => start && set({ start })} /><Field label="لحد" type="date" value={d.end} onSave={end => end && set({ end })} /></div>
    <Field label="ليه الهدف ده مهم ليك؟" area value={d.why} onSave={why => set({ why })} />
    <div className="actions"><button className="btn pri" onClick={save}>احفظ الهدف</button>{goal && <button className="btn" onClick={() => { const kids = of<Goal>(v, 'goal').filter(g => g.data.parent === goal.id); if (kids.length) return toast('امسح الأهداف اللي تحته الأول'); const undo = remove(goal.id); onClose(); toast('الهدف اتمسح', undo) }}><Icon n="trash" s={18} />امسح</button>}</div>
  </div></Sheet>
}
export const goalLine = (v: View, g: Rec<Goal>) => { const p = progress(v, g), lv = g.data.source === 'weight' || g.data.source === 'balance'; return { p, text: lv ? <><N>{num(p.val)}</N> ← <N>{num(g.data.target)}</N> {g.data.unit}</> : <><N>{num(p.val)}</N> من <N>{num(g.data.target)}</N> {g.data.unit}</>, tag: p.state === 'done' ? 'اتحقق' : p.state === 'soon' ? 'لسه ما بدأش' : p.state === 'behind' ? <>متأخر <N>{num(p.gap)}</N></> : 'في المعاد' } }
export const weekGym = (v: View, d: string) => { const s = weekStart(d); return Array.from({ length: 7 }, (_, i) => v.day(add(s, i)).gym === 'yes').filter(Boolean).length }
export { studyMin, diff, go }
