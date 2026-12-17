import { useState } from 'react'
import { LADDERS, PLAN } from '../data/plan'
import { durationMs, isComplete } from '../logic/program'
import { formatBest, personalRecords, workSetCount } from '../logic/records'
import { earnedStepUps, type StepUp } from '../logic/skills'
import { Icon } from '../ui/icons'
import { Choice, Rungs } from '../ui/parts'
import { go } from '../ui/router'
import * as store from '../store/store'

export function Done({ id }: { id: string }) {
  const { sessions, meta } = store.useStore()
  const session = sessions.find((s) => s.id === id)
  if (!session) return <main className="page"><p>This workout is not here any more.</p><button type="button" className="btn wide" onClick={() => go('today')}>Back to Today</button></main>
  const records = personalRecords(session, sessions)
  const ups = earnedStepUps(session, meta.ladders)
  const ms = durationMs(session)
  const friday = session.day === 'fri'
  const edit = (patch: Partial<typeof session>) => store.changeSession(id, (s) => ({ ...s, ...patch }))
  return (
    <main className={`page finish ${friday ? 'finish-fri' : ''}`} data-day={session.day}>
      <div className="burst" aria-hidden="true">{friday ? <><i /><i /><i /><i /><i /></> : <Rungs count={5} done={5} />}</div>
      <h1>{isComplete(session) ? (friday ? 'Friday, finished' : 'Workout done') : 'Saved'}</h1>
      <p className="muted">{PLAN[session.day].title}, week {Math.max(1, session.week)}</p>
      <dl className="stats">
        <div><dt>Minutes</dt><dd>{ms === null ? '-' : Math.max(1, Math.round(ms / 60_000))}</dd></div>
        <div><dt>Sets</dt><dd>{workSetCount(session)}</dd></div>
        <div><dt>Records</dt><dd>{records.length}</dd></div>
      </dl>
      {ups.map((u) => <StepUpCard key={u.ladder} up={u} />)}
      {records.length > 0 && (
        <section className="card">
          <h2>New records</h2>
          <ul className="plan-list">{records.map((r) => <li key={r.exId}><div><b><Icon name="star" size={18} /> {r.name}</b><b>{formatBest(r.best)}</b></div><small>Before: {formatBest(r.previous)}</small></li>)}</ul>
        </section>
      )}
      <section className="card">
        <Choice label="How hard was it? 1 easy, 5 all out" value={session.effort} options={[1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) }))} onChange={(effort) => edit({ effort })} />
        <label className="field">Note<textarea rows={2} maxLength={2000} value={session.note} placeholder="Sleep, energy, anything to remember" onChange={(e) => edit({ note: e.target.value })} /></label>
      </section>
      <div className="cta"><button type="button" className="btn primary big" onClick={() => go('today')}>Done</button></div>
    </main>
  )
}

export function StepUpCard({ up }: { up: StepUp }) {
  const [hidden, setHidden] = useState(false)
  const ladder = LADDERS[up.ladder]
  if (hidden) return null
  return (
    <section className="card step-up">
      <Rungs count={4} done={up.to} />
      <h2>You passed the {ladder.steps[up.from - 1].name.toLowerCase()} test</h2>
      <p>Next for {ladder.name.toLowerCase()}: <b>{ladder.steps[up.to - 1].name}</b>. {ladder.steps[up.to - 1].how}.</p>
      <div className="row">
        <button type="button" className="btn" onClick={() => setHidden(true)}>Stay here</button>
        <button type="button" className="btn primary" onClick={() => {
          const { ladders } = store.getState().meta
          store.updateMeta({ ladders: { ...ladders, [up.ladder]: up.to } })
          store.toast(`${ladder.name}: step ${up.to}`)
        }}>Move up</button>
      </div>
    </section>
  )
}
