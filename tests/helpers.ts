import { emptyData, buildSession, newSet } from '../src/logic/program'
import { PLAN, type DayKey } from '../src/data/plan'
import { addDays, dayKeyOf } from '../src/logic/dates'
import type { AppData, ExLog, Session, SetLog } from '../src/logic/types'

export const START = '2026-12-21'

/** A finished session in a program week. Sets are filled per exercise id. */
export function session(
  week: number, day: DayKey,
  fill: Record<string, { sets: Partial<SetLog>[]; patch?: Partial<ExLog> }>,
  opts: { easy?: boolean; data?: AppData; status?: Session['status'] } = {},
): Session {
  const data = opts.data ?? emptyData()
  if (opts.easy) data.meta.easyWeeks[week] = true
  let slot = addDays(START, (week - 1) * 7)
  while (dayKeyOf(slot) !== day) slot = addDays(slot, 1)
  const s = buildSession(data, { day, slot, date: slot, now: Date.parse(`${slot}T17:00:00Z`) })
  s.status = opts.status ?? 'done'
  s.finishedAt = s.startedAt + 3_600_000
  s.exercises = s.exercises.map((e) => {
    const f = fill[e.planId]
    return f ? { ...e, sets: f.sets.map((x) => ({ ...newSet('work', x), done: true, ...x })), ...f.patch } : e
  })
  return s
}

export const reps = (weight: number, ...r: number[]) => r.map((n) => ({ weight, reps: n }))
export const planOf = (d: DayKey) => PLAN[d]
