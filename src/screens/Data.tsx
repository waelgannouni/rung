import { useEffect, useState } from 'react'
import { longDate, toDateStr } from '../logic/dates'
import type { AppData } from '../logic/types'
import { BackupError, makeBackup, parseBackup } from '../store/schema'
import type { Snapshot } from '../store/db'
import { Icon } from '../ui/icons'
import { Page, Sheet } from '../ui/parts'
import * as store from '../store/store'

const dateOf = (ms: number) => longDate(toDateStr(new Date(ms)))
const workouts = (n: number) => `${n} ${n === 1 ? 'workout' : 'workouts'}`

export function DataPage() {
  const { meta, sessions, days } = store.useStore()
  const [error, setError] = useState('')
  const [pending, setPending] = useState<{ data: AppData; at: string } | null>(null)
  const [restore, setRestore] = useState<Snapshot | null>(null)
  const [snaps, setSnaps] = useState<Snapshot[]>([])
  const [reset, setReset] = useState<string | null>(null)
  useEffect(() => { void store.snapshots().then(setSnaps) }, [sessions, days])

  const exportNow = async () => {
    setError('')
    const now = Date.now()
    const name = `rung-backup-${toDateStr(new Date(now))}.json`
    const file = new File([JSON.stringify(makeBackup(store.currentData(), now))], name, { type: 'application/json' })
    const saved = () => { store.updateMeta({ lastBackupAt: now }); store.toast('Backup exported') }
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Rung backup' }); saved(); return }
      catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
    saved()
  }

  const read = async (file: File | undefined) => {
    setError('')
    if (!file) return
    try {
      const { data, exportedAt } = parseBackup(await file.text())
      setPending({ data, at: exportedAt.slice(0, 10) })
    } catch (e) { setError(e instanceof BackupError ? e.message : 'This file could not be read.') }
  }

  const run = async (job: () => Promise<void>, text: string) => {
    try { await job(); store.toast(text) } catch { setError('That did not work. Nothing was changed.') }
    setPending(null); setRestore(null); setReset(null)
  }

  return (
    <Page title="Backup and data" back="more">
      {error && <p className="notice" role="alert"><b>{error}</b></p>}
      <section className="card">
        <h2>Backup file</h2>
        <p>Your logs live only on this phone. An exported file is the one thing that saves them if the phone or the app's storage is lost.</p>
        <p className="muted">Last backup: {meta.lastBackupAt ? dateOf(meta.lastBackupAt) : 'never'}</p>
        <button type="button" className="btn primary wide" onClick={() => void exportNow()}><Icon name="save" />Export backup</button>
        <label className="btn wide file"><Icon name="up" />Import backup
          <input type="file" accept="application/json,.json" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} /></label>
      </section>
      <section className="card">
        <h2>Restore previous data</h2>
        <p>The app keeps a copy before each import, update or reset. The last 3 stay on this phone. They do not help if the phone or the app's storage is lost.</p>
        {snaps.length ? <ul className="plain">{snaps.map((s) => (
          <li key={s.id}><button type="button" onClick={() => setRestore(s)}><span>{s.reason}</span><small>{dateOf(s.at)}, {workouts(s.data.sessions.length)}</small><Icon name="right" size={18} /></button></li>
        ))}</ul> : <p className="muted">No copies yet.</p>}
      </section>
      <section className="card">
        <h2>Reset all data</h2>
        <p>Removes every workout, setting and step from the app.</p>
        <button type="button" className="btn danger wide" onClick={() => setReset('')}><Icon name="trash" />Reset all data</button>
      </section>

      {pending && (
        <Sheet title="Replace your data?" onClose={() => setPending(null)}>
          <p>The file{pending.at && ` from ${longDate(pending.at)}`} holds <b>{workouts(pending.data.sessions.length)}</b>. It replaces the {workouts(sessions.length)} in the app now. A copy of what you have is kept under Restore.</p>
          <div className="row"><button type="button" className="btn" onClick={() => setPending(null)}>Cancel</button>
            <button type="button" className="btn primary" onClick={() => void run(() => store.replaceEverything(pending.data, 'Before import'), 'Backup imported')}>Replace</button></div>
        </Sheet>
      )}
      {restore && (
        <Sheet title="Restore this copy?" onClose={() => setRestore(null)}>
          <p>It holds <b>{workouts(restore.data.sessions.length)}</b> and replaces what is in the app now. A copy of the current data is kept first.</p>
          <div className="row"><button type="button" className="btn" onClick={() => setRestore(null)}>Cancel</button>
            <button type="button" className="btn primary" onClick={() => void run(() => store.restoreSnapshot(restore), 'Data restored')}>Restore</button></div>
        </Sheet>
      )}
      {reset !== null && (
        <Sheet title="Reset all data?" onClose={() => setReset(null)}>
          <p>This clears the app. Export a backup first if you want to keep your logs.</p>
          <label className="field">Type RESET to confirm<input type="text" autoCapitalize="characters" autoComplete="off" value={reset} onChange={(e) => setReset(e.target.value)} /></label>
          <button type="button" className="btn danger wide" disabled={reset.trim().toUpperCase() !== 'RESET'} onClick={() => void run(store.resetEverything, 'All data reset')}>Reset</button>
        </Sheet>
      )}
    </Page>
  )
}
