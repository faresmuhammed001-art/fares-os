import { useEffect, useState } from 'react'
import { today } from './lib/logic.ts'
import { isDemo, isReady, saveFailed, setDemo, setSettings, useView } from './lib/store.ts'
import { signIn, useSync } from './lib/sync.ts'
import type { Goal, Rec, Task } from './lib/types.ts'
import { Field, Icon, Mark, Toasts } from './ui/kit.tsx'
import { go, useHash } from './ui/hooks.ts'
import { Today } from './pages/Today.tsx'
import { Goals } from './pages/Goals.tsx'
import { Life } from './pages/Life.tsx'
import { Insights } from './pages/Insights.tsx'
import { CITIES, Settings } from './pages/Settings.tsx'
import { AddSheet, Adhkar, CloseSheet, GoalSheet, PrayerSheet, Quran, TaskSheet } from './pages/parts.tsx'

const NAV: [string, string, string][] = [['today', 'اليوم', 'today'], ['goals', 'الأهداف', 'goals'], ['life', 'حياتي', 'life'], ['insights', 'التحليلات', 'insights'], ['settings', 'الإعدادات', 'settings']]
type Sheet = { k: 'task'; task?: Rec<Task>; seed?: Partial<Task> } | { k: 'goal'; goal?: Rec<Goal>; seed?: Partial<Goal> } | { k: 'add'; kind?: string } | { k: 'prayer'; p: string } | { k: 'adhkar'; w: 'm' | 'e' } | { k: 'quran' } | { k: 'close' } | null

function Welcome() {
  const sy = useSync(), [f, setF] = useState({ name: 'فارس', city: 'riyadh', bal: undefined as number | undefined })
  return <main className="welcome"><div className="wbox"><Mark s={72} /><h1>FARES OS</h1><p className="lead">يومك، أهدافك، وكل جوانب حياتك في مكان واحد.</p>
    {sy.on && !sy.user && <><button className="btn pri big" onClick={() => void signIn()}>ادخل بحساب جوجل</button><p className="muted">لو عندك بيانات على جهاز تاني هتنزل هنا بعد الدخول.</p><hr /></>}
    <div className="form"><Field label="اسمك" value={f.name} onSave={name => setF(x => ({ ...x, name: name ?? '' }))} />
      <label className="field"><span>مدينتك (لمواقيت الصلاة)</span><select value={f.city} onChange={e => setF(x => ({ ...x, city: e.target.value }))}>{CITIES.map(c => <option key={c[0]} value={c[0]}>{c[1]}</option>)}</select></label>
      <Field label="الفلوس اللي معاك دلوقتي" type="number" value={f.bal} onSave={bal => setF(x => ({ ...x, bal }))} unit="ريال" />
      <button className={'btn big' + (sy.on && !sy.user ? '' : ' pri')} onClick={() => { const c = CITIES.find(x => x[0] === f.city)!; setSettings({ ready: true, name: f.name.trim() || 'فارس', city: c[0], lat: c[2], lng: c[3], method: c[4], startBalance: f.bal ?? 0, startDate: today() }) }}>{sy.on && !sy.user ? 'ابدأ من غير دخول' : 'ابدأ'}</button>
      <button className="link" onClick={() => void setDemo(true)}>شوفه الأول ببيانات مثال</button></div></div></main>
}
export function App() {
  const v = useView(), hash = useHash(), sy = useSync(), [date, setDate] = useState(today()), [sheet, setSheet] = useState<Sheet>(null), [inst, setInst] = useState<{ prompt: () => void } | null>(null)
  const [root, sub] = hash.split('-'), close = () => setSheet(null)
  useEffect(() => { document.documentElement.dataset.theme = v.settings.theme; document.querySelector('meta[name=theme-color]')?.setAttribute('content', v.settings.theme === 'dark' ? '#0a1211' : '#f6f2e9') }, [v.settings.theme])
  useEffect(() => { // deep links from notifications and app shortcuts
    if (hash === 'close') { setSheet({ k: 'close' }); go('today') } else if (root === 'adhkar') { setSheet({ k: 'adhkar', w: sub === 'e' ? 'e' : 'm' }); go('today') } else if (root === 'add') { setSheet({ k: 'add', kind: sub }); go('today') }
    else window.scrollTo(0, 0)
  }, [hash])
  useEffect(() => { const f = (e: Event) => { e.preventDefault(); setInst(e as unknown as { prompt: () => void }) }; addEventListener('beforeinstallprompt', f); const m = (e: MessageEvent) => e.data?.go && go(String(e.data.go).slice(1)); navigator.serviceWorker?.addEventListener('message', m); return () => { removeEventListener('beforeinstallprompt', f); navigator.serviceWorker?.removeEventListener('message', m) } }, [])
  useEffect(() => { const f = () => { if (!document.hidden) setDate(d => d === today() ? d : d) }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])
  if (!isReady()) return <main className="welcome"><Mark s={72} /></main>
  if (!v.settings.ready && !isDemo()) return <><Welcome /><Toasts /></>
  const o = { task: (task?: Rec<Task>, seed?: Partial<Task>) => setSheet({ k: 'task', task, seed: task ? undefined : { date, ...seed } }), goal: (goal?: Rec<Goal>, seed?: Partial<Goal>) => setSheet({ k: 'goal', goal, seed: goal ? undefined : seed ?? {} }), prayer: (p: string) => setSheet({ k: 'prayer', p }), adhkar: (w: 'm' | 'e') => setSheet({ k: 'adhkar', w }), quran: () => setSheet({ k: 'quran' }), close: () => setSheet({ k: 'close' }), add: (kind?: string) => setSheet({ k: 'add', kind }) }
  const page = root === 'goals' ? <Goals v={v} onGoal={o.goal} onTask={o.task} /> : root === 'life' ? <Life v={v} date={date} tab={sub ?? 'faith'} o={o} /> : root === 'insights' ? <Insights v={v} setDate={setDate} /> : root === 'settings' ? <Settings v={v} /> : <Today v={v} date={date} setDate={setDate} o={o} />
  return <>
    <nav className="main" aria-label="الأقسام"><a className="brand" href="#today"><Mark s={34} /><span>FARES OS</span></a>
      {NAV.map(([k, n, i]) => <a key={k} href={'#' + k} aria-current={root === k || (k === 'today' && !NAV.some(x => x[0] === root)) ? 'page' : undefined}><Icon n={i} />{n}</a>)}
      <button className="fab" onClick={() => o.add()} aria-label="سجّل بسرعة"><Icon n="plus" s={26} /><span>سجّل</span></button>
      <span className="sync" title={sy.msg}>{isDemo() ? 'بيانات مثال' : !sy.on || !sy.user ? 'على الجهاز ده بس' : sy.state === 'busy' ? 'بيزامن...' : sy.state === 'offline' ? 'من غير نت' : sy.state === 'error' ? 'المزامنة واقفة' : 'متزامن'}</span></nav>
    <main className="app">
      {isDemo() && <div className="banner">دي بيانات مثال عشان تشوف البرنامج شغال. مفيش حاجة منها بتتحفظ. <button className="link" onClick={() => void setDemo(false)}>اخرج وابدأ ببياناتك</button></div>}
      {saveFailed() && <div className="banner bad">الحفظ على الجهاز فشل. لو المتصفح في وضع التصفح الخاص افتحه عادي، أو فضّي مساحة.</div>}
      {inst && <div className="banner">ثبّت البرنامج على الجهاز عشان يفتح زي أي تطبيق. <button className="btn sm pri" onClick={() => { inst.prompt(); setInst(null) }}>ثبّته</button></div>}
      {page}</main>
    <TaskSheet v={v} task={sheet?.k === 'task' ? sheet.task : undefined} seed={sheet?.k === 'task' ? sheet.seed : undefined} onClose={close} />
    <GoalSheet v={v} goal={sheet?.k === 'goal' ? sheet.goal : undefined} seed={sheet?.k === 'goal' ? sheet.seed : undefined} onClose={close} />
    <AddSheet v={v} open={sheet?.k === 'add'} kind={sheet?.k === 'add' ? sheet.kind : undefined} date={date} onClose={close} />
    <PrayerSheet v={v} date={date} k={sheet?.k === 'prayer' ? sheet.p : undefined} onClose={close} />
    <Adhkar v={v} date={date} which={sheet?.k === 'adhkar' ? sheet.w : undefined} onClose={close} />
    <Quran v={v} date={date} open={sheet?.k === 'quran'} onClose={close} />
    <CloseSheet v={v} date={date} open={sheet?.k === 'close'} onClose={close} />
    <Toasts />
  </>
}
