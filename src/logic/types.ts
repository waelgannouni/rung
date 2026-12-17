import type { DayKey, LadderId, Load } from '../data/plan'
import type { DateStr } from './dates'

export interface SetLog {
  id: string
  kind: 'warmup' | 'work'
  weight: number | null
  reps: number | null
  secs: number | null
  /** Seconds each rep was lowered. */
  lowering?: number | null
  /** Assisted moves: how much help, and optionally how many kg of it. */
  help?: 'little' | 'some' | 'lots' | null
  assist?: number | null
  done: boolean
}

export type ExStatus = 'open' | 'skipped' | 'hurt' | 'swapped'

export interface ExLog {
  uid: string
  /** The slot in the plan this came from. */
  planId: string
  /** What was really trained. History and records are stored under this id. */
  exId: string
  name: string
  tip: string
  load: Load
  unit: 'reps' | 'sec'
  min: number
  max: number
  per?: 'leg' | 'side' | 'arm'
  total?: boolean
  big?: boolean
  abs?: boolean
  heavyLegs?: boolean
  /** Number of sets the week asks for. */
  planned: number
  optionalSets?: number
  skill?: { ladder: LadderId; mode: 'main' | 'practice'; step: number }
  swappedFrom?: string
  status: ExStatus
  hurtWhere?: string
  note?: string
  sets: SetLog[]
}

export interface Session {
  id: string
  day: DayKey
  /** The date in the plan this session fills. */
  slot: DateStr
  /** The date it was really done. */
  date: DateStr
  week: number
  easy: boolean
  heavyLegs: boolean
  status: 'active' | 'done'
  startedAt: number
  finishedAt: number | null
  /** Last time a set was ticked. */
  lastSetAt: number | null
  /** Logged later from the Week screen, so it has no real duration. */
  backfill?: boolean
  /** -1 warm-up, 0..n-1 exercise, n finish */
  pos: number
  warmup: string[]
  exercises: ExLog[]
  effort: number | null
  note: string
}

export interface ShinAnswers { walk: boolean; press: boolean; hop: boolean | null }

export interface DayLog {
  date: DateStr
  skipped?: boolean
  bike?: { feel: 'easy' | 'ok' | 'hard' }
  sport?: 'played' | 'rest' | 'mobility'
  shin?: ShinAnswers
  shinCare?: boolean
  bodyWeight?: number
  run?: { step: number; pain: boolean; morningPain: boolean | null }
}

export interface Settings {
  startDate: DateStr
  step: number
  sound: boolean
  theme: 'dark' | 'light' | 'system'
  rest: { big: number; other: number; abs: number }
}

export interface Running {
  unlocked: boolean
  step: number
  /** Date of the first run on this step. */
  stepSince: DateStr | null
}

export interface Meta {
  /** Current step, counted from 1. */
  ladders: Record<LadderId, number>
  running: Running
  /** Answer per program week to "take an easier week?". */
  easyWeeks: Record<string, boolean>
  /** Usual weights from before the break, by exercise id. */
  usual: Record<string, number>
  lastBackupAt: number | null
  backupSnoozedAt: number | null
}

export interface AppData {
  sessions: Session[]
  days: DayLog[]
  settings: Settings
  meta: Meta
}
