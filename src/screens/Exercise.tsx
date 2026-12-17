import { useEffect, useRef, useState } from 'react'
import { LADDERS } from '../data/plan'
import { shortDate } from '../logic/dates'
import { doneWork, targetText, visible, weekGuide } from '../logic/program'
import { clock } from '../logic/timer'
import type { ExLog, Session, SetLog } from '../logic/types'
import { historyOf, lighterSets, suggestWeight } from '../logic/weights'
import { beep, formUrl, unlockSound, useNow } from '../ui/device'
import { Icon } from '../ui/icons'
import { Choice, Stepper } from '../ui/parts'
import * as store from '../store/store'
import * as w from '../store/workout'
import type { Open } from './WorkoutSheets'

export const STATUS = { skipped: 'Skipped', hurt: 'Stopped, it hurt', swapped: 'Swapped' } as const
const HELP = { little: 'very little help', some: 'some help', lots: 'a lot of help' } as const

export function setSummary(log: ExLog): string {
  const sets = doneWork(log)
  const amount = (s: SetLog) => (log.unit === 'sec' ? `${s.secs} s` : `${s.reps}`)
  if (!sets.some((s) => s.weight)) return sets.map(amount).join(', ') + (log.unit === 'reps' ? ' reps' : '')
  return sets.map((s, i) => (i && sets[i - 1].weight === s.weight ? amount(s) : `${s.weight ?? 0} kg x ${amount(s)}`)).join(', ')
}

export function ExerciseStep({ session, ex, open }: { session: Session; ex: ExLog; open: (o: Open) => void }) {
  const { sessions, settings, meta } = store.useStore()
  const last = historyOf(sessions, ex.exId, session)[0]
  const suggestion = ex.skill ? null : suggestWeight({ exercise: ex, session, sessions, step: settings.step, usual: meta.usual[ex.exId] })
  const work = ex.sets.filter((s) => s.kind === 'work')
  const current = work.find((s) => !s.done)
  const step = ex.skill ? LADDERS[ex.skill.ladder].steps[ex.skill.step - 1] : null
  const firstBig = visible(session).find((e) => e.big)
  const useSuggested = () => w.editExercise(session.id, ex.uid, (e) => ({
    ...e, sets: e.sets.map((s) => (s.kind === 'work' && !s.done ? { ...s, weight: suggestion!.weight } : s)),
  }), 'Weight changed')
  const effort = ex.skill?.mode === 'practice' ? 'Easy practice, never close to failure'
    : ex.unit === 'sec' ? 'Stop before your form slips' : weekGuide(session.week, session.easy, session.day).effort

  return (
    <>
      <div className="tags">
        {ex.big && <span className="tag">Big lift</span>}
        {ex.skill && <span className="tag">{ex.skill.mode === 'main' ? `Skill step ${ex.skill.step} of 4` : 'Easy practice'}</span>}
        {ex.per && <span className="tag strong">Per {ex.per}: both sides, then tick</span>}
        {ex.swappedFrom && <span className="tag">Swap for {ex.swappedFrom}</span>}
      </div>
      <h1 className="ex-name">{ex.name}</h1>
      <div className="ex-line">
        <p className="ex-target"><b>{ex.planned}</b> x <b>{targetText(ex)}</b>{ex.optionalSets ? <small> + 1 optional set</small> : null}</p>
        <a className="watch" href={formUrl(ex.name)} target="_blank" rel="noreferrer">Watch form<Icon name="external" size={16} /></a>
      </div>
      <p className="ex-tip">{ex.tip}. {effort}.</p>

      {ex.status !== 'open' && (
        <div className="notice" role="status">
          <b>{STATUS[ex.status]}{ex.hurtWhere ? `: ${ex.hurtWhere.toLowerCase()}` : ''}</b>
          {ex.status !== 'swapped' && <button type="button" className="link" onClick={() => w.editExercise(session.id, ex.uid, (e) => ({ ...e, status: 'open', hurtWhere: undefined }), 'Reopened')}>Reopen</button>}
        </div>
      )}

      <dl className="facts">
        <div><dt>Last time</dt><dd><b>{last ? setSummary(last.log) : 'Nothing yet'}</b>{last && <small>{shortDate(last.session.date)}</small>}</dd></div>
        {suggestion && (suggestion.weight || ex.load === 'weight') ? (
          <div>
            <dt>Suggested today</dt>
            <dd>
              {suggestion.weight ? <b>{suggestion.kind === 'up' && <Icon name="up" size={18} />}{suggestion.kind === 'down' && <Icon name="down" size={18} />}{suggestion.weight} kg</b> : null}
              <small>{suggestion.reason}</small>
            </dd>
          </div>
        ) : step?.moveUp && ex.skill?.mode === 'main' ? <div><dt>Move up at</dt><dd><small>{step.moveUp}</small></dd></div> : null}
      </dl>
      {suggestion?.weight && current && current.weight !== suggestion.weight
        ? <button type="button" className="btn wide" onClick={useSuggested}>Use {suggestion.weight} kg</button> : null}
      {suggestion && ex.load === 'weight' && session.week <= 2 && !meta.usual[ex.exId] && <button type="button" className="link" onClick={() => open('usual')}>Enter my usual weight to get a number</button>}

      {ex.uid === firstBig?.uid && ex.status === 'open' && <Lighter session={session} ex={ex} working={(current ?? work[0])?.weight ?? suggestion?.weight ?? null} />}

      <h2 className="sub">Working sets</h2>
      <ol className="sets">
        {work.map((s, i) => <SetRow key={s.id} session={session} ex={ex} set={s} n={i + 1} current={s.id === current?.id && ex.status === 'open'} step={settings.step} />)}
      </ol>

      {ex.note && <button type="button" className="note" onClick={() => open('note')}><Icon name="note" size={18} /><span>{ex.note}</span></button>}
      <div className="actions">
        <button type="button" onClick={() => open('swap')}><Icon name="swap" />Swap</button>
        <button type="button" onClick={() => { w.skipExercise(session.id, ex.uid); store.toast(ex.status === 'skipped' ? 'Back on the list' : 'Skipped', () => store.undo(session.id)) }}><Icon name="skip" />{ex.status === 'skipped' ? 'Unskip' : 'Skip'}</button>
        <button type="button" onClick={() => open('menu')}><Icon name="more" />More</button>
        <button type="button" onClick={() => open('hurt')}><Icon name="hurt" />This hurts</button>
      </div>
    </>
  )
}

function Lighter({ session, ex, working }: { session: Session; ex: ExLog; working: number | null }) {
  const { settings } = store.useStore()
  const sets = lighterSets(working, settings.step)
  return (
    <section>
      <h2 className="sub">Lighter sets first <small>not counted</small></h2>
      {!sets.length && <p className="muted small">Set your weight below and these are worked out: 10 reps very light, 5 at 50%, 3 at 75%.</p>}
      <ul className="lighter">
        {sets.map((s, i) => {
          const logged = ex.sets.find((x) => x.id === `${ex.uid}-light-${i}`)
          return (
            <li key={s.label}><button type="button" role="checkbox" aria-checked={!!logged} onClick={() => { unlockSound(); w.tickLighter(session.id, ex.uid, s, i) }}>
              <span className="tick">{logged && <Icon name="check" size={18} />}</span>
              <b>{logged?.weight ?? s.weight} kg</b><span>{s.reps} reps</span><small>{s.label}</small>
            </button></li>
          )
        })}
      </ul>
    </section>
  )
}

function SetRow({ session, ex, set, n, current, step }: { session: Session; ex: ExLog; set: SetLog; n: number; current: boolean; step: number }) {
  const [edit, setEdit] = useState(false)
  const [need, setNeed] = useState<w.TickResult>('ok')
  const [load, setLoad] = useState(false)
  const row = useRef<HTMLLIElement>(null)
  const { hold } = store.useStore()
  const ladder = ex.skill ? LADDERS[ex.skill.ladder].steps[ex.skill.step - 1] : null
  const timed = ex.unit === 'sec'
  const opened = current || edit
  const holding = hold?.setId === set.id
  const showWeight = ex.load === 'weight' || set.weight !== null || load
  const patch = (p: Partial<SetLog>) => { setNeed('ok'); w.editSet(session.id, ex.uid, set.id, p) }
  const tick = (p: Partial<SetLog> = {}) => {
    unlockSound()
    const r = w.tickSet(session.id, ex.uid, set.id, p)
    setNeed(r)
    setEdit(r !== 'ok')
  }

  const was = useRef(current)
  useEffect(() => {
    if (current && !was.current) row.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    was.current = current
  }, [current])

  const extras = [set.lowering ? `${set.lowering} s down` : '', set.help ? HELP[set.help] : '', set.assist ? `${set.assist} kg` : ''].filter(Boolean).join(', ')

  return (
    <li ref={row} className={`set ${set.done ? 'done' : ''} ${opened ? 'open' : ''}`}>
      <div className="set-row">
        <button type="button" className="set-main" aria-expanded={opened} onClick={() => setEdit(!edit)}>
          <span className="set-n"><span className="sr">Set </span>{n}</span>
          <span className="set-v">
            {showWeight && <b>{set.weight ?? '-'}<small> kg</small></b>}
            <b>{(timed ? set.secs : set.reps) ?? '-'}<small>{timed ? ' s' : ' reps'}</small></b>
            {extras && <em>{extras}</em>}
          </span>
        </button>
        <button type="button" className="set-check" role="checkbox" aria-checked={set.done} aria-label={`Set ${n} done`} onClick={() => tick()}><Icon name="check" size={32} /></button>
      </div>
      {opened && (
        <div className="set-edit">
          {need !== 'ok' && <p className="need" role="alert">{need === 'need-weight' ? 'Add a weight first.' : timed ? 'Add the seconds first.' : 'Add the reps first.'}</p>}
          {holding ? (
            <HoldClock min={ex.min} max={ex.max} startedAt={hold.startedAt} onStop={(secs) => {
              store.setHold(null)
              if (secs > 0) { if (set.done) patch({ secs }); else tick({ secs }) }
            }} />
          ) : (
            <>
              <div className={`steppers ${showWeight ? '' : 'one'}`}>
                {showWeight && <Stepper label={ex.load === 'weight' ? 'Weight' : 'Added'} unit="kg" decimal value={set.weight} step={step} hint={need === 'need-weight'} onChange={(weight) => patch({ weight })} />}
                {timed
                  ? <Stepper label="Seconds" value={set.secs} step={5} hint={need === 'need-amount'} onChange={(secs) => patch({ secs })} />
                  : <Stepper label="Reps" value={set.reps} step={1} hint={need === 'need-amount'} onChange={(reps) => patch({ reps })} />}
              </div>
              {ladder?.lowering && <Choice label="Lowering time per rep" value={set.lowering} options={[2, 3, 4, 5].map((v) => ({ value: v, label: `${v} s` }))} onChange={(lowering) => patch({ lowering })} />}
              {ladder?.assisted && <>
                <Choice label="How much help" value={set.help} options={[{ value: 'little', label: 'Very little' }, { value: 'some', label: 'Some' }, { value: 'lots', label: 'A lot' }]} onChange={(help) => patch({ help })} />
                <Stepper label="Machine help, optional" unit="kg" decimal value={set.assist ?? null} step={step} onChange={(assist) => patch({ assist })} />
              </>}
              {timed && session.status === 'active' && !set.done && <button type="button" className="btn wide" onClick={() => { unlockSound(); store.setHold({ setId: set.id, startedAt: Date.now() + 5000 }) }}><Icon name="timer" />Start hold timer</button>}
              {!showWeight && !ladder?.assisted && <button type="button" className="link" onClick={() => setLoad(true)}>Add weight</button>}
            </>
          )}
        </div>
      )}
    </li>
  )
}

/** Counts up from a 5 s get-ready. Based on a timestamp, so it survives a locked phone. */
function HoldClock({ min, max, startedAt, onStop }: { min: number; max: number; startedAt: number; onStop: (secs: number) => void }) {
  const now = useNow(true, 100)
  const { settings } = store.useStore()
  const secs = Math.floor((now - startedAt) / 1000)
  const ready = now < startedAt
  const last = useRef(secs)
  useEffect(() => {
    const crossed = (n: number) => last.current < n && secs >= n && secs < n + 2
    if (settings.sound && (crossed(0) || crossed(min) || crossed(max))) beep(1)
    last.current = secs
  }, [secs, settings.sound, min, max])
  return (
    <div className="hold">
      <p className="hold-n" role="timer">{ready ? Math.ceil((startedAt - now) / 1000) : clock(secs)}</p>
      <p className="muted">{ready ? 'Get ready' : secs >= max ? 'Target reached' : `Target ${min === max ? min : `${min}-${max}`} s`}</p>
      <div className="hold-bar"><i style={{ transform: `scaleX(${Math.max(0, Math.min(1, (now - startedAt) / 1000 / max))})` }} /></div>
      <div className="row">
        <button type="button" className="btn" onClick={() => onStop(0)}>Cancel</button>
        <button type="button" className="btn primary" disabled={ready || secs < 1} onClick={() => onStop(secs)}><Icon name="stop" size={18} />Stop, log it</button>
      </div>
    </div>
  )
}
