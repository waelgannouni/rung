import { diffDays } from './dates'
import type { DayLog, ExLog, Session, SetLog } from './types'
import { doneWork } from './program'
import { historyOf } from './weights'

export interface Best { weight: number; amount: number; unit: 'reps' | 'sec'; assist: number | null; help: SetLog['help'] }

const HELP = { little: 0, some: 1, lots: 2 } as const

function toBest(log: ExLog, s: SetLog): Best {
  return {
    weight: s.weight ?? 0, amount: (log.unit === 'sec' ? s.secs : s.reps) ?? 0, unit: log.unit,
    assist: s.assist ?? null, help: s.help ?? null,
  }
}

/** Positive when a is better. Less help beats more, then more weight, then more reps or seconds. */
export function compareBest(a: Best, b: Best): number {
  if (a.help && b.help && a.help !== b.help) return HELP[b.help] - HELP[a.help]
  if (a.assist !== null && b.assist !== null && a.assist !== b.assist) return b.assist - a.assist
  return a.weight - b.weight || a.amount - b.amount
}

/** Best working set. Warm-up sets never count. */
export function bestSet(log: ExLog): Best | null {
  return doneWork(log).map((s) => toBest(log, s)).filter((b) => b.amount > 0)
    .reduce<Best | null>((m, b) => (!m || compareBest(b, m) > 0 ? b : m), null)
}

export function formatBest(b: Best): string {
  const amount = b.unit === 'sec' ? `${b.amount} s` : `${b.amount} ${b.amount === 1 ? 'rep' : 'reps'}`
  if (b.weight > 0) return `${b.weight} kg x ${b.amount}${b.unit === 'sec' ? ' s' : ''}`
  if (b.assist) return `${amount}, ${b.assist} kg help`
  if (b.help) return `${amount}, ${b.help === 'little' ? 'very little' : b.help === 'some' ? 'some' : 'a lot of'} help`
  return amount
}

export interface PersonalRecord { exId: string; name: string; best: Best; previous: Best }

/** Records beat an earlier best. A first log is a starting point, not a record. */
export function personalRecords(session: Session, sessions: Session[]): PersonalRecord[] {
  const out: PersonalRecord[] = []
  for (const log of session.exercises) {
    if (log.status === 'hurt' || log.skill?.mode === 'practice') continue
    const best = bestSet(log)
    if (!best) continue
    const previous = historyOf(sessions, log.exId, session).map((p) => bestSet(p.log))
      .reduce<Best | null>((m, b) => (b && (!m || compareBest(b, m) > 0) ? b : m), null)
    if (previous && compareBest(best, previous) > 0) out.push({ exId: log.exId, name: log.name, best, previous })
  }
  return out
}

export const workSetCount = (s: Session) => s.exercises.reduce((n, e) => n + doneWork(e).length, 0)

/** Body weight: the average of every weigh-in in the 7 days that end on each date. */
export function weekAverage(days: DayLog[]): { date: string; value: number; text: string }[] {
  const logs = days.filter((d) => d.bodyWeight).sort((a, b) => a.date.localeCompare(b.date))
  return logs.map((d) => {
    const near = logs.filter((x) => x.date <= d.date && diffDays(x.date, d.date) < 7)
    const value = Math.round((near.reduce((n, x) => n + x.bodyWeight!, 0) / near.length) * 10) / 10
    return { date: d.date, value, text: `${value} kg` }
  })
}
