import { useEffect, useRef, useState } from 'react'
import { RUN_STEPS } from '../data/plan'
import { SHIN_DISCLAIMER } from '../data/guide'
import { canStepUpRunning, hasPain, phaseAt, runBlocker, runPhases } from '../logic/shins'
import { clock } from '../logic/timer'
import { beep, unlockSound, useNow, useWakeLock } from '../ui/device'
import { Icon } from '../ui/icons'
import { CheckRow, Page, Sheet } from '../ui/parts'
import * as store from '../store/store'

const CHECKS = ['30 min of brisk walking', 'Hopping on each leg', 'Pressing on the shin bone']
const describe = (step: number) => {
  const s = RUN_STEPS[step - 1]
  return s.walk ? `Jog ${s.jog} min, walk ${s.walk} min, ${s.times} times` : `Jog ${s.jog} min`
}

export function Run({ date }: { date: string }) {
  const { meta: { running }, run } = store.useStore()
  if (run) return <RunTimer run={run} />
  return (
    <Page title="Return to running" back="more">
      {running.unlocked ? <Unlocked date={date} /> : <Locked date={date} />}
      <section className="card">
        <h2>Steps</h2>
        <p>Each run starts with a 5 min walk. Stay at least a week on each step.</p>
        <ol className="run-steps">{RUN_STEPS.map((_, i) => {
          const now = running.unlocked && i + 1 === running.step
          return <li key={i} className={now ? 'now' : ''} aria-current={now ? 'step' : undefined}><b>{i + 1}</b><span>{describe(i + 1)}</span></li>
        })}</ol>
      </section>
      <section className="card">
        <h2>Rules</h2>
        <ul className="bullets">
          <li>3 times a week, never on back-to-back days.</li>
          <li>Not the day before or after football. With football on Saturday, only 2 runs fit.</li>
          <li>A run replaces a bike ride.</li>
          <li>Move up only with no pain during the run or the next morning.</li>
          <li>Pain: stop, rest until it is gone, then go back one step.</li>
        </ul>
      </section>
      <p className="muted">{SHIN_DISCLAIMER}</p>
    </Page>
  )
}

function Locked({ date }: { date: string }) {
  const [on, setOn] = useState<string[]>([])
  const shin = store.dayLog(date).shin
  if (shin && hasPain(shin)) return (
    <section className="card"><p className="state"><Icon name="lock" />Running is locked</p><p>You reported shin pain today, so it stays locked. Rest until it is gone.</p></section>
  )
  return (
    <section className="card">
      <p className="state"><Icon name="lock" />Running is locked</p>
      <p>Tick each one only if it is completely pain-free.</p>
      <ul className="checks">{CHECKS.map((c) => <CheckRow key={c} name={c} dose="no pain" on={on.includes(c)} toggle={() => setOn((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]))} />)}</ul>
      <button type="button" className="btn primary wide" disabled={on.length < CHECKS.length} onClick={() => store.updateMeta({ running: { ...store.getState().meta.running, unlocked: true } })}>Unlock running</button>
    </section>
  )
}

function Unlocked({ date }: { date: string }) {
  const state = store.useStore()
  const { running } = state.meta
  const blocker = runBlocker(state, date)
  return (
    <>
      {canStepUpRunning(state, date) && (
        <section className="card step-up">
          <h2>A pain-free week on step {running.step}</h2>
          <p>Next: {describe(running.step + 1)}.</p>
          <button type="button" className="btn primary wide" onClick={() => store.updateMeta({ running: { unlocked: true, step: running.step + 1, stepSince: null } })}>Move to step {running.step + 1}</button>
        </section>
      )}
      <section className="card">
        <h2>Step {running.step}</h2>
        <p className="guide"><b>{describe(running.step)}</b></p>
        {blocker && <p className="notice"><b>{blocker}</b></p>}
        <button type="button" className="btn primary wide" disabled={!!blocker} onClick={() => { unlockSound(); store.setRun({ date, step: running.step, startedAt: Date.now(), pausedAt: null }) }}><Icon name="play" />Start run</button>
        <button type="button" className="btn wide" onClick={() => { store.stopRunning(); store.toast('Locked. Rest until the pain is gone.') }}>I have shin pain</button>
      </section>
    </>
  )
}

function RunTimer({ run }: { run: store.RunTimer }) {
  const { settings, meta } = store.useStore()
  const [asking, setAsking] = useState(false)
  const now = useNow(!run.pausedAt)
  useWakeLock(!run.pausedAt)
  const phases = runPhases(run.step)
  const elapsed = Math.max(0, ((run.pausedAt ?? Math.max(now, run.startedAt)) - run.startedAt) / 1000)
  const { index, left } = phaseAt(phases, elapsed)
  const phase = phases[index]
  const next = phases[index + 1]
  const before = useRef(index)
  useEffect(() => {
    if (index === before.current + 1 && settings.sound) beep(phase?.kind === 'jog' ? 3 : 2)
    before.current = index
  }, [index, phase, settings.sound])
  const pause = () => {
    unlockSound()
    const t = Date.now()
    store.setRun(run.pausedAt ? { ...run, startedAt: run.startedAt + t - run.pausedAt, pausedAt: null } : { ...run, pausedAt: t })
  }
  const finish = (pain: boolean) => {
    store.updateDay(run.date, { run: { step: run.step, pain, morningPain: null } })
    if (pain) store.stopRunning()
    else store.updateMeta({ running: { ...meta.running, stepSince: meta.running.stepSince ?? run.date } })
    store.setRun(null)
    store.toast(pain ? 'Saved. Rest until it is gone.' : 'Run saved')
  }
  return (
    <main className="page run">
      <p className="run-kind">{phase ? (phase.kind === 'jog' ? 'Jog' : 'Walk') : 'Finished'}</p>
      <p className="run-clock" role="timer">{phase ? clock(Math.ceil(left)) : '0:00'}</p>
      <p className="muted">{phase ? phase.label : 'All intervals done'}{next && `. Next: ${next.kind} ${next.secs / 60} min`}</p>
      <div className="w-progress" aria-hidden="true">{phases.map((p, i) => <span key={i} style={{ flex: p.secs }}><i style={{ transform: `scaleX(${i < index ? 1 : i === index ? 1 - left / p.secs : 0})` }} /></span>)}</div>
      <p className="muted small">Stop if pain starts. Beeps may not play while the phone is locked.</p>
      <div className="row">
        {phase && <button type="button" className="btn big" onClick={pause}>{run.pausedAt ? 'Continue' : 'Pause'}</button>}
        <button type="button" className="btn primary big" onClick={() => setAsking(true)}>End run</button>
      </div>
      {asking && (
        <Sheet title="Any shin pain during the run?" onClose={() => setAsking(false)}>
          <div className="row">
            <button type="button" className="btn" onClick={() => finish(true)}>Yes, pain</button>
            <button type="button" className="btn" onClick={() => finish(false)}>No pain</button>
          </div>
          <button type="button" className="btn wide" onClick={() => store.setRun(null)}>Discard this run</button>
        </Sheet>
      )}
    </main>
  )
}
