import { describe, expect, it } from 'vitest'
import { emptyData } from '../src/logic/program'
import { earnedStepUps, pendingStepUp } from '../src/logic/skills'
import type { SetLog } from '../src/logic/types'
import { session } from './helpers'

const times = (n: number, s: Partial<SetLog>) => Array.from({ length: n }, () => ({ ...s }))
function run(day: 'wed' | 'tue' | 'mon' | 'thu', planId: string, step: number, sets: Partial<SetLog>[], week = 3, patch = {}) {
  const data = emptyData()
  data.meta.ladders = { pullup: step, dip: step }
  return earnedStepUps(session(week, day, { [planId]: { sets, patch } }, { data }), data.meta.ladders)
}
const pull = (step: number, sets: Partial<SetLog>[], week = 3, patch = {}) => run('wed', 'pullup-main', step, sets, week, patch)
const dip = (step: number, sets: Partial<SetLog>[], week = 3) => run('tue', 'dip-main', step, sets, week)

describe('skill step tests', () => {
  it('pull-ups', () => {
    expect(pull(1, times(4, { secs: 30 }))).toEqual([{ ladder: 'pullup', from: 1, to: 2 }])
    expect(pull(1, [...times(3, { secs: 30 }), { secs: 29 }])).toEqual([])
    expect(pull(2, times(4, { reps: 5, lowering: 5 }))).toHaveLength(1)
    expect(pull(2, times(4, { reps: 5, lowering: 4 }))).toEqual([])
    expect(pull(3, times(4, { reps: 8, help: 'little' }))).toHaveLength(1)
    expect(pull(3, times(4, { reps: 8, help: 'some' }))).toEqual([])
    expect(pull(3, times(4, { reps: 8 }))).toEqual([])
    expect(pull(4, times(4, { reps: 10 }))).toEqual([])
  })
  it('dips', () => {
    expect(dip(1, times(3, { secs: 30 }))).toEqual([{ ladder: 'dip', from: 1, to: 2 }])
    expect(dip(2, times(3, { reps: 8, help: 'little' }))).toHaveLength(1)
    expect(dip(3, times(3, { reps: 5, lowering: 5 }))).toHaveLength(1)
    expect(dip(3, times(3, { reps: 4, lowering: 5 }))).toEqual([])
  })
  it('needs the full number of sets even when week 1 plans two', () => {
    expect(pull(1, times(2, { secs: 35 }), 1)).toEqual([])
    expect(pull(1, times(4, { secs: 30 }), 1)).toHaveLength(1)
  })
  it('never counts practice days', () => {
    expect(run('mon', 'pullup-practice', 1, times(4, { secs: 40 }))).toEqual([])
    expect(run('thu', 'dip-practice', 1, times(3, { secs: 40 }))).toEqual([])
  })
  it('never counts unfinished work', () => {
    expect(pull(1, [...times(3, { secs: 30 }), { secs: 30, done: false }])).toEqual([])
    for (const status of ['skipped', 'hurt', 'swapped']) expect(pull(1, times(4, { secs: 30 }), 3, { status })).toEqual([])
    const data = emptyData()
    const open = session(3, 'wed', { 'pullup-main': { sets: times(4, { secs: 30 }) } }, { status: 'active' })
    expect(earnedStepUps(open, data.meta.ladders)).toEqual([])
    expect(pendingStepUp('pullup', [open], data.meta.ladders)).toBeNull()
  })
  it('never counts warm-up sets', () => {
    expect(pull(1, [...times(3, { secs: 30 }), { secs: 30, kind: 'warmup' }])).toEqual([])
  })
  it('only offers a step from the current one', () => {
    const s = session(3, 'wed', { 'pullup-main': { sets: times(4, { secs: 30 }) } })
    expect(pendingStepUp('pullup', [s], { pullup: 1, dip: 1 })).toMatchObject({ to: 2 })
    expect(pendingStepUp('pullup', [s], { pullup: 2, dip: 1 })).toBeNull()
  })
})
