import { describe, expect, it } from 'vitest'
import { adjustRest, ago, clock, restState, startRest } from '../src/logic/timer'

describe('rest timer', () => {
  const t = startRest(150, 'Squat', 1_000_000)
  it('is right after any gap, because it only compares timestamps', () => {
    expect(restState(t, 1_000_000)).toMatchObject({ done: false, left: 150 })
    expect(restState(t, 1_090_000)).toMatchObject({ left: 60 })
    expect(restState(t, 1_000_000 + 330_000)).toMatchObject({ done: true, overdue: 180 })
  })
  it('adds and removes time', () => {
    expect(restState(adjustRest(t, 15, 1_000_000), 1_000_000).left).toBe(165)
    expect(restState(adjustRest(t, -15, 1_000_000), 1_000_000).left).toBe(135)
    expect(restState(adjustRest(t, -15, 1_145_000), 1_145_000).done).toBe(true)
    expect(restState(adjustRest(t, 15, 1_200_000), 1_200_000).left).toBe(15)
  })
  it('formats', () => {
    expect([clock(0), clock(75), clock(3700)]).toEqual(['0:00', '1:15', '1:01:40'])
    expect([ago(5), ago(200), ago(7300)]).toEqual(['5 s ago', '3 min ago', '2 h ago'])
  })
})
