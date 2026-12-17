import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { describe, expect, it } from 'vitest'
import { emptyData } from '../src/logic/program'
import * as dbx from '../src/store/db'
import { BackupError, makeBackup, parseBackup, SCHEMA_VERSION } from '../src/store/schema'
import { reps, session } from './helpers'

let n = 0
const name = () => `test-${++n}`
const sample = () => {
  const d = emptyData()
  d.sessions = [session(3, 'mon', { 'smith-squat': { sets: reps(60, 8, 8, 8) } })]
  d.days = [{ date: '2027-01-05', bodyWeight: 80.5, bike: { feel: 'easy' }, run: { step: 1, pain: false, morningPain: null } }]
  d.meta.ladders.dip = 2
  d.settings.step = 1
  return d
}
const plain = (v: unknown) => JSON.parse(JSON.stringify(v))

describe('backup', () => {
  it('export, reset and import bring everything back', async () => {
    const db = await dbx.open(name())
    await dbx.replaceAll(db, sample(), 'seed', 1)
    const original = await dbx.load(db)
    const text = JSON.stringify(makeBackup(original, Date.now()))
    await dbx.replaceAll(db, emptyData(), 'Before reset', 2)
    expect((await dbx.load(db)).sessions).toEqual([])
    await dbx.replaceAll(db, parseBackup(text).data, 'Before import', 3)
    expect(plain(await dbx.load(db))).toMatchObject(plain(original))
  })
  it('refuses files that are not a good backup', () => {
    const good = () => plain(makeBackup(sample(), 0))
    const bad = (fn: (b: any) => void) => { const b = good(); fn(b); return () => parseBackup(JSON.stringify(b)) }
    expect(() => parseBackup('hello')).toThrow(BackupError)
    expect(() => parseBackup('{}')).toThrow(/not a Rung backup/)
    expect(bad((b) => (b.schema = 99))).toThrow(/newer version/)
    expect(bad((b) => (b.data.sessions[0].slot = '2027-02-31'))).toThrow(/wrong date/)
    expect(bad((b) => (b.data.sessions[0].exercises[0].sets[0].weight = '60'))).toThrow(/weight/)
    expect(bad((b) => (b.data.days = null))).toThrow(/days/)
    expect(bad((b) => b.data.sessions.push(b.data.sessions[0]))).toThrow(/twice/)
    expect(bad((b) => delete b.data.meta)).toThrow(BackupError)
    expect(bad(() => {})).not.toThrow()
  })
  it('upgrades a backup from version 1', () => {
    const d = plain(sample())
    d.days = [{ date: '2026-12-22', rode: true }]
    delete d.meta.running
    const { data } = parseBackup(JSON.stringify({ app: 'rung', schema: 1, exportedAt: '', data: d }))
    expect(data.days[0].bike).toEqual({ feel: 'ok' })
    expect(data.meta.running.unlocked).toBe(false)
  })
})

describe('database', () => {
  it('moves an existing version 1 database over and keeps a snapshot', async () => {
    const id = name()
    const old = await openDB(id, 1, {
      upgrade(db) {
        db.createObjectStore('sessions', { keyPath: 'id' })
        db.createObjectStore('days', { keyPath: 'date' })
        db.createObjectStore('kv')
      },
    })
    const d = sample()
    const { running: _r, ...meta } = d.meta
    await old.put('sessions', d.sessions[0])
    await old.put('days', { date: '2026-12-22', rode: true, bodyWeight: 81 })
    await old.put('kv', d.settings, 'settings')
    await old.put('kv', meta, 'meta')
    await old.put('kv', { startedAt: 1, endsAt: 2 }, 'rest')
    old.close()

    const db = await dbx.open(id)
    expect(db.version).toBe(SCHEMA_VERSION)
    const now = await dbx.load(db)
    expect(now.sessions).toEqual(d.sessions)
    expect(now.days).toEqual([{ date: '2026-12-22', bodyWeight: 81, bike: { feel: 'ok' } }])
    expect(now.meta.ladders.dip).toBe(2)
    expect(now.settings.step).toBe(1)
    expect(await dbx.getKv(db, 'rest')).toEqual({ startedAt: 1, endsAt: 2 })
    const [snap] = await dbx.listSnapshots(db)
    expect(snap).toMatchObject({ schema: 1, reason: 'Before app update' })
    expect(snap.data.days[0]).toMatchObject({ rode: true })
  })
  it('keeps the last 3 snapshots and skips empty ones', async () => {
    const db = await dbx.open(name())
    await dbx.replaceAll(db, sample(), 'empty before', 1)
    expect(await dbx.listSnapshots(db)).toHaveLength(0)
    for (let i = 2; i < 7; i++) await dbx.replaceAll(db, sample(), `r${i}`, i)
    expect((await dbx.listSnapshots(db)).map((s) => s.reason)).toEqual(['r6', 'r5', 'r4'])
  })
})
