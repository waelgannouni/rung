import { useState } from 'react'
import { PLAN } from '../data/plan'
import { SHIN_DOCTOR, SHIN_URGENT } from '../data/guide'
import { dayKeyOf } from '../logic/dates'
import { bikeTarget, hasPain, needsHopQuestion } from '../logic/shins'
import type { ShinAnswers } from '../logic/types'
import { Icon } from '../ui/icons'
import { CheckRow, Choice } from '../ui/parts'
import { go } from '../ui/router'
import * as store from '../store/store'

export function BikeCard({ date }: { date: string }) {
  const state = store.useStore()
  const { bike, run } = store.dayLog(date)
  const [lo, hi] = bikeTarget(state, date)
  if (run) return <section className="card"><p className="state"><Icon name="check" />Run done. It replaces the bike.</p></section>
  return (
    <section className={`card ${bike ? 'is-done' : ''}`}>
      <div className="card-head">
        <Icon name="bike" />
        <div><h2>Home bike, {lo}-{hi} min</h2><p>Easy, at a pace where you can talk.</p></div>
        <button type="button" className="set-check" role="checkbox" aria-checked={!!bike} aria-label="Home bike done"
          onClick={() => store.updateDay(date, { bike: bike ? undefined : { feel: 'ok' } })}><Icon name="check" size={28} /></button>
      </div>
      {bike && <Choice label="How was it?" value={bike.feel} options={[{ value: 'easy', label: 'Easy' }, { value: 'ok', label: 'OK' }, { value: 'hard', label: 'Hard' }]} onChange={(feel) => store.updateDay(date, { bike: { feel } })} />}
    </section>
  )
}

const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]
const asText = (v: boolean | null) => (v === null ? null : v ? 'yes' : 'no')

export function ShinCheck({ date }: { date: string }) {
  const saved = store.dayLog(date).shin
  const [walk, setWalk] = useState<boolean | null>(null)
  const [press, setPress] = useState<boolean | null>(null)
  const save = (shin: ShinAnswers) => {
    store.updateDay(date, { shin })
    if (hasPain(shin) && store.getState().meta.running.unlocked) store.stopRunning()
  }
  const both = (w: boolean | null, p: boolean | null) => {
    setWalk(w); setPress(p)
    if (w !== null && p !== null && (w || p)) save({ walk: w, press: p, hop: null })
  }
  if (saved) return <ShinResult answers={saved} again={() => { setWalk(null); setPress(null); store.updateDay(date, { shin: undefined }) }} />
  return (
    <section className="card">
      <h2>Shin check</h2>
      <p>Answer before you play.</p>
      <Choice label="Pain when walking?" value={asText(walk)} options={YES_NO} onChange={(v) => both(v === 'yes', press)} />
      <Choice label="Pain when pressing on the bone?" value={asText(press)} options={YES_NO} onChange={(v) => both(walk, v === 'yes')} />
      {needsHopQuestion(walk, press) && <Choice label="Hop a few times on each leg. Any pain?" value={null} options={YES_NO} onChange={(v) => save({ walk: false, press: false, hop: v === 'yes' })} />}
    </section>
  )
}

function ShinResult({ answers, again }: { answers: ShinAnswers; again: () => void }) {
  const pain = hasPain(answers)
  return (
    <section className={`card result ${pain ? 'warn' : ''}`} role="status">
      <p className="state"><Icon name={pain ? 'hurt' : 'check'} />{pain ? 'Better not to play today' : 'No pain reported today'}</p>
      {pain ? <>
        <p>Give your shins a rest or mobility day. See a doctor before running, jumping or football if:</p>
        <ul className="bullets">{SHIN_DOCTOR.map((t) => <li key={t}>{t}</li>)}</ul>
        <p>{SHIN_URGENT}</p>
      </> : <p>Stop if pain starts.</p>}
      <div className="row">
        <button type="button" className="btn" onClick={again}>Check again</button>
        <button type="button" className="btn" onClick={() => go('more/shin')}>Shin care</button>
      </div>
    </section>
  )
}

/** Football or padel. On the day itself the shin check comes first. */
export function SportCard({ date, check }: { date: string; check?: boolean }) {
  store.useStore()
  const day = PLAN[dayKeyOf(date)]
  const log = store.dayLog(date)
  const pain = !!log.shin && hasPain(log.shin)
  const [ticks, setTicks] = useState<string[]>([])
  const waiting = check && !log.shin && !log.sport
  return (
    <>
      {check && <ShinCheck key={`${date}-${!!log.shin}`} date={date} />}
      <section className="card">
        <h2>{day.title}</h2>
        <p>{waiting ? 'Do the shin check first.' : pain ? 'Not today. Pick a rest or mobility day.' : 'Only if your shins are pain-free.'}</p>
        <Choice label="How did the day go?" value={log.sport ?? null} onChange={(sport) => store.updateDay(date, { sport: log.sport === sport ? undefined : sport, skipped: undefined })}
          options={[...(pain || waiting ? [] : [{ value: 'played' as const, label: 'Played' }]), { value: 'mobility' as const, label: 'Mobility' }, { value: 'rest' as const, label: 'Rest' }]} />
      </section>
      {check && !waiting && !pain && !log.sport && (
        <section className="card">
          <h2>Warm-up, 8-12 min</h2>
          <ul className="checks">{day.warmup.map((m) => (
            <CheckRow key={m.name} name={m.name} dose={m.dose} on={ticks.includes(m.name)} toggle={() => setTicks((t) => (t.includes(m.name) ? t.filter((x) => x !== m.name) : [...t, m.name]))} />
          ))}</ul>
          <p className="muted small">Stop any move that causes shin or joint pain.</p>
        </section>
      )}
    </>
  )
}
