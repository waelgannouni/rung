import { DAY_KEYS, type DayKey } from '../data/plan'

/** A calendar date in the phone's own timezone, "YYYY-MM-DD". Never a timestamp. */
export type DateStr = string

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateStr(d: Date): DateStr {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const today = (now: number = Date.now()): DateStr => toDateStr(new Date(now))

/** Whole-day arithmetic runs in UTC so clock changes can never shift a date. */
const utc = (s: DateStr) => {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export function addDays(s: DateStr, n: number): DateStr {
  return new Date(utc(s) + n * 86_400_000).toISOString().slice(0, 10)
}

export const diffDays = (from: DateStr, to: DateStr) => Math.round((utc(to) - utc(from)) / 86_400_000)

/** 0 = Monday ... 6 = Sunday */
export const weekdayIndex = (s: DateStr) => (new Date(utc(s)).getUTCDay() + 6) % 7
export const dayKeyOf = (s: DateStr): DayKey => DAY_KEYS[weekdayIndex(s)]
export const mondayOf = (s: DateStr) => addDays(s, -weekdayIndex(s))

export function isDateStr(v: unknown): v is DateStr {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const t = utc(v)
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function shortDate(s: DateStr): string {
  const [, m, d] = s.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}
export const longDate = (s: DateStr) => `${shortDate(s)} ${s.slice(0, 4)}`
