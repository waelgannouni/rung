import { describe, expect, it } from 'vitest'
import { emptyData } from '../src/logic/program'
import { afterPain, bikeTarget, canStepUpRunning, hasPain, needsHopQuestion, phaseAt, runBlocker, runPhases, shinCareCount } from '../src/logic/shins'
import { reps, session } from './helpers'

const unlocked = () => {
  const d = emptyData()
  d.meta.running = { unlocked: true, step: 1, stepSince: null }
  return d
}

describe('shins and running', () => {
  it('asks about hopping only after two clear answers', () => {
    expect(needsHopQuestion(false, false)).toBe(true)
    expect(needsHopQuestion(true, false)).toBe(false)
    expect(needsHopQuestion(false, null)).toBe(false)
    expect(hasPain({ walk: false, press: true, hop: null })).toBe(true)
    expect(hasPain({ walk: false, press: false, hop: false })).toBe(false)
  })
  it('keeps running locked until it is confirmed', () => {
    expect(runBlocker(emptyData(), '2026-12-22')).toMatch(/locked/)
    expect(runBlocker(unlocked(), '2026-12-22')).toBeNull()
  })
  it('keeps runs away from each other and from football', () => {
    const d = unlocked()
    d.days = [{ date: '2026-12-22', run: { step: 1, pain: false, morningPain: false } }]
    expect(runBlocker(d, '2026-12-21')).toMatch(/back-to-back/)
    expect(runBlocker(d, '2026-12-23')).toMatch(/back-to-back/)
    expect(runBlocker(d, '2026-12-24')).toBeNull()
    expect(runBlocker(d, '2026-12-25')).toMatch(/tomorrow/)
    expect(runBlocker(d, '2026-12-26')).toMatch(/today/)
    expect(runBlocker(d, '2026-12-27')).toMatch(/yesterday/)
    d.days.push({ date: '2026-12-26', sport: 'rest' })
    expect(runBlocker(d, '2026-12-27')).toBeNull()
  })
  it('moves up after a pain-free week and goes back after pain', () => {
    const d = unlocked()
    d.meta.running = { unlocked: true, step: 2, stepSince: '2027-01-04' }
    d.days = [{ date: '2027-01-04', run: { step: 2, pain: false, morningPain: false } }]
    expect(canStepUpRunning(d, '2027-01-10')).toBe(false)
    expect(canStepUpRunning(d, '2027-01-11')).toBe(true)
    d.days[0].run!.morningPain = null
    expect(canStepUpRunning(d, '2027-01-11')).toBe(false)
    expect(afterPain(d.meta.running)).toEqual({ unlocked: false, step: 1, stepSince: null })
  })
  it('follows the intervals by elapsed time', () => {
    const p = runPhases(1)
    expect(p).toHaveLength(17)
    expect(p.reduce((n, x) => n + x.secs, 0)).toBe(29 * 60)
    expect(phaseAt(p, 0)).toEqual({ index: 0, left: 300 })
    expect(phaseAt(p, 301)).toEqual({ index: 1, left: 59 })
    expect(phaseAt(p, 99999).index).toBe(17)
    expect(runPhases(5)).toHaveLength(2)
  })
  it('counts Monday calf raises as one shin care day', () => {
    const d = emptyData()
    d.sessions = [session(3, 'mon', { 'calf-raise': { sets: reps(0, 15, 15, 15) } })]
    d.days = [{ date: '2027-01-06', shinCare: true }]
    expect(shinCareCount(d, '2027-01-08')).toBe(2)
  })
  it('grows the bike ride only after two weeks of easy rides', () => {
    const d = emptyData()
    expect(bikeTarget(d, '2026-12-22')).toEqual([15, 20])
    d.days = ['2026-12-31', '2027-01-05', '2027-01-06', '2027-01-07'].map((date) => ({ date, bike: { feel: 'easy' as const } }))
    expect(bikeTarget(d, '2027-01-03')).toEqual([15, 20])
    expect(bikeTarget(d, '2027-01-05')).toEqual([20, 25])
    expect(bikeTarget(d, '2027-01-12')).toEqual([30, 35])
  })
})
