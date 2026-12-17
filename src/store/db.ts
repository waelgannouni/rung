import { openDB, type IDBPDatabase, type IDBPTransaction } from 'idb'
import { emptyData } from '../logic/program'
import type { AppData, DayLog, Session } from '../logic/types'
import { SCHEMA_VERSION, migrateData } from './schema'

export const DB_NAME = 'rung'
export const KEEP_SNAPSHOTS = 3

export interface Snapshot { id?: number; at: number; reason: string; schema: number; data: AppData }

/** Stores: sessions (by id), days (by date), kv (settings, meta, timers), snapshots. */
const DATA_STORES = ['sessions', 'days', 'kv'] as const
type Tx = IDBPTransaction<unknown, any, any>

async function readAll(tx: Tx): Promise<any> {
  const [sessions, days, settings, meta] = await Promise.all([
    tx.objectStore('sessions').getAll(), tx.objectStore('days').getAll(),
    tx.objectStore('kv').get('settings'), tx.objectStore('kv').get('meta'),
  ])
  return { sessions, days, settings, meta }
}

async function writeAll(tx: Tx, data: AppData, keepTimers = false) {
  const sessions = tx.objectStore('sessions')
  const days = tx.objectStore('days')
  const kv = tx.objectStore('kv')
  await Promise.all([sessions.clear!(), days.clear!(), keepTimers ? null : kv.clear!()])
  for (const s of data.sessions) sessions.put!(s)
  for (const d of data.days) days.put!(d)
  kv.put!(data.settings, 'settings')
  await kv.put!(data.meta, 'meta')
}

async function addSnapshot(tx: Tx, snap: Snapshot) {
  const store = tx.objectStore('snapshots')
  await store.add!(snap)
  const keys = await store.getAllKeys()
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_SNAPSHOTS))) await store.delete!(k)
}

export async function open(name = DB_NAME, onBlocking?: () => void): Promise<IDBPDatabase> {
  return openDB(name, SCHEMA_VERSION, {
    async upgrade(db, oldVersion, _new, tx) {
      if (oldVersion < 1) {
        db.createObjectStore('sessions', { keyPath: 'id' })
        db.createObjectStore('days', { keyPath: 'date' })
        db.createObjectStore('kv')
      }
      if (oldVersion < 2) db.createObjectStore('snapshots', { keyPath: 'id', autoIncrement: true })
      if (oldVersion >= 1) {
        // All in the upgrade transaction: either everything moves over or nothing changes.
        const old = await readAll(tx as Tx)
        await addSnapshot(tx as Tx, { at: Date.now(), reason: 'Before app update', schema: oldVersion, data: old })
        const base = emptyData()
        const next = migrateData({ ...old, settings: old.settings ?? base.settings, meta: old.meta ?? base.meta }, oldVersion)
        await writeAll(tx as Tx, next as AppData, true)
      }
    },
    blocking(_c, _b, event) {
      ;(event.target as IDBDatabase).close()
      onBlocking?.()
    },
  })
}

export async function load(db: IDBPDatabase): Promise<AppData> {
  const tx = db.transaction(DATA_STORES, 'readonly')
  const raw = await readAll(tx as Tx)
  const base = emptyData()
  return {
    sessions: raw.sessions, days: raw.days,
    settings: { ...base.settings, ...raw.settings },
    meta: { ...base.meta, ...raw.meta },
  }
}

/**
 * One small write. commit() is called at once instead of waiting for the browser to notice the
 * transaction is idle, so a tap is kept even when the app is closed right after it.
 */
function write(db: IDBPDatabase, store: string, act: (s: any) => Promise<unknown>): Promise<unknown> {
  const tx = db.transaction(store, 'readwrite')
  const request = act(tx.store)
  tx.commit()
  return Promise.all([request, tx.done])
}

export const putSession = (db: IDBPDatabase, s: Session) => write(db, 'sessions', (t) => t.put(s))
export const deleteSession = (db: IDBPDatabase, id: string) => write(db, 'sessions', (t) => t.delete(id))
export const putDay = (db: IDBPDatabase, d: DayLog) => write(db, 'days', (t) => t.put(d))
export const putKv = (db: IDBPDatabase, key: string, value: unknown) =>
  write(db, 'kv', (t) => (value === null ? t.delete(key) : t.put(value, key)))
export const getKv = (db: IDBPDatabase, key: string) => db.get('kv', key)

export const hasContent = (d: AppData) => d.sessions.length > 0 || d.days.length > 0

/** Replaces everything in one transaction, keeping a copy of what was there. */
export async function replaceAll(db: IDBPDatabase, data: AppData, reason: string, now: number) {
  const tx = db.transaction([...DATA_STORES, 'snapshots'], 'readwrite')
  const current = await readAll(tx as Tx)
  const base = emptyData()
  const old: AppData = { ...current, settings: current.settings ?? base.settings, meta: current.meta ?? base.meta }
  if (hasContent(old)) await addSnapshot(tx as Tx, { at: now, reason, schema: SCHEMA_VERSION, data: old })
  await writeAll(tx as Tx, data)
  await tx.done
}

export async function listSnapshots(db: IDBPDatabase): Promise<Snapshot[]> {
  return (await db.getAll('snapshots')).reverse()
}
