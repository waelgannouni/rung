import { DEFAULT_START, LADDERS, PLAN, isSkill, type DayKey, type PlanItem } from '../data/plan'
import { diffDays, mondayOf, type DateStr } from './dates'
import type { AppData, ExLog, Session, SetLog, Settings } from './types'

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export const defaultSettings = (): Settings => ({
  startDate: DEFAULT_START, step: 2.5, sound: true, theme: 'dark', rest: { big: 150, other: 75, abs: 60 },
})

export const emptyData = (): AppData => ({
  sessions: [],
  days: [],
  settings: defaultSettings(),
  meta: {
    ladders: { pullup: 1, dip: 1 },
    running: { unlocked: false, step: 1, stepSince: null },
    easyWeeks: {}, usual: {}, lastBackupAt: null, backupSnoozedAt: null,
  },
})

/** 1 is the Monday-Sunday week that holds the start date. 0 or less is before it. */
export function programWeek(date: DateStr, start: DateStr): number {
  return Math.floor(diffDays(mondayOf(start), mondayOf(date)) / 7) + 1
}

export const isBeforeStart = (date: DateStr, start: DateStr) => diffDays(start, date) < 0
export const isEasyCandidate = (week: number) => week > 0 && week % 6 === 0
/** Weeks 1 and 2 build back up and are never judged. */
export const isBuildUp = (week: number) => week <= 2

export function plannedSets(sets: number, week: number, easy: boolean): number {
  if (week <= 1) return 2
  if (week === 2) return Math.min(3, sets)
  return easy ? Math.max(1, sets - 1) : sets
}

export interface WeekGuide { load: string; effort: string }
export function weekGuide(week: number, easy: boolean, day?: DayKey): WeekGuide {
  const guide = guideFor(week, easy)
  return day === 'fri' && week > 2 ? { ...guide, effort: 'About 70% effort today' } : guide
}

function guideFor(week: number, easy: boolean): WeekGuide {
  if (week <= 1) return { load: '60-70% of your usual weights', effort: 'Stop 3-4 reps before failure' }
  if (week === 2) return { load: 'About 80% of your usual weights', effort: 'Stop 3-4 reps before failure' }
  if (easy) return { load: 'Same weights, one set less', effort: 'Easier week. Leave plenty in the tank' }
  return { load: 'Sets as written', effort: 'Stop 1-2 reps before failure' }
}

export function newSet(kind: SetLog['kind'] = 'work', from: Partial<SetLog> = {}): SetLog {
  return { weight: null, reps: null, secs: null, ...from, id: uid(), kind, done: false }
}

/** History id of a skill step. Each step has its own history. */
export const skillExId = (ladder: string, step: number) => `${ladder}-step-${step}`

export function buildExercise(item: PlanItem, week: number, easy: boolean, ladders: AppData['meta']['ladders']): ExLog {
  const planned = plannedSets(item.sets, week, easy)
  if (isSkill(item)) {
    const practice = item.mode === 'practice'
    const step = practice ? 1 : ladders[item.skill]
    const s = LADDERS[item.skill].steps[step - 1]
    return {
      uid: uid(), planId: item.id, exId: practice ? item.id : skillExId(item.skill, step),
      name: practice ? item.name : `${item.name}: ${s.name.toLowerCase()}`,
      tip: practice ? item.tip : `${s.how}. ${item.tip}`,
      load: 'bodyweight', unit: s.unit, min: s.min, max: s.max, planned, optionalSets: item.optionalSets,
      skill: { ladder: item.skill, mode: item.mode, step }, status: 'open',
      sets: Array.from({ length: planned }, () => newSet()),
    }
  }
  return {
    uid: uid(), planId: item.id, exId: item.id, name: item.name, tip: item.tip, load: item.load,
    unit: item.unit, min: item.min, max: item.max, per: item.per, total: item.total, big: item.big, abs: item.abs,
    heavyLegs: item.heavyLegs, planned, status: 'open',
    sets: Array.from({ length: planned }, () => newSet()),
  }
}

export interface SessionOptions {
  day: DayKey; slot: DateStr; date: DateStr; now: number; backfill?: boolean; heavyLegs?: boolean
}

export function buildSession(data: AppData, o: SessionOptions): Session {
  const week = programWeek(o.slot, data.settings.startDate)
  const easy = isEasyCandidate(week) && data.meta.easyWeeks[week] === true
  return {
    id: uid(), day: o.day, slot: o.slot, date: o.date, week, easy, heavyLegs: !!o.heavyLegs, status: 'active',
    startedAt: o.now, finishedAt: null, lastSetAt: null, backfill: o.backfill, pos: -1, warmup: [],
    exercises: PLAN[o.day].items.map((i) => buildExercise(i, week, easy, data.meta.ladders)),
    effort: null, note: '',
  }
}

export const doneWork = (e: ExLog) => e.sets.filter((s) => s.kind === 'work' && s.done)
/** Every planned set is ticked and nothing went wrong. */
export const isFinished = (e: ExLog) => e.status === 'open' && doneWork(e).length >= e.planned

/** Hidden by "Legs still heavy?". Anything already trained stays visible. */
export const isHidden = (s: Session, e: ExLog) => s.heavyLegs && !!e.heavyLegs && !e.sets.some((x) => x.done)
export const visible = (s: Session) => s.exercises.filter((e) => !isHidden(s, e))

export function isComplete(s: Session): boolean {
  return s.status === 'done' && visible(s).every((e) =>
    e.status === 'swapped' || isFinished(e) ||
    (e.status === 'hurt' && s.exercises.some((x) => x.swappedFrom === e.name && isFinished(x))))
}

export function restFor(e: ExLog, rest: Settings['rest']): number {
  return e.big ? rest.big : e.abs ? rest.abs : rest.other
}

export function targetText(e: Pick<ExLog, 'unit' | 'min' | 'max' | 'per' | 'total'>): string {
  const range = e.min === e.max ? `${e.min}` : `${e.min}-${e.max}`
  return range + (e.unit === 'sec' ? ' s' : '') + (e.per ? ` per ${e.per}` : '') + (e.total ? ' total' : '')
}

/** Duration in ms. A workout left open for hours ends at its last set. */
export function durationMs(s: Session): number | null {
  if (s.backfill || !s.finishedAt) return null
  const idle = s.lastSetAt ? s.finishedAt - s.lastSetAt : 0
  const end = idle > 60 * 60_000 && s.lastSetAt ? s.lastSetAt : s.finishedAt
  return Math.max(0, end - s.startedAt)
}

/** Rough length in minutes: 10 min warm-up, then work plus rest per set. */
export function estimateMinutes(s: Session, rest: Settings['rest']): number {
  const secs = visible(s).reduce((n, e) => n + e.planned * ((e.per ? 80 : 40) + restFor(e, rest)), 0)
  return Math.round((10 + secs / 60) / 5) * 5
}

export const workStarted = (s: Session) => s.exercises.some((e) => doneWork(e).length > 0)
