import { useEffect, useRef, useState } from 'react'
import { PLAN, RAISE_HEAT } from '../data/plan'
import { doneWork, isFinished, visible, workStarted } from '../logic/program'
import { bestSet, formatBest, workSetCount } from '../logic/records'
import { ago, clock, restState } from '../logic/timer'
import type { Session } from '../logic/types'
import { useNow, useWakeLock } from '../ui/device'
import { Icon } from '../ui/icons'
import { CheckRow, HeavyLegs, IconButton, Sheet } from '../ui/parts'
import { go, swapTo } from '../ui/router'
import * as store from '../store/store'
import * as w from '../store/workout'
import { ExerciseStep } from './Exercise'
import { HurtSheet, ListSheet, MenuSheet, SwapSheet, UsualSheet, type Open } from './WorkoutSheets'

export function Workout({ id }: { id: string }) {
  const state = store.useStore()
  const session = state.sessions.find((s) => s.id === id)
  const live = session?.status === 'active' && !session.backfill
  useWakeLock(!!live)
  const [open, setOpen] = useState<Open>(null)
  const body = useRef<HTMLElement>(null)
  const pos = session?.pos ?? 0
  useEffect(() => { scrollTo(0, 0); body.current?.focus({ preventScroll: true }) }, [pos])
  useEffect(() => { if (!session) swapTo('today') }, [session])
  if (!session) return null

  const list = visible(session)
  const ex = list[pos]
  const move = (to: number) => { store.setHold(null); w.setPos(id, to) }
  const done = list.filter((e) => isFinished(e) || e.status !== 'open').length
  const title = pos < 0 ? 'Warm-up' : ex ? `Exercise ${pos + 1} of ${list.length}` : 'Finish'
  const undo = store.lastUndo(id)
  const nextIsMain = pos < 0 || (ex && (isFinished(ex) || ex.status !== 'open'))

  return (
    <div className="workout" data-day={session.day}>
      <header className="w-top">
        <div className="w-bar">
          <IconButton icon="down" label="Leave this screen. Your workout is saved" onClick={() => go(live ? 'today' : `day/${session.slot}`)} />
          <p className="w-count" aria-live="polite">{title}</p>
          <IconButton icon="undo" label={undo ? `Undo: ${undo.label}` : 'Nothing to undo'} disabled={!undo}
            onClick={() => { const label = store.undo(id); if (label) store.toast(`Undone: ${label.toLowerCase()}`) }} />
          <IconButton icon="list" label="All exercises" onClick={() => setOpen('list')} />
        </div>
        <div className="w-progress" role="progressbar" aria-label="Workout progress" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={done}>
          {list.map((e, i) => {
            const part = e.status !== 'open' ? 1 : Math.min(1, doneWork(e).length / Math.max(1, e.planned))
            return <span key={e.uid} className={i === pos ? 'here' : ''}><i style={{ transform: `scaleX(${part})` }} /></span>
          })}
        </div>
      </header>

      <main className="w-body" ref={body} tabIndex={-1} key={ex?.uid ?? pos}>
        {pos < 0 ? <WarmupStep session={session} /> : ex ? <ExerciseStep session={session} ex={ex} open={setOpen} /> : <FinishStep session={session} />}
      </main>

      <footer className="w-dock">
        {live && <RestBar />}
        <div className="w-nav">
          <button type="button" className="btn" disabled={pos < 0} onClick={() => move(pos - 1)}><Icon name="left" />Previous</button>
          {pos < list.length ? (
            <button type="button" className={`btn ${nextIsMain ? 'primary' : ''}`} onClick={() => move(pos + 1)}>Next<Icon name="right" /></button>
          ) : (
            session.status === 'active' && !workStarted(session) ? <button type="button" className="btn" onClick={() => {
              const old = store.removeSession(id)
              store.setRest(null)
              swapTo('today')
              store.toast('Workout discarded', () => { if (old) store.putSession(old) })
            }}><Icon name="trash" />Discard</button> : <button type="button" className="btn primary" onClick={() => {
              const first = session.status === 'active'
              w.finishWorkout(id)
              swapTo(first ? `done/${id}` : `day/${session.slot}`)
            }}>{session.status === 'done' ? 'Save changes' : 'Finish workout'}</button>
          )}
        </div>
      </footer>

      {open === 'list' && <ListSheet session={session} onClose={() => setOpen(null)} move={move} />}
      {ex && open === 'menu' && <MenuSheet session={session} ex={ex} onClose={() => setOpen(null)} open={setOpen} />}
      {ex && open === 'swap' && <SwapSheet session={session} ex={ex} onClose={() => setOpen(null)} />}
      {ex && open === 'hurt' && <HurtSheet session={session} ex={ex} onClose={() => setOpen(null)} open={setOpen} />}
      {ex && open === 'usual' && <UsualSheet ex={ex} onClose={() => setOpen(null)} />}
      {ex && open === 'note' && (
        <Sheet title="Note" onClose={() => setOpen(null)}>
          <textarea aria-label={`Note for ${ex.name}`} rows={4} maxLength={1000} value={ex.note ?? ''} placeholder="Seat height, grip, how it felt"
            onChange={(e) => w.editExercise(id, ex.uid, (x) => ({ ...x, note: e.target.value || undefined }))} />
          <button type="button" className="btn primary wide" onClick={() => setOpen(null)}>Done</button>
        </Sheet>
      )}
    </div>
  )
}

function WarmupStep({ session }: { session: Session }) {
  const moves = PLAN[session.day].warmup.filter((m) => !(session.heavyLegs && m.heavyLegs))
  const all = [...RAISE_HEAT.map((m) => `heat:${m.name}`), ...moves.map((m) => `day:${m.name}`)]
  const row = (group: string, m: { name: string; dose: string }) => {
    const key = `${group}:${m.name}`
    const on = session.warmup.includes(key)
    return <CheckRow key={key} name={m.name} dose={m.dose} on={on} toggle={() => store.changeSession(session.id, (s) => ({
      ...s, warmup: on ? s.warmup.filter((k) => k !== key) : [...s.warmup, key],
    }))} />
  }
  return (
    <>
      <h1 className="ex-name">Warm-up</h1>
      <p className="muted">8-12 min. {all.filter((k) => session.warmup.includes(k)).length} of {all.length} done. Stop any move that causes shin or joint pain.</p>
      {session.day === 'fri' && <HeavyLegs on={session.heavyLegs} onChange={(v) => w.setHeavyLegs(session.id, v)} />}
      <h2 className="sub">Raise heat <small>2-3 rounds, no jumping</small></h2>
      <ul className="checks">{RAISE_HEAT.map((m) => row('heat', m))}</ul>
      <h2 className="sub">For today</h2>
      <ul className="checks">{moves.map((m) => row('day', m))}</ul>
      <p className="muted small">Lighter sets come with your first big lift.</p>
    </>
  )
}

function FinishStep({ session }: { session: Session }) {
  const list = visible(session)
  const left = list.filter((e) => e.status === 'open' && !isFinished(e))
  return (
    <>
      <h1 className="ex-name">{session.status === 'done' ? 'Save your changes' : !workStarted(session) ? 'Nothing logged yet' : left.length ? 'Wrap up?' : 'All sets done'}</h1>
      <p className="ex-target"><b>{workSetCount(session)}</b> working sets</p>
      {left.length > 0 && <>
        <p className="muted">{workStarted(session) ? 'These are still open. You can finish now, and the workout is saved as partly done.' : 'Tick a set to save this workout, or discard it.'}</p>
        <ul className="plain">{left.map((e) => (
          <li key={e.uid}><button type="button" onClick={() => w.setPos(session.id, list.indexOf(e))}><span>{e.name}</span><small>{doneWork(e).length} of {e.planned} sets</small><Icon name="right" size={18} /></button></li>
        ))}</ul>
      </>}
      <ul className="plain">{list.map((e) => {
        const best = bestSet(e)
        return best && isFinished(e) ? <li key={e.uid}><span>{e.name}</span><small>{formatBest(best)}</small></li> : null
      })}</ul>
    </>
  )
}

function RestBar() {
  const { rest, settings } = store.useStore()
  const now = useNow(!!rest)
  if (!rest) return null
  const r = restState(rest, Math.max(now, rest.startedAt))
  return (
    <section className={`rest ${r.done ? 'over' : ''}`} aria-label="Rest timer">
      <div className="rest-fill" style={{ transform: `scaleX(${1 - r.progress})` }} />
      <div className="rest-t">
        {r.done ? <p role="status"><b>Rest finished</b><small>{ago(r.overdue)}</small></p>
          : <p><b className="rest-n" role="timer">{clock(r.left)}</b><small>{settings.sound ? 'May be silent if locked' : 'Sound is off'}</small></p>}
      </div>
      {!r.done && <button type="button" aria-label="-15s, 15 seconds less" onClick={() => store.nudgeRest(-15)}>-15s</button>}
      <button type="button" aria-label="+15s, 15 seconds more" onClick={() => store.nudgeRest(15)}>+15s</button>
      <button type="button" onClick={() => store.setRest(null)}>{r.done ? 'OK' : 'Skip'}</button>
    </section>
  )
}
