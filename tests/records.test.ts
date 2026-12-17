import { describe, expect, it } from 'vitest'
import { bestSet, personalRecords, workSetCount } from '../src/logic/records'
import { historyOf } from '../src/logic/weights'
import { reps, session } from './helpers'

const squat = (week: number, sets: object[], patch = {}) => session(week, 'mon', { 'smith-squat': { sets, patch } })

describe('records', () => {
  it('finds heavier sets and more reps at the same weight', () => {
    const old = squat(3, reps(60, 8, 8, 7))
    expect(personalRecords(squat(4, reps(62.5, 6, 6, 6)), [old])).toHaveLength(1)
    expect(personalRecords(squat(4, reps(60, 9)), [old])).toHaveLength(1)
    expect(personalRecords(squat(4, reps(60, 8)), [old])).toHaveLength(0)
  })
  it('a first log is not a record', () => {
    expect(personalRecords(squat(3, reps(60, 8)), [])).toEqual([])
  })
  it('leaves warm-up sets out of everything', () => {
    const warm = { kind: 'warmup', weight: 200, reps: 10 }
    const s = squat(4, [warm, ...reps(60, 8, 8)])
    expect(bestSet(s.exercises[0])).toMatchObject({ weight: 60, amount: 8 })
    expect(workSetCount(s)).toBe(2)
    expect(personalRecords(s, [squat(3, reps(60, 8))])).toEqual([])
    expect(historyOf([squat(3, [warm])], 'smith-squat')).toEqual([])
  })
  it('counts less help as better', () => {
    const a = session(3, 'wed', { 'pullup-main': { sets: [{ secs: 30, help: 'some' }], patch: { exId: 'x' } } })
    const b = session(4, 'wed', { 'pullup-main': { sets: [{ secs: 20, help: 'little' }], patch: { exId: 'x' } } })
    expect(personalRecords(b, [a])).toHaveLength(1)
  })
})
