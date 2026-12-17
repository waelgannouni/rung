import { afterEach, describe, expect, it } from 'vitest'
import { addDays, dayKeyOf, diffDays, isDateStr, mondayOf, toDateStr, today } from '../src/logic/dates'

describe('dates in Africa/Tunis', () => {
  const zone = process.env.TZ
  afterEach(() => { process.env.TZ = zone })

  it('runs these tests in Tunis time', () => {
    expect(new Date('2026-12-21T00:00:00Z').getTimezoneOffset()).toBe(-60)
  })
  it('uses the local day around midnight', () => {
    // 23:30 UTC on Sunday is already 00:30 on Monday in Tunis.
    expect(today(Date.parse('2026-12-20T23:30:00Z'))).toBe('2026-12-21')
    expect(today(Date.parse('2026-12-20T22:59:00Z'))).toBe('2026-12-20')
    expect(dayKeyOf(today(Date.parse('2026-12-20T23:30:00Z')))).toBe('mon')
  })
  it('follows the phone when it travels', () => {
    process.env.TZ = 'America/New_York'
    expect(toDateStr(new Date('2026-12-21T03:00:00Z'))).toBe('2026-12-20')
    process.env.TZ = 'Asia/Tokyo'
    expect(toDateStr(new Date('2026-12-20T16:00:00Z'))).toBe('2026-12-21')
  })
  it('day math is exact across clock changes and years', () => {
    process.env.TZ = 'Europe/Paris'
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28')
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29')
    expect(diffDays('2027-03-01', '2027-04-01')).toBe(31)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(mondayOf('2027-01-03')).toBe('2026-12-28')
  })
  it('rejects impossible dates', () => {
    expect(isDateStr('2026-12-21')).toBe(true)
    for (const bad of ['2026-02-30', '2026-13-01', '21-12-2026', 5, null]) expect(isDateStr(bad)).toBe(false)
  })
})
