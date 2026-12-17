import { describe, expect, it } from 'vitest'
import { PLAN, isSkill, DAY_KEYS, LADDERS } from '../src/data/plan'
import { buildSession, durationMs, emptyData, isBeforeStart, isComplete, isFinished, plannedSets, programWeek, restFor, visible } from '../src/logic/program'
import { START, reps, session } from './helpers'

describe('program week', () => {
  it('runs Monday to Sunday from the start date', () => {
    expect(programWeek('2026-12-21', START)).toBe(1)
    expect(programWeek('2026-12-27', START)).toBe(1)
    expect(programWeek('2026-12-28', START)).toBe(2)
    expect(programWeek('2027-01-04', START)).toBe(3)
    expect(programWeek('2026-12-20', START)).toBe(0)
  })
  it('counts the whole week when the start is not a Monday', () => {
    expect(programWeek('2026-12-21', '2026-12-23')).toBe(1)
    expect(programWeek('2026-12-28', '2026-12-23')).toBe(2)
    expect(isBeforeStart('2026-12-22', '2026-12-23')).toBe(true)
    expect(isBeforeStart('2026-12-23', '2026-12-23')).toBe(false)
  })
})

describe('set rules', () => {
  it('week 1 is 2 sets, week 2 is up to 3, week 3 as written', () => {
    expect([2, 3, 4].map((n) => plannedSets(n, 1, false))).toEqual([2, 2, 2])
    expect([2, 3, 4].map((n) => plannedSets(n, 2, false))).toEqual([2, 3, 3])
    expect([2, 3, 4].map((n) => plannedSets(n, 3, false))).toEqual([2, 3, 4])
  })
  it('an easier week drops one set but keeps at least one', () => {
    expect([1, 2, 3, 4].map((n) => plannedSets(n, 6, true))).toEqual([1, 1, 2, 3])
    expect(plannedSets(3, 6, false)).toBe(3)
  })
  it('only goes easier in week 6, 12, 18 after accepting', () => {
    const data = emptyData()
    const build = (slot: string) => buildSession(data, { day: 'mon', slot, date: slot, now: 0 })
    expect(build('2027-01-25').exercises[0].planned).toBe(3)
    data.meta.easyWeeks[6] = true
    expect(build('2027-01-25').exercises[0].planned).toBe(2)
    data.meta.easyWeeks[7] = true
    expect(build('2027-02-01').exercises[0].planned).toBe(3)
  })
  it('uses the rest times by type', () => {
    const { rest } = emptyData().settings
    const ex = session(3, 'mon', {}).exercises
    expect(restFor(ex[0], rest)).toBe(150)
    expect(restFor(ex[1], rest)).toBe(75)
    expect(restFor(ex[6], rest)).toBe(60)
  })
})

describe('sessions', () => {
  it('"Legs still heavy?" hides swings and deadlift, unless already trained', () => {
    const s = session(3, 'fri', {})
    s.heavyLegs = true
    expect(visible(s).map((e) => e.planId)).not.toContain('db-swing')
    expect(visible(s)).toHaveLength(7)
    s.exercises[1].sets[0].done = true
    expect(visible(s).map((e) => e.planId)).toContain('db-swing')
  })
  it('is only complete when every set is done', () => {
    const s = session(3, 'mon', {})
    expect(isComplete(s)).toBe(false)
    s.exercises.forEach((e) => e.sets.forEach((x) => (x.done = true)))
    expect(isComplete(s)).toBe(true)
    s.exercises[2].status = 'skipped'
    expect(isComplete(s)).toBe(false)
  })
  it('a workout left open ends at its last set', () => {
    const s = session(3, 'mon', {})
    s.lastSetAt = s.startedAt + 50 * 60_000
    s.finishedAt = s.startedAt + 10 * 3_600_000
    expect(durationMs(s)).toBe(50 * 60_000)
  })
  it('warm-up sets do not finish an exercise', () => {
    const s = session(3, 'mon', { 'smith-squat': { sets: reps(40, 8, 8, 8).map((x) => ({ ...x, kind: 'warmup' as const })) } })
    expect(isFinished(s.exercises[0])).toBe(false)
  })
})

describe('plan', () => {
  it('has the sessions as written', () => {
    expect(DAY_KEYS.map((d) => PLAN[d].items.length)).toEqual([8, 6, 6, 6, 9, 0, 0])
    expect(PLAN.wed.items.map((i) => i.sets)).toEqual([4, 3, 2, 3, 2, 3])
  })
  it('gives every exercise one or two swaps and only equipment in the gym', () => {
    const banned = /kettlebell|\bball\b|box jump|treadmill|rower|elliptical|lateral raise machine/i
    for (const d of DAY_KEYS) for (const i of PLAN[d].items) {
      const swaps = isSkill(i) ? LADDERS[i.skill].swaps : i.swaps
      expect(swaps.length, i.id).toBeGreaterThan(0)
      expect(swaps.length, i.id).toBeLessThan(3)
      for (const s of swaps) expect(`${s.name} ${s.tip}`).not.toMatch(banned)
    }
  })
  it('never offers a swap that is already in the same session', () => {
    for (const d of DAY_KEYS) {
      const ids = new Set(PLAN[d].items.map((i) => i.id))
      for (const i of PLAN[d].items) if (!isSkill(i)) for (const s of i.swaps) expect(ids.has(s.id), `${d} ${s.id}`).toBe(false)
    }
  })
})
