import { useState } from 'react'
import { AREAS, SCORED, add, areaScore, average, dayScore, diff, insights, money, of, parse, range, studyMin, today, PRAYERS, type View } from '../lib/logic.ts'
import type { Task } from '../lib/types.ts'
import { Card, Chips, Empty, Icon, N, num } from '../ui/kit.tsx'
import { Cols, Line, Radar } from '../ui/charts.tsx'
import { go, shortDate } from '../ui/hooks.ts'

const WD = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
export function Insights({ v, setDate }: { v: View; setDate: (d: string) => void }) {
  const [n, setN] = useState(30), now = today(), from = add(now, -n + 1), pf = add(from, -n), pt = add(from, -1), ds = range(from, now)
  const scores = ds.map(d => ({ x: shortDate(d), y: dayScore(v, d) })), scored = scores.filter(s => s.y !== undefined).length
  const avg = average(v, from, now), prev = average(v, pf, pt), delta = avg !== undefined && prev !== undefined ? Math.round(avg - prev) : undefined
  const ins = insights(v, add(now, -89), now), areas = SCORED.map(a => ({ a, n: AREAS[a].n, c: AREAS[a].c, v: average(v, from, now, a), p: average(v, pf, pt, a) }))
  const best = [...areas].filter(a => a.v !== undefined).sort((a, b) => b.v! - a.v!)[0], worst = [...areas].filter(a => a.v !== undefined && a.p !== undefined).sort((a, b) => (a.v! - a.p!) - (b.v! - b.p!))[0]
  const logged = ds.filter(v.hasDay), sum = (f: (d: string) => number) => logged.reduce((s, d) => s + f(d), 0)
  const pr = logged.flatMap(d => PRAYERS.map(([k]) => v.day(d)[k])).filter(Boolean), tasks = of<Task>(v, 'task').filter(t => t.data.date >= from && t.data.date <= now)
  const wd = WD.map((name, i) => { const l = ds.filter(d => parse(d).getDay() === i).map(d => dayScore(v, d)).filter((x): x is number => x !== undefined); return { n: name, v: l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : undefined } }), top = Math.max(...wd.map(w => w.v ?? 0))
  const cal = range(add(now, -83 - parse(add(now, -83)).getDay()), now)
  if (!v.recs.some(r => r.kind === 'day')) return <div className="page"><header className="top"><div><h1>التحليلات</h1></div></header><Empty icon="insights" action={<button className="btn pri" onClick={() => go('today')}>سجّل أول يوم</button>}>التحليلات بتتبني من تسجيلك. بعد 3 أيام هتبدأ تشوف اتجاهك، وبعد أسبوعين هتظهر العلاقات بين نومك ومذاكرتك وطاقتك.</Empty></div>
  return <div className="page">
    <header className="top"><div><h1>{avg === undefined ? 'لسه مفيش درجة' : delta === undefined ? <>متوسطك <N>{Math.round(avg)}</N> من 100</> : delta > 1 ? <>طالع: <N>{Math.round(avg)}</N> بعد <N>{Math.round(prev!)}</N></> : delta < -1 ? <>نازل: <N>{Math.round(avg)}</N> بعد <N>{Math.round(prev!)}</N></> : <>ثابت عند <N>{Math.round(avg)}</N></>}</h1>
      <p>متوسط درجة اليوم في آخر <N>{n}</N> يوم{delta !== undefined && <>، مقارنة بالـ<N>{n}</N> يوم اللي قبلهم</>}. اتحسبت من <N>{scored}</N> يوم.</p></div>
      <Chips label="الفترة" value={n} options={[[7, 'أسبوع'], [30, 'شهر'], [90, '3 شهور']]} onPick={x => x && setN(x)} /></header>
    <div className="grid">
      <Card className="span2 flush" title="درجة كل يوم">{scored > 1 ? <Line label="درجة اليوم" data={scores} min={0} max={100} h={230} fmt={x => num(x, 0)} /> : <p className="muted">محتاجين يومين متسجلين على الأقل.</p>}</Card>
      <Card title="توازن الجوانب" side={<span className="muted">الخط المنقط: الفترة اللي قبلها</span>}><Radar items={areas} prev={areas.some(a => a.p !== undefined) ? areas.map(a => a.p) : undefined} />
        {best && <p>أقوى جانب <b>{best.n}</b>{worst && worst.v! < worst.p! - 2 && <>، وأكتر جانب نزل <b>{worst.n}</b> بـ<N>{Math.round(worst.p! - worst.v!)}</N> نقطة</>}.</p>}</Card>
      <Card title="نصايح من أرقامك">{ins.length ? ins.slice(0, 5).map(i => <article key={i.title} className={'ins ' + i.tone} style={{ ['--c' as string]: AREAS[i.area].c }}><h3>{i.title}</h3><p>{i.body}</p><small>من <N>{i.days}</N> يوم. نمط في بياناتك، مش سبب مؤكد.</small></article>)
        : <p className="muted">النصايح بتظهر لما يبقى فيه 8 أيام على الأقل للمقارنة. سجّل النوم والطاقة والمذاكرة كل يوم.</p>}</Card>
      <Card className="span2" title="الأرقام"><div className="stats">
        <div className="stat"><b><N>{num(sum(d => studyMin(v.day(d))) / 60)}</N></b><em>ساعة</em><span>مذاكرة</span></div><div className="stat"><b><N>{sum(d => +(v.day(d).gym === 'yes'))}</N></b><em>تمرينة</em><span>جيم</span></div>
        <div className="stat"><b><N>{pr.length ? Math.round(pr.filter(x => x === 'on').length / pr.length * 100) : '–'}</N></b><em>%</em><span>صلاة في وقتها</span></div><div className="stat"><b><N>{sum(d => v.day(d).quran?.length ?? 0)}</N></b><em>صفحة</em><span>قرآن</span></div>
        <div className="stat"><b><N>{tasks.filter(t => t.data.done).length}/{tasks.length}</N></b><span>تاسكات خلصت</span></div><div className="stat"><b><N>{num(sum(d => money(v, d).out), 0)}</N></b><em>ريال</em><span>مصروف</span></div>
        <div className="stat"><b><N>{num(logged.length ? sum(d => v.day(d).sleep ?? 0) / (logged.filter(d => v.day(d).sleep !== undefined).length || 1) : undefined)}</N></b><em>ساعة</em><span>متوسط النوم</span></div><div className="stat"><b><N>{logged.filter(d => v.day(d).closed).length}/{n}</N></b><span>أيام اتقفلت</span></div></div></Card>
      <Card title="أيام الأسبوع">{wd.some(w => w.v !== undefined) ? <Cols items={wd.map(w => ({ ...w, hot: w.v === top }))} max={100} /> : <p className="muted">لسه مفيش درجات كفاية.</p>}</Card>
      <Card title="آخر 12 أسبوع" side={<span className="muted">اضغط على يوم لفتحه</span>}><div className="heat">{WD.map(w => <small key={w}>{w[0]}</small>)}{cal.map(d => { const s = dayScore(v, d); return <button key={d} title={`${shortDate(d)}: ${s ?? 'من غير درجة'}`} aria-label={`${shortDate(d)}، ${s ?? 'من غير درجة'}`} style={s === undefined ? undefined : { background: `color-mix(in oklab, var(--emerald) ${Math.round(18 + s * 0.82)}%, var(--card2))` }} className={v.hasDay(d) && s === undefined ? 'part' : ''} onClick={() => { setDate(d); go('today') }} /> })}</div></Card>
      <Card className="span2" title="كل جانب لوحده">{areas.map(a => <div className="arow" key={a.a}><span><Icon n={a.a} s={18} />{a.n}</span><div className="bar" style={{ ['--c' as string]: a.c }}><i style={{ width: `${a.v ?? 0}%` }} /></div><b><N>{num(a.v, 0)}</N></b><small className={a.v !== undefined && a.p !== undefined && a.v < a.p - 1 ? 'bad' : 'muted'}>{a.v !== undefined && a.p !== undefined ? <N>{a.v >= a.p ? '+' : '−'}{Math.abs(Math.round(a.v - a.p))}</N> : ''}</small></div>)}
        <p className="note">الدرجة بتتحسب من اللي سجلته بس. الجانب اللي ما اتسجلش ملوش درجة، ومش بيتحسب صفر. واليوم محتاج 3 جوانب متسجلة عشان ياخد درجة.</p></Card>
    </div>
    <p className="muted center">أيام البيانات: <N>{diff(v.recs.filter(r => r.kind === 'day').map(r => r.id.slice(4)).sort()[0] ?? now, now) + 1}</N></p>
  </div>
}
export { areaScore }
