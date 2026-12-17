import type { ExLog, Session } from './types'
import { doneWork, isBuildUp, isFinished } from './program'

const clean = (n: number) => Math.round(n * 1000) / 1000
export const roundTo = (n: number, step: number) => clean(Math.round(n / step) * step)

/** Accepts "22.5" and "22,5". Returns null when it is not a usable number. */
export function parseDecimal(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^\d{0,4}(\.\d{0,3})?$/.test(t) || !/\d/.test(t)) return null
  return Number(t)
}

export interface LighterSet { weight: number; reps: number; label: string }

/** 10 very light, 5 at 50%, 3 at 75% of today's working weight. */
export function lighterSets(working: number | null, step: number): LighterSet[] {
  if (!working || working <= 0) return []
  const at = (f: number) => Math.min(working, Math.max(0, roundTo(working * f, step)))
  return [
    { weight: at(0.25), reps: 10, label: 'Very light' },
    { weight: at(0.5), reps: 5, label: '50%' },
    { weight: at(0.75), reps: 3, label: '75%' },
  ]
}

export interface PastLog { session: Session; log: ExLog }

/** Finished sessions holding this exercise, newest first. */
export function historyOf(sessions: Session[], exId: string, before?: Session): PastLog[] {
  const out: PastLog[] = []
  for (const session of sessions) {
    if (session.status !== 'done' || session.id === before?.id) continue
    if (before && (session.date > before.date || (session.date === before.date && session.startedAt > before.startedAt))) continue
    for (const log of session.exercises) if (log.exId === exId && doneWork(log).length) out.push({ session, log })
  }
  return out.sort((a, b) => b.session.date.localeCompare(a.session.date) || b.session.startedAt - a.session.startedAt)
}

/** Only a finished, unswapped exercise from a normal week can move a weight. */
const counts = ({ session, log }: PastLog) =>
  isFinished(log) && !log.swappedFrom && !isBuildUp(session.week) && !session.easy

const repsOf = (log: ExLog) => doneWork(log).map((s) => (log.unit === 'sec' ? s.secs : s.reps) ?? 0)
export const topWeight = (log: ExLog) => Math.max(0, ...doneWork(log).map((s) => s.weight ?? 0))
const hitTop = (log: ExLog) => repsOf(log).every((r) => r >= log.max)
const missed = (log: ExLog) => repsOf(log).some((r) => r < log.min)

/** About 5-10% less, on the weight grid, and always at least a little less. */
export function reduced(weight: number, step: number): number {
  const target = roundTo(weight * 0.925, step)
  const next = target < weight ? target : roundTo(weight - step, step)
  return next > 0 ? next : weight
}

export interface Suggestion {
  weight: number | null
  kind: 'up' | 'down' | 'same' | 'guide'
  reason: string
}

export interface SuggestContext {
  exercise: ExLog
  /** The session being trained. */
  session: Session
  sessions: Session[]
  step: number
  usual?: number
}

/** A suggestion only. The app never changes a weight by itself. */
export function suggestWeight({ exercise, session, sessions, step, usual }: SuggestContext): Suggestion {
  const past = historyOf(sessions, exercise.exId, session)
  const last = past[0]
  const lastWeight = last ? topWeight(last.log) || null : null

  if (session.week <= 2) {
    const [factor, label] = session.week <= 1 ? [0.65, '60-70%'] : [0.8, 'About 80%']
    if (usual) return { weight: Math.max(step, roundTo(usual * factor, step)), kind: 'guide', reason: `${label} of your usual ${usual} kg` }
    return {
      weight: lastWeight, kind: 'guide',
      reason: lastWeight ? `Last time's weight. Guide for this week: ${label.toLowerCase()} of your usual` : `${label} of your usual weight`,
    }
  }
  if (!last) return { weight: usual ?? null, kind: 'guide', reason: usual ? 'Your usual weight. First time here, so start easy' : 'First time here. Pick a weight that leaves 1-2 reps in the tank' }
  if (!lastWeight) return { weight: null, kind: 'same', reason: 'No added weight last time' }
  if (session.easy) return { weight: lastWeight, kind: 'same', reason: 'Easier week: same weight, one set less' }

  const judged = past.filter(counts)
  const recent = judged[0]
  if (!recent) return { weight: lastWeight, kind: 'same', reason: 'Build-up is over. Keep this, and go up only if it leaves 2 or more reps' }

  const base = topWeight(recent.log)
  if (judged.length >= 2 && missed(judged[0].log) && missed(judged[1].log) && base > 0) {
    const weight = reduced(base, step)
    if (weight < base && lastWeight >= base)
      return { weight, kind: 'down', reason: `Below ${recent.log.min}${recent.log.unit === 'sec' ? ' s' : ' reps'} two sessions in a row. A little less gets you back in range` }
  }
  if (session.day === 'fri') return { weight: lastWeight, kind: 'same', reason: 'Friday stays at about 70% effort. No increases today' }
  if (base > 0 && hitTop(recent.log)) {
    const weight = clean(base + step)
    if (weight > lastWeight) return { weight, kind: 'up', reason: `You hit ${recent.log.max}${recent.log.unit === 'sec' ? ' s' : ' reps'} in every set` }
  }
  return { weight: lastWeight, kind: 'same', reason: `Stay here until every set reaches ${recent.log.max}${recent.log.unit === 'sec' ? ' s' : ' reps'}` }
}
