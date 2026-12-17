import { addDays, dayKeyOf, diffDays, mondayOf, type DateStr } from './dates'
import type { AppData, DayLog, Running, ShinAnswers } from './types'
import { isFinished } from './program'
import { RUN_STEPS, RUN_WARMUP_MIN } from '../data/plan'

export const hasPain = (a: ShinAnswers) => a.walk || a.press || a.hop === true
/** Hopping is only asked when walking and pressing are pain-free. */
export const needsHopQuestion = (walk: boolean | null, press: boolean | null) => walk === false && press === false

const dayOf = (days: DayLog[], date: DateStr) => days.find((d) => d.date === date)

/** Days with calf and shin work this week. Monday's calf raises count as one. */
export function shinCareCount(data: AppData, date: DateStr): number {
  const mon = mondayOf(date)
  const dates = new Set(data.days.filter((d) => d.shinCare && mondayOf(d.date) === mon).map((d) => d.date))
  for (const s of data.sessions)
    if (mondayOf(s.date) === mon && s.exercises.some((e) => e.planId === 'calf-raise' && isFinished(e))) dates.add(s.date)
  return dates.size
}

/** Football is planned every Saturday unless it was skipped or swapped for rest. */
export function hasFootball(days: DayLog[], date: DateStr): boolean {
  const d = dayOf(days, date)
  if (dayKeyOf(date) !== 'sat') return false
  return !(d?.skipped || d?.sport === 'rest' || d?.sport === 'mobility')
}

/** Why a run is not a good idea on this date, or null when it fits. */
export function runBlocker(data: AppData, date: DateStr): string | null {
  const { days, meta } = data
  const day = dayOf(days, date)
  if (!meta.running.unlocked) return 'Running is locked until the three checks are pain-free.'
  if (day?.shin && hasPain(day.shin)) return 'You reported shin pain today. Rest instead.'
  if (day?.run) return 'Run logged today.'
  if (dayOf(days, addDays(date, -1))?.run || dayOf(days, addDays(date, 1))?.run) return 'Never run on back-to-back days.'
  if (hasFootball(days, date)) return 'Football is today.'
  if (hasFootball(days, addDays(date, 1))) return 'Football is tomorrow.'
  if (hasFootball(days, addDays(date, -1))) return 'Football was yesterday.'
  const mon = mondayOf(date)
  if (days.filter((d) => d.run && mondayOf(d.date) === mon).length >= 3) return '3 runs done this week. That is enough.'
  return null
}

/** Pain during a run, the next morning, or in a check: stop and go back one step. */
export const afterPain = (r: Running): Running => ({ unlocked: false, step: Math.max(1, r.step - 1), stepSince: null })

const runsOnStep = (data: AppData) => {
  const { step, stepSince } = data.meta.running
  return data.days.filter((d) => d.run && d.run.step === step && stepSince && d.date >= stepSince)
}

/** At least a week on the step, and every run and next morning pain-free. */
export function canStepUpRunning(data: AppData, date: DateStr): boolean {
  const r = data.meta.running
  if (!r.unlocked || r.step >= RUN_STEPS.length || !r.stepSince || diffDays(r.stepSince, date) < 7) return false
  const runs = runsOnStep(data)
  return runs.length > 0 && runs.every((d) => !d.run!.pain && d.run!.morningPain === false)
}

/** A past run still waiting for the next-morning answer. */
export const morningCheckDue = (days: DayLog[], date: DateStr) =>
  days.find((d) => d.run && !d.run.pain && d.run.morningPain === null && d.date < date) ?? null

export interface Phase { kind: 'walk' | 'jog'; secs: number; label: string }
export function runPhases(step: number): Phase[] {
  const s = RUN_STEPS[step - 1]
  const out: Phase[] = [{ kind: 'walk', secs: RUN_WARMUP_MIN * 60, label: 'Warm-up walk' }]
  for (let i = 1; i <= s.times; i++) {
    out.push({ kind: 'jog', secs: s.jog * 60, label: s.times > 1 ? `Jog ${i} of ${s.times}` : 'Jog' })
    if (s.walk) out.push({ kind: 'walk', secs: s.walk * 60, label: `Walk ${i} of ${s.times}` })
  }
  return out
}

/** Where an interval run is after some seconds. index === phases.length means finished. */
export function phaseAt(phases: Phase[], elapsed: number): { index: number; left: number } {
  let t = elapsed
  for (let i = 0; i < phases.length; i++) {
    if (t < phases[i].secs) return { index: i, left: phases[i].secs - t }
    t -= phases[i].secs
  }
  return { index: phases.length, left: 0 }
}

/** Minutes for the home bike. Grows 5 min per easy ride after two weeks, up to 30-35. */
export function bikeTarget(data: AppData, date: DateStr): [number, number] {
  const from = addDays(mondayOf(data.settings.startDate), 14)
  if (date < from) return [15, 20]
  const easy = data.days.filter((d) => d.bike?.feel === 'easy' && d.date >= addDays(from, -7) && d.date < date).length
  const extra = Math.min(3, easy) * 5
  return [15 + extra, 20 + extra]
}
