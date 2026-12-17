import { DAY_KEYS } from '../data/plan'
import { isDateStr } from '../logic/dates'
import { emptyData } from '../logic/program'
import type { AppData, DayLog, ExLog, Session, SetLog } from '../logic/types'

/**
 * Bump this when stored data changes shape, and add a step to MIGRATIONS.
 * The same steps run for the on-device database and for imported backups.
 */
export const SCHEMA_VERSION = 2

type Raw = Record<string, any>

/** MIGRATIONS[n] turns version n into version n + 1. */
const MIGRATIONS: Record<number, (d: Raw) => Raw> = {
  // v2: a ride stores how it felt, and running has its own progress.
  1: (d) => ({
    ...d,
    days: (d.days ?? []).map(({ rode, ...day }: Raw) => (rode ? { ...day, bike: { feel: 'ok' } } : day)),
    meta: { ...d.meta, running: d.meta?.running ?? { unlocked: false, step: 1, stepSince: null } },
  }),
}

export function migrateData(data: Raw, from: number): Raw {
  let d = data
  for (let v = from; v < SCHEMA_VERSION; v++) {
    const step = MIGRATIONS[v]
    if (!step) throw new BackupError(`No upgrade path from version ${v}.`)
    d = step(d)
  }
  return d
}

export class BackupError extends Error {}

const fail = (what: string): never => { throw new BackupError(`This file has a problem: ${what}.`) }
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const obj = (v: unknown, what: string): Raw => (isObj(v) ? v : fail(what))
const arr = (v: unknown, what: string): any[] => (Array.isArray(v) ? v : fail(what))
const num = (v: unknown, what: string, min = 0, max = 1e15): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fail(what)
const numOrNull = (v: unknown, what: string, max = 1e15) => (v === null || v === undefined ? null : num(v, what, 0, max))
const str = (v: unknown, what: string, max = 2000): string => (typeof v === 'string' && v.length <= max ? v : fail(what))
const oneOf = <T,>(v: unknown, list: readonly T[], what: string): T => (list.includes(v as T) ? (v as T) : fail(what))
const bool = (v: unknown) => v === true
const date = (v: unknown, what: string) => (isDateStr(v) ? v : fail(what))

function cleanSet(v: unknown): SetLog {
  const s = obj(v, 'a set is damaged')
  return {
    id: str(s.id, 'a set has no id'), kind: oneOf(s.kind, ['warmup', 'work'] as const, 'unknown set type'),
    weight: numOrNull(s.weight, 'a weight is not a number', 9999), reps: numOrNull(s.reps, 'reps are not a number', 9999),
    secs: numOrNull(s.secs, 'a hold time is not a number', 99999), lowering: numOrNull(s.lowering, 'a lowering time is not a number', 999),
    help: s.help == null ? null : oneOf(s.help, ['little', 'some', 'lots'] as const, 'unknown help level'),
    assist: numOrNull(s.assist, 'assistance is not a number', 9999), done: bool(s.done),
  }
}

function cleanExercise(v: unknown): ExLog {
  const e = obj(v, 'an exercise is damaged')
  let skill: ExLog['skill']
  if (e.skill != null) {
    const k = obj(e.skill, 'a skill is damaged')
    skill = { ladder: oneOf(k.ladder, ['pullup', 'dip'] as const, 'unknown skill'), mode: oneOf(k.mode, ['main', 'practice'] as const, 'unknown skill mode'), step: num(k.step, 'a skill step is wrong', 1, 4) }
  }
  return {
    uid: str(e.uid, 'an exercise has no id'), planId: str(e.planId, 'an exercise has no plan id'), exId: str(e.exId, 'an exercise has no id'),
    name: str(e.name, 'an exercise has no name'), tip: str(e.tip ?? '', 'a tip is damaged'), load: oneOf(e.load, ['weight', 'bodyweight'] as const, 'unknown load'),
    unit: oneOf(e.unit, ['reps', 'sec'] as const, 'unknown unit'), min: num(e.min, 'a target is wrong'), max: num(e.max, 'a target is wrong'),
    per: e.per == null ? undefined : oneOf(e.per, ['leg', 'side', 'arm'] as const, 'unknown side'),
    total: bool(e.total), big: bool(e.big), abs: bool(e.abs), heavyLegs: bool(e.heavyLegs),
    planned: num(e.planned, 'planned sets are wrong', 0, 99), optionalSets: e.optionalSets == null ? undefined : num(e.optionalSets, 'optional sets are wrong', 0, 99),
    skill, swappedFrom: e.swappedFrom == null ? undefined : str(e.swappedFrom, 'a swap is damaged'),
    status: oneOf(e.status, ['open', 'skipped', 'hurt', 'swapped'] as const, 'unknown exercise status'),
    hurtWhere: e.hurtWhere == null ? undefined : str(e.hurtWhere, 'a pain note is damaged'), note: e.note == null ? undefined : str(e.note, 'a note is damaged', 20000),
    sets: arr(e.sets, 'sets are missing').map(cleanSet),
  }
}

function cleanSession(v: unknown): Session {
  const s = obj(v, 'a workout is damaged')
  const exercises = arr(s.exercises, 'a workout has no exercises').map(cleanExercise)
  return {
    id: str(s.id, 'a workout has no id'), day: oneOf(s.day, DAY_KEYS, 'unknown day'), slot: date(s.slot, 'a workout has a wrong date'),
    date: date(s.date, 'a workout has a wrong date'), week: num(s.week, 'a week number is wrong', -9999, 9999), easy: bool(s.easy), heavyLegs: bool(s.heavyLegs),
    status: oneOf(s.status, ['active', 'done'] as const, 'unknown workout status'), startedAt: num(s.startedAt, 'a start time is wrong'),
    finishedAt: numOrNull(s.finishedAt, 'an end time is wrong'), lastSetAt: numOrNull(s.lastSetAt, 'a set time is wrong'), backfill: bool(s.backfill),
    pos: Math.min(exercises.length, num(s.pos, 'a position is wrong', -1, 999)), warmup: arr(s.warmup ?? [], 'the warm-up is damaged').map((x) => str(x, 'the warm-up is damaged')),
    exercises, effort: s.effort == null ? null : num(s.effort, 'an effort rating is wrong', 1, 5), note: str(s.note ?? '', 'a note is damaged', 20000),
  }
}

function cleanDay(v: unknown): DayLog {
  const d = obj(v, 'a day is damaged')
  const out: DayLog = { date: date(d.date, 'a day has a wrong date') }
  if (d.skipped) out.skipped = true
  if (d.shinCare) out.shinCare = true
  if (d.bike != null) out.bike = { feel: oneOf(obj(d.bike, 'a ride is damaged').feel, ['easy', 'ok', 'hard'] as const, 'a ride is damaged') }
  if (d.sport != null) out.sport = oneOf(d.sport, ['played', 'rest', 'mobility'] as const, 'a sport day is damaged')
  if (d.bodyWeight != null) out.bodyWeight = num(d.bodyWeight, 'a body weight is wrong', 1, 999)
  if (d.shin != null) {
    const s = obj(d.shin, 'a shin check is damaged')
    out.shin = { walk: bool(s.walk), press: bool(s.press), hop: s.hop == null ? null : bool(s.hop) }
  }
  if (d.run != null) {
    const r = obj(d.run, 'a run is damaged')
    out.run = { step: num(r.step, 'a run step is wrong', 1, 5), pain: bool(r.pain), morningPain: r.morningPain == null ? null : bool(r.morningPain) }
  }
  return out
}

const numberMap = (v: unknown, what: string) =>
  Object.fromEntries(Object.entries(obj(v ?? {}, what)).map(([k, x]) => [k, num(x, what, 0, 9999)]))

const unique = <T,>(list: T[], key: (t: T) => string, what: string) =>
  new Set(list.map(key)).size === list.length ? list : fail(what)

/** Checks every field and returns a clean copy. Throws BackupError with a readable reason. */
export function validateData(raw: unknown): AppData {
  const d = obj(raw, 'it holds no training data')
  const base = emptyData()
  const s = obj(d.settings, 'settings are missing')
  const m = obj(d.meta, 'progress is missing')
  const rest = obj(s.rest, 'rest times are missing')
  const ladders = obj(m.ladders, 'skill steps are missing')
  const running = obj(m.running, 'running progress is missing')
  const sessions = unique(arr(d.sessions, 'workouts are missing').map(cleanSession), (x) => x.id, 'a workout appears twice')
  if (sessions.filter((x) => x.status === 'active').length > 1) fail('more than one workout is in progress')
  return {
    sessions,
    days: unique(arr(d.days, 'days are missing').map(cleanDay), (x) => x.date, 'a day appears twice'),
    settings: {
      startDate: date(s.startDate, 'the start date is wrong'), step: oneOf(s.step, [0.5, 1, 2.5, 5], 'the weight step is wrong'),
      sound: bool(s.sound), theme: oneOf(s.theme, ['dark', 'light', 'system'] as const, 'the theme is wrong'),
      rest: { big: num(rest.big, 'a rest time is wrong', 5, 900), other: num(rest.other, 'a rest time is wrong', 5, 900), abs: num(rest.abs, 'a rest time is wrong', 5, 900) },
    },
    meta: {
      ladders: { pullup: num(ladders.pullup, 'a skill step is wrong', 1, 4), dip: num(ladders.dip, 'a skill step is wrong', 1, 4) },
      running: { unlocked: bool(running.unlocked), step: num(running.step, 'a run step is wrong', 1, 5), stepSince: running.stepSince == null ? null : date(running.stepSince, 'a run date is wrong') },
      easyWeeks: Object.fromEntries(Object.entries(obj(m.easyWeeks ?? {}, 'easier weeks are damaged')).map(([k, v]) => [k, bool(v)])),
      usual: numberMap(m.usual ?? base.meta.usual, 'usual weights are damaged'),
      lastBackupAt: numOrNull(m.lastBackupAt, 'a backup date is wrong'), backupSnoozedAt: numOrNull(m.backupSnoozedAt, 'a backup date is wrong'),
    },
  }
}

export interface Backup { app: 'rung'; schema: number; exportedAt: string; data: AppData }

export const makeBackup = (data: AppData, now: number): Backup =>
  ({ app: 'rung', schema: SCHEMA_VERSION, exportedAt: new Date(now).toISOString(), data })

export function parseBackup(text: string): { data: AppData; exportedAt: string } {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new BackupError('This is not a backup file.') }
  if (!isObj(raw) || raw.app !== 'rung') throw new BackupError('This is not a Rung backup.')
  const schema = raw.schema
  if (!Number.isInteger(schema) || schema < 1) throw new BackupError('This backup has no version.')
  if (schema > SCHEMA_VERSION) throw new BackupError('This backup comes from a newer version. Update the app first.')
  let data: Raw
  try { data = migrateData(obj(raw.data, 'it holds no training data'), schema) } catch (e) {
    throw e instanceof BackupError ? e : new BackupError('This file is damaged.')
  }
  return { data: validateData(data), exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '' }
}
