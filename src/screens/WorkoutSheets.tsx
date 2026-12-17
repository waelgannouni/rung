import { useState } from 'react'
import { doneWork, isFinished, restFor, visible } from '../logic/program'
import type { ExLog, Session } from '../logic/types'
import { Icon } from '../ui/icons'
import { HeavyLegs, IconButton, Sheet, Stepper } from '../ui/parts'
import { go } from '../ui/router'
import * as store from '../store/store'
import * as w from '../store/workout'
import { STATUS } from './Exercise'

export type Open = null | 'list' | 'menu' | 'swap' | 'hurt' | 'note' | 'usual'
interface Props { session: Session; ex: ExLog; onClose: () => void }

export function ListSheet({ session, onClose, move }: { session: Session; onClose: () => void; move: (n: number) => void }) {
  const list = visible(session)
  const jump = (n: number) => { move(n); onClose() }
  return (
    <Sheet title="All exercises" onClose={onClose}>
      <ol className="jump">
        <li><button type="button" className="jump-main" aria-current={session.pos === -1} onClick={() => jump(-1)}><span>Warm-up</span></button></li>
        {list.map((e, i) => (
          <li key={e.uid}>
            <button type="button" className="jump-main" aria-current={session.pos === i} onClick={() => jump(i)}>
              <span>{e.name}</span>
              <small>{e.status !== 'open' ? STATUS[e.status] : isFinished(e) ? <><Icon name="check" size={16} /> Done</> : `${doneWork(e).length} of ${e.planned} sets`}</small>
            </button>
            <IconButton icon="up" label={`Move ${e.name} up`} disabled={i === 0} onClick={() => w.moveExercise(session.id, e.uid, -1)} />
            <IconButton icon="down" label={`Move ${e.name} down`} disabled={i === list.length - 1} onClick={() => w.moveExercise(session.id, e.uid, 1)} />
          </li>
        ))}
        <li><button type="button" className="jump-main" aria-current={session.pos === list.length} onClick={() => jump(list.length)}><span>Finish</span></button></li>
      </ol>
      {session.day === 'fri' && <HeavyLegs on={session.heavyLegs} onChange={(v) => w.setHeavyLegs(session.id, v)} />}
    </Sheet>
  )
}

export function MenuSheet({ session, ex, onClose, open }: Props & { open: (o: Open) => void }) {
  const list = visible(session)
  const at = list.findIndex((e) => e.uid === ex.uid)
  const act = (fn: () => void) => () => { fn(); onClose() }
  const last = ex.sets.findLast((s) => s.kind === 'work')
  return (
    <Sheet title={ex.name} onClose={onClose}>
      <div className="menu">
        <button type="button" onClick={act(() => w.addSet(session.id, ex.uid))}><Icon name="plus" />Add a set</button>
        <button type="button" disabled={!last} onClick={act(() => { w.removeSet(session.id, ex.uid); store.toast(last?.done ? 'Finished set removed' : 'Set removed', () => store.undo(session.id)) })}><Icon name="minus" />Remove last set</button>
        <button type="button" onClick={() => open('note')}><Icon name="note" />{ex.note ? 'Edit note' : 'Add a note'}</button>
        <button type="button" disabled={at === 0} onClick={act(() => w.moveExercise(session.id, ex.uid, -1))}><Icon name="up" />Do it earlier</button>
        <button type="button" disabled={at === list.length - 1} onClick={act(() => w.moveExercise(session.id, ex.uid, 1))}><Icon name="down" />Do it later</button>
        {!ex.skill && <button type="button" onClick={() => open('usual')}><Icon name="save" />My usual weight</button>}
      </div>
      <p className="muted small">Rest after each set: {restFor(ex, store.getState().settings.rest)} s. Change it in Settings.</p>
    </Sheet>
  )
}

export function SwapSheet({ session, ex, onClose }: Props) {
  const started = doneWork(ex).length
  return (
    <Sheet title="Swap exercise" onClose={onClose}>
      <p className="muted">Same muscles, with what your gym has. {started ? `Your ${started} finished ${started === 1 ? 'set stays' : 'sets stay'} saved.` : 'A swap never changes weight suggestions.'}</p>
      <div className="menu">
        {w.swapsFor(ex).filter((s) => s.id !== ex.exId).map((s) => (
          <button type="button" key={s.id} onClick={() => { w.swapExercise(session.id, ex.uid, s); onClose() }}>
            <Icon name="swap" /><span><b>{s.name}</b><small>{s.tip}</small></span>
          </button>
        ))}
      </div>
      {ex.swappedFrom && !started && <p className="muted small">To go back to {ex.swappedFrom}, use Undo at the top.</p>}
    </Sheet>
  )
}

const PLACES = ['Shin', 'Knee', 'Hip or groin', 'Lower back', 'Shoulder', 'Elbow', 'Wrist', 'Ankle or foot']

export function HurtSheet({ session, ex, onClose, open }: Props & { open: (o: Open) => void }) {
  const [where, setWhere] = useState(ex.hurtWhere ?? '')
  const [saved, setSaved] = useState(false)
  if (saved) return (
    <Sheet title="Stop this exercise" onClose={onClose}>
      <p>Saved. It is best to stop {ex.name.toLowerCase()} for today. Your finished sets are kept.</p>
      {where === 'Shin' && <button type="button" className="link" onClick={() => go('more/shin')}>When to see a doctor about shins</button>}
      <div className="stack">
        <button type="button" className="btn primary wide" onClick={() => open('swap')}><Icon name="swap" />Swap it</button>
        <button type="button" className="btn wide" onClick={() => { w.setPos(session.id, session.pos + 1); onClose() }}><Icon name="skip" />Skip it</button>
      </div>
    </Sheet>
  )
  return (
    <Sheet title="Where does it hurt?" onClose={onClose}>
      <div className="chips">{PLACES.map((p) => <button type="button" key={p} aria-pressed={where === p} onClick={() => setWhere(p)}>{p}</button>)}</div>
      <label className="field">Somewhere else<input type="text" maxLength={60} value={PLACES.includes(where) ? '' : where} onChange={(e) => setWhere(e.target.value)} /></label>
      <button type="button" className="btn primary wide" disabled={!where.trim()} onClick={() => { w.markHurt(session.id, ex.uid, where.trim()); setSaved(true) }}>Save and stop</button>
    </Sheet>
  )
}

export function UsualSheet({ ex, onClose }: { ex: ExLog; onClose: () => void }) {
  const { meta, settings } = store.useStore()
  return (
    <Sheet title="My usual weight" onClose={onClose}>
      <p className="muted">What you normally use for {ex.name.toLowerCase()}. Weeks 1 and 2 take 60-70% and 80% of it.</p>
      <Stepper label="Usual weight" unit="kg" decimal value={meta.usual[ex.exId] ?? null} step={settings.step} onChange={(v) => {
        const usual = { ...store.getState().meta.usual }
        if (v) usual[ex.exId] = v
        else delete usual[ex.exId]
        store.updateMeta({ usual })
      }} />
      <button type="button" className="btn primary wide" onClick={onClose}>Done</button>
    </Sheet>
  )
}
