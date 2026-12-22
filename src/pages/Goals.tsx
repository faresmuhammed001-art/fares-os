import { useState } from 'react'
import { AREAS, diff, of, parse, today, type View } from '../lib/logic.ts'
import type { Goal, Rec, Task } from '../lib/types.ts'
import { Bar, Empty, Icon, N } from '../ui/kit.tsx'
import { Ring } from '../ui/charts.tsx'
import { TaskRow, goalLine, planYear } from './parts.tsx'

type P = { v: View; onGoal: (g?: Rec<Goal>, seed?: Partial<Goal>) => void; onTask: (t?: Rec<Task>, seed?: Partial<Task>) => void }
const LN = { year: 'السنة', month: 'الشهر', week: 'الأسبوع' }
function Node({ g, v, all, depth, onGoal, onTask }: P & { g: Rec<Goal>; all: Rec<Goal>[]; depth: number }) {
  const [open, setOpen] = useState(depth === 0), { p, text, tag } = goalLine(v, g), kids = all.filter(x => x.data.parent === g.id), now = today()
  const tasks = of<Task>(v, 'task').filter(t => t.data.goal === g.id && (!t.data.done || t.data.date >= now)).sort((a, b) => a.data.date.localeCompare(b.data.date)).slice(0, 6)
  const next = g.data.level === 'year' ? 'month' : 'week'
  return <article className={'goal d' + depth} style={{ ['--c' as string]: AREAS[g.data.area].c }}>
    <button className="ghead" aria-expanded={open} onClick={() => setOpen(!open)}>
      {depth === 0 ? <Ring v={p.pct} s={58} c={AREAS[g.data.area].c}><N>{Math.round(p.pct * 100)}</N></Ring> : <i className="knot" />}
      <span className="grow"><span className="lvl">{LN[g.data.level]} · {AREAS[g.data.area].n}</span><b>{g.data.title}</b><small>{text} · باقي <N>{p.left}</N> يوم</small></span>
      <span className={'tag ' + p.state}>{tag}</span>
    </button>
    <Bar v={p.pct} due={p.state === 'done' ? undefined : p.due} />
    {open && <div className="gbody">
      {g.data.why && <p className="why">{g.data.why}</p>}
      {kids.map(k => <Node key={k.id} g={k} v={v} all={all} depth={depth + 1} onGoal={onGoal} onTask={onTask} />)}
      {tasks.map(t => <TaskRow key={t.id} t={t} v={v} onEdit={x => onTask(x)} />)}
      <div className="actions">{g.data.level !== 'week' && <button className="btn sm" onClick={() => onGoal(undefined, { level: next, parent: g.id, area: g.data.area, source: g.data.source === 'weight' || g.data.source === 'balance' ? 'tasks' : g.data.source, unit: g.data.source === 'weight' || g.data.source === 'balance' ? 'خطوة' : g.data.unit })}><Icon n="plus" s={16} />هدف {LN[next]}</button>}
        <button className="btn sm" onClick={() => onTask(undefined, { goal: g.id, area: g.data.area })}><Icon n="plus" s={16} />تاسك</button><button className="btn sm" onClick={() => onGoal(g)}><Icon n="edit" s={16} />عدّل</button></div>
    </div>}
  </article>
}
export function Goals(p: P) {
  const { v, onGoal } = p, all = of<Goal>(v, 'goal'), now = today(), y = planYear(now), doy = diff(`${y}-01-01`, now) + 1, len = diff(`${y}-01-01`, `${y}-12-31`) + 1, m = doy < 1 ? -1 : +now.slice(5, 7) - 1
  const roots = all.filter(g => !g.data.parent || !all.some(x => x.id === g.data.parent)).sort((a, b) => ['year', 'month', 'week'].indexOf(a.data.level) - ['year', 'month', 'week'].indexOf(b.data.level))
  const behind = all.filter(g => goalLine(v, g).p.state === 'behind')
  return <div className="page">
    <header className="top"><div><h1>أهداف <N>{y}</N></h1><p>{doy < 1 ? <>السنة بتبدأ بعد <N>{1 - doy}</N> يوم. جهّز أهدافك من دلوقتي.</> : <>اليوم <N>{doy}</N> من <N>{len}</N> · {parse(now).toLocaleDateString('ar-EG', { month: 'long' })}</>}</p></div><button className="btn pri" onClick={() => onGoal(undefined, {})}><Icon n="plus" s={18} />هدف جديد</button></header>
    <div className="yearbar" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} className={i < m ? 'f' : i === m ? 'c' : ''} />)}</div>
    {behind.length > 0 && <section className="alert"><h2><N>{behind.length}</N> {behind.length === 1 ? 'هدف محتاج قرار' : 'أهداف محتاجة قرار'}</h2>{behind.slice(0, 3).map(g => <p key={g.id}>{g.data.title}: ناقصك <N>{goalLine(v, g).p.gap}</N> {g.data.unit} عن المفروض.</p>)}<small>زوّد نصيب الأسبوع، أو عدّل الرقم وأنت عارف السبب.</small></section>}
    {roots.length ? <div className="goals">{roots.map(g => <Node key={g.id} g={g} all={all} depth={0} {...p} />)}</div>
      : <Empty icon="goals" action={<button className="btn pri" onClick={() => onGoal(undefined, {})}>اكتب أول هدف</button>}>ابدأ بـ3 إلى 5 أهداف كبيرة للسنة. بعدها قسّم كل واحد لشهر وأسبوع، واربط بيه تاسكات يومك.</Empty>}
  </div>
}
