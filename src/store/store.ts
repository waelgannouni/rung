import { useSyncExternalStore } from 'react'
import type { IDBPDatabase } from 'idb'
import { emptyData } from '../logic/program'
import { afterPain } from '../logic/shins'
import { adjustRest, startRest, type RestTimer } from '../logic/timer'
import type { AppData, DayLog, Meta, Session, Settings } from '../logic/types'
import * as dbx from './db'
import { migrateData, validateData } from './schema'

/** A running hold or interval run. Both are only timestamps. */
export interface HoldTimer { setId: string; startedAt: number }
export interface RunTimer { date: string; step: number; startedAt: number; pausedAt: number | null }

export interface State extends AppData {
  ready: boolean
  fatal: string | null
  saveError: boolean
  /** Another tab opened a newer version of the app. */
  outdated: boolean
  rest: RestTimer | null
  hold: HoldTimer | null
  run: RunTimer | null
  toast: { text: string; undo?: () => void; key: number } | null
}

let state: State = {
  ...emptyData(), ready: false, fatal: null, saveError: false, outdated: false, rest: null, hold: null, run: null, toast: null,
}
let db: IDBPDatabase | null = null
const listeners = new Set<() => void>()
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('rung') : null

export const getState = () => state
export function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
export const useStore = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, getState)

/** Writes start at once, inside the tap that caused them. */
function save(write: (d: IDBPDatabase) => Promise<unknown>) {
  if (!db) return
  let p: Promise<unknown>
  try { p = write(db) } catch (e) { p = Promise.reject(e) }
  p.then(
    () => { if (state.saveError) set({ saveError: false }); channel?.postMessage('changed') },
    () => set({ saveError: true }),
  )
}

async function refresh() {
  if (!db) return
  const [data, rest, hold, run] = await Promise.all([
    dbx.load(db), dbx.getKv(db, 'rest'), dbx.getKv(db, 'hold'), dbx.getKv(db, 'run'),
  ])
  set({ ...data, rest: rest ?? null, hold: hold ?? null, run: run ?? null, ready: true })
}

export async function init() {
  try {
    db = await dbx.open(dbx.DB_NAME, () => set({ outdated: true }))
    await refresh()
  } catch (e) {
    set({ fatal: e instanceof Error ? e.message : String(e) })
    return
  }
  if (channel) channel.onmessage = () => void refresh()
  navigator.storage?.persist?.().catch(() => {})
}

export function updateSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch }
  set({ settings })
  save((d) => dbx.putKv(d, 'settings', settings))
}

export function updateMeta(patch: Partial<Meta>) {
  const meta = { ...state.meta, ...patch }
  set({ meta })
  save((d) => dbx.putKv(d, 'meta', meta))
}

/** Shin pain: lock running and go back one step. */
export const stopRunning = () => updateMeta({ running: afterPain(state.meta.running) })

export const dayLog = (date: string): DayLog => state.days.find((d) => d.date === date) ?? { date }

export function updateDay(date: string, patch: Partial<DayLog>) {
  const next = { ...dayLog(date), ...patch }
  for (const k of Object.keys(next) as (keyof DayLog)[]) if (next[k] === undefined) delete next[k]
  set({ days: [...state.days.filter((d) => d.date !== date), next] })
  save((d) => dbx.putDay(d, next))
}

export const activeSession = (s: State = state) => s.sessions.find((x) => x.status === 'active') ?? null

export function putSession(s: Session) {
  const i = state.sessions.findIndex((x) => x.id === s.id)
  set({ sessions: i < 0 ? [...state.sessions, s] : state.sessions.map((x) => (x.id === s.id ? s : x)) })
  save((d) => dbx.putSession(d, s))
}

const undoStack: { id: string; before: Session; label: string; rest: RestTimer | null }[] = []
export const lastUndo = (id: string) => undoStack.findLast((u) => u.id === id) ?? null

/** Change a session. Give a label to make the step undoable. */
export function changeSession(id: string, fn: (s: Session) => Session, label?: string) {
  const before = state.sessions.find((s) => s.id === id)
  if (!before) return
  if (label) {
    undoStack.push({ id, before, label, rest: state.rest })
    if (undoStack.length > 40) undoStack.shift()
  }
  putSession(fn(before))
}

export function undo(id: string): string | null {
  const i = undoStack.findLastIndex((u) => u.id === id)
  if (i < 0) return null
  const [u] = undoStack.splice(i, 1)
  const now = state.sessions.find((s) => s.id === id)
  putSession({ ...u.before, status: now?.status ?? u.before.status, finishedAt: now?.finishedAt ?? u.before.finishedAt })
  setRest(u.rest)
  setHold(null)
  return u.label
}

export function removeSession(id: string) {
  const old = state.sessions.find((s) => s.id === id)
  set({ sessions: state.sessions.filter((s) => s.id !== id) })
  save((d) => dbx.deleteSession(d, id))
  return old
}

export function setRest(rest: RestTimer | null) {
  set({ rest })
  save((d) => dbx.putKv(d, 'rest', rest))
}
export const beginRest = (secs: number, label: string) => setRest(startRest(secs, label, Date.now()))
export const nudgeRest = (secs: number) => { if (state.rest) setRest(adjustRest(state.rest, secs, Date.now())) }

export function setHold(hold: HoldTimer | null) {
  if (!hold && !state.hold) return
  set({ hold })
  save((d) => dbx.putKv(d, 'hold', hold))
}

export function setRun(run: RunTimer | null) {
  set({ run })
  save((d) => dbx.putKv(d, 'run', run))
}

let toastKey = 0
export function toast(text: string, undoFn?: () => void) {
  const key = ++toastKey
  set({ toast: { text, undo: undoFn, key } })
  setTimeout(() => { if (state.toast?.key === key) set({ toast: null }) }, undoFn ? 6000 : 3000)
}

export const currentData = (): AppData =>
  ({ sessions: state.sessions, days: state.days, settings: state.settings, meta: state.meta })

/** Import, restore and reset all pass here, so each leaves a snapshot behind. */
export async function replaceEverything(data: AppData, reason: string) {
  if (!db) throw new Error('Storage is not ready')
  await dbx.replaceAll(db, data, reason, Date.now())
  undoStack.length = 0
  await refresh()
  channel?.postMessage('changed')
}

export const snapshots = () => (db ? dbx.listSnapshots(db) : Promise.resolve([]))

export const restoreSnapshot = (s: dbx.Snapshot) =>
  replaceEverything(validateData(migrateData(s.data, s.schema)), 'Before restore')

export const resetEverything = () => replaceEverything(emptyData(), 'Before reset')
