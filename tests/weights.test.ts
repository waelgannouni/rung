import { describe, expect, it } from 'vitest'
import { lighterSets, parseDecimal, reduced, suggestWeight, roundTo } from '../src/logic/weights'
import type { Session } from '../src/logic/types'
import { reps, session } from './helpers'

const squat = (week: number, sets: object[], patch = {}, easy = false) =>
  session(week, 'mon', { 'smith-squat': { sets, patch } }, { easy })

const ask = (week: number, past: Session[], o: { step?: number; usual?: number; easy?: boolean } = {}) => {
  const now = session(week, 'mon', {}, { easy: o.easy, status: 'active' })
  return suggestWeight({ exercise: now.exercises[0], session: now, sessions: [...past, now], step: o.step ?? 2.5, usual: o.usual })
}

describe('weight suggestions', () => {
  it('goes up one step when every set hits the top', () => {
    expect(ask(4, [squat(3, reps(60, 8, 8, 8))])).toMatchObject({ kind: 'up', weight: 62.5 })
    expect(ask(4, [squat(3, reps(60, 8, 8, 8))], { step: 1 }).weight).toBe(61)
  })
  it('stays when one set is short', () => {
    expect(ask(4, [squat(3, reps(60, 8, 8, 7))])).toMatchObject({ kind: 'same', weight: 60 })
  })
  it('goes down 5-10% only after two misses in a row', () => {
    expect(ask(4, [squat(3, reps(60, 6, 5, 5))]).kind).toBe('same')
    const s = ask(5, [squat(3, reps(60, 6, 5, 5)), squat(4, reps(60, 6, 6, 5))])
    expect(s).toMatchObject({ kind: 'down', weight: 55 })
    expect(ask(6, [squat(3, reps(60, 5, 5, 5)), squat(4, reps(60, 7, 7, 7)), squat(5, reps(60, 5, 5, 5))]).kind).toBe('same')
  })
  it('never judges weeks 1-2 or easier weeks', () => {
    expect(ask(3, [squat(2, reps(50, 8, 8, 8))])).toMatchObject({ kind: 'same', weight: 50 })
    expect(ask(3, [squat(1, reps(50, 4, 4)), squat(2, reps(50, 4, 4, 4))]).kind).toBe('same')
    expect(ask(7, [squat(6, reps(60, 8, 8), {}, true)]).kind).toBe('same')
    expect(ask(7, [squat(5, reps(60, 8, 8, 8)), squat(6, reps(60, 8, 8), {}, true)])).toMatchObject({ kind: 'up', weight: 62.5 })
  })
  it('keeps the weight in an easier week', () => {
    expect(ask(6, [squat(5, reps(60, 8, 8, 8))], { easy: true })).toMatchObject({ kind: 'same', weight: 60 })
  })
  it.each([
    ['unfinished', squat(3, reps(60, 8, 8))],
    ['skipped', squat(3, reps(60, 8, 8, 8), { status: 'skipped' })],
    ['hurt', squat(3, reps(60, 8, 8, 8), { status: 'hurt' })],
    ['swapped', squat(3, reps(60, 8, 8, 8), { swappedFrom: 'leg-press' })],
  ])('an exercise that was %s never triggers an increase', (_n, past) => {
    expect(ask(4, [past]).kind).toBe('same')
  })
  it('ignores a workout that is still open', () => {
    expect(ask(4, [{ ...squat(3, reps(60, 8, 8, 8)), status: 'active' }]).weight).toBeNull()
  })
  it('ignores warm-up sets', () => {
    const past = squat(3, [{ kind: 'warmup', weight: 100, reps: 10 }, ...reps(60, 8, 8, 8)])
    expect(ask(4, [past])).toMatchObject({ kind: 'up', weight: 62.5 })
  })
  it('never pushes on Friday', () => {
    const past = session(3, 'fri', { 'push-press': { sets: reps(20, 5, 5, 5) } })
    const now = session(4, 'fri', {}, { status: 'active' })
    expect(suggestWeight({ exercise: now.exercises[0], session: now, sessions: [past, now], step: 2.5 })).toMatchObject({ kind: 'same', weight: 20 })
  })
  it('guides weeks 1 and 2 from the usual weight', () => {
    expect(ask(1, [], { usual: 60 })).toMatchObject({ kind: 'guide', weight: 40 })
    expect(ask(2, [], { usual: 60 })).toMatchObject({ kind: 'guide', weight: 47.5 })
    expect(ask(1, []).weight).toBeNull()
  })
})

describe('weight math', () => {
  it('builds the lighter sets from the working weight', () => {
    expect(lighterSets(60, 2.5).map((s) => [s.weight, s.reps])).toEqual([[15, 10], [30, 5], [45, 3]])
    expect(lighterSets(62.5, 5).map((s) => s.weight)).toEqual([15, 30, 45])
    expect(lighterSets(22.5, 0.5).map((s) => s.weight)).toEqual([5.5, 11.5, 17])
  })
  it('never goes above the working weight or below zero', () => {
    for (const w of [1, 2, 4, 7.5]) for (const l of lighterSets(w, 5)) {
      expect(l.weight).toBeLessThanOrEqual(w)
      expect(l.weight).toBeGreaterThanOrEqual(0)
    }
    expect(lighterSets(null, 2.5)).toEqual([])
  })
  it('reads comma and dot', () => {
    expect(parseDecimal('22,5')).toBe(22.5)
    expect(parseDecimal('22.5')).toBe(22.5)
    expect(parseDecimal('7')).toBe(7)
    for (const bad of ['', ',', 'abc', '1.2.3', '-5', '1e5']) expect(parseDecimal(bad)).toBeNull()
  })
  it('rounds without float noise and always reduces', () => {
    expect(roundTo(0.1 + 0.2, 0.5)).toBe(0.5)
    expect(reduced(100, 2.5)).toBe(92.5)
    expect(reduced(10, 5)).toBe(5)
  })
})
