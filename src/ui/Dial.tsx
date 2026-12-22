import { AREAS, PRAYERS, at, prayerTimes, type View } from '../lib/logic.ts'
import type { Rec, Task } from '../lib/types.ts'
/** The day as a 24-hour sundial: noon on top, midnight at the bottom. */
const C = 200
const ang = (d: Date) => ((d.getHours() + d.getMinutes() / 60) / 24) * 360 + 180
const xy = (a: number, r: number): [number, number] => [C + Math.sin((a * Math.PI) / 180) * r, C - Math.cos((a * Math.PI) / 180) * r]
const arc = (a: number, b: number, r: number) => { const e = b < a ? b + 360 : b, [x1, y1] = xy(a, r), [x2, y2] = xy(e, r); return `M${x1} ${y1}A${r} ${r} 0 ${e - a > 180 ? 1 : 0} 1 ${x2} ${y2}` }
export function Dial({ v, date, now, score, tasks, onPrayer, onTask }: { v: View; date: string; now: Date; score?: number; tasks: Rec<Task>[]; onPrayer: (k: string) => void; onTask: (id: string) => void }) {
  const t = prayerTimes(v.settings, date), d = v.day(date), n = ang(now), wake = ang(at(date, v.settings.wake)), night = now < t.fajr || now > t.maghrib
  const [nx, ny] = xy(n, 158), clock = (x: Date) => x.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/ ?[AP]M/, '')
  const next = PRAYERS.map(([k, name]) => ({ name, at: t[k] })).find(p => p.at > now), left = next ? Math.round((next.at.getTime() - now.getTime()) / 6e4) : 0
  return <div className="dial"><svg viewBox="-36 -22 472 444" role="group" aria-label="ساعة اليوم">
    <defs><radialGradient id="glow"><stop offset="0" stopColor="var(--gold)" stopOpacity=".55" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></radialGradient>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--sky1)" /><stop offset=".55" stopColor="var(--sky2)" /><stop offset="1" stopColor="var(--sky3)" /></linearGradient></defs>
    <circle cx={C} cy={C} r="158" fill="none" stroke="url(#sky)" strokeWidth="30" />
    <path d={arc(ang(t.isha), ang(t.fajr), 158)} stroke="var(--nightarc)" strokeWidth="30" fill="none" />
    {Array.from({ length: 96 }, (_, i) => { const big = i % 12 === 0, a = i * 3.75, [x1, y1] = xy(a, 184), [x2, y2] = xy(a, big ? 177 : 181); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={big ? 'tick big' : 'tick'} /> })}
    <path d={arc(wake, n, 134)} className="gone" />
    {tasks.filter(k => k.data.time).map(k => { const [x, y] = xy(ang(at(date, k.data.time!)), 118); return <g key={k.id} role="button" tabIndex={0} aria-label={k.data.title} onClick={() => onTask(k.id)} onKeyDown={e => e.key === 'Enter' && onTask(k.id)} className="bead"><circle cx={x} cy={y} r="17" fill="transparent" /><circle cx={x} cy={y} r="7" fill={k.data.done ? AREAS[k.data.area].c : 'var(--card)'} stroke={AREAS[k.data.area].c} strokeWidth="3" /></g> })}
    {PRAYERS.map(([k, name]) => { const a = ang(t[k]), [x, y] = xy(a, 158), s = d[k]; return <g key={k} role="button" tabIndex={0} className={'pray ' + (s ?? '')} aria-label={`${name}، ${s === 'on' ? 'في الوقت' : s === 'late' ? 'متأخرة' : s === 'miss' ? 'لم تتم' : 'لم تتسجل'}`} onClick={() => onPrayer(k)} onKeyDown={e => e.key === 'Enter' && onPrayer(k)}>
      <circle cx={x} cy={y} r="22" fill="transparent" /><text x={xy(a, 203)[0]} y={xy(a, 203)[1] + 5} textAnchor="middle" className="pl">{name}</text><circle cx={x} cy={y} r="13" className="b" />{s && <path d={s === 'miss' ? `M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8` : `M${x - 5} ${y}l3.500 4 6.500-7.500`} className="k" />}</g> })}
    <circle cx={nx} cy={ny} r="44" fill="url(#glow)" pointerEvents="none" /><circle cx={nx} cy={ny} r="10" fill={night ? '#e9f0f4' : 'var(--gold)'} stroke="var(--card)" strokeWidth="3" pointerEvents="none" />
  </svg>
    <div className="core"><small>{next ? `${next.name} ${clock(next.at)}` : 'العشاء عدّت'}</small><strong>{clock(now)}</strong><span>{next ? `باقي ${left >= 60 ? `${Math.floor(left / 60)} س ` : ''}${left % 60} د` : 'الفجر بكرة'}</span>{score !== undefined && <em>درجة اليوم <b>{score}</b></em>}</div>
  </div>
}
