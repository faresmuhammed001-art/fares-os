export type AreaId = 'faith' | 'work' | 'study' | 'gym' | 'health' | 'money' | 'people' | 'self'
export type Kind = 'goal' | 'task' | 'idea' | 'person' | 'day' | 'body' | 'std' | 'settings'
export type Rec<T = any> = { id: string; kind: Kind; data: T; t: Record<string, number>; u: number; del?: boolean; dirty?: boolean }

export type Level = 'year' | 'month' | 'week'
export type Source = 'tasks' | 'study' | 'gym' | 'quran' | 'prayer' | 'matched' | 'steps' | 'closed' | 'balance' | 'weight'
export type Goal = { title: string; area: AreaId; level: Level; parent?: string; start: string; end: string; unit: string; target: number; source: Source; base?: number; why?: string }
export type Task = { title: string; area: AreaId; date: string; time?: string; done?: number; goal?: string; amount?: number; diff?: 1 | 2 | 3; note?: string }
export type Idea = { text: string; created: number; audio?: string; state: 'inbox' | 'done' | 'archived' }
export type Person = { name: string; rel: string; every: number; last: string }
export type Std = { name: string; title: string; state: 0 | 1 | 2 | 3 }
export type Session = { id: string; topic: string; min: number; focus?: number; q?: number }
export type Entry = { id: string; a: number; n: string }
export type PrayerId = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type PState = 'on' | 'late' | 'miss'
export type Day = {
  sleep?: number; sleepQ?: number; energy?: number; mood?: number
  fajr?: PState; dhuhr?: PState; asr?: PState; maghrib?: PState; isha?: PState
  adhM?: boolean; adhE?: boolean; quran?: number[]
  workDay?: 'work' | 'off'; hours?: number; workRate?: number; workBest?: string; workNote?: string
  study?: Session[]
  gym?: 'yes' | 'rest'; gymType?: string; gymMin?: number; gymNote?: string; steps?: number; kcal?: number
  meals?: string[]; water?: number; foodQ?: number
  in?: Entry[]; out?: Entry[]; actual?: number; why?: string
  rating?: number; win?: string; better?: string; note?: string; closed?: number; hard?: boolean
}
export type Settings = {
  ready?: boolean; name: string; city: string; lat: number; lng: number; method: string
  wake: string; sleep: string; workStart: string; workEnd: string
  gymTarget: number; quranTarget: number; qpos: number; studyMin: number; workHours: number
  height?: number; startBalance: number; startDate?: string; examDate: string; examName: string
  theme: 'dark' | 'light'; notif: Record<string, boolean>
}
