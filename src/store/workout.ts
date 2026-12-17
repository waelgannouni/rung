/** Everything that can happen during a workout. Each step is saved at once. */
import { LADDERS, PLAN, isSkill, type DayKey, type Swap } from '../data/plan'
import { mondayOf, weekdayIndex, addDays, today } from '../logic/dates'
import { buildSession, newSet, restFor, visible } from '../logic/program'
import type { ExLog, Session, SetLog } from '../logic/types'
import { historyOf, type LighterSet } from '../logic/weights'
import { activeSession, beginRest, changeSession, currentData, dayLog, getState, putSession, setHold, setRest, updateDay } from './store'
import { DAY_KEYS } from '../data/plan'

/** Open sets start with last time's numbers. Suggestions are shown, never filled in. */
export function prefill(e: ExLog, session: Session, sessions: Session[]): ExLog {
  const last = historyOf(sessions, e.exId, session)[0]
  const past = last ? last.log.sets.filter((s) => s.kind === 'work' && s.done) : []
  const step = e.skill ? LADDERS[e.skill.ladder].steps[e.skill.step - 1] : null
  let n = 0
  return {
    ...e,
    sets: e.sets.map((s) => {
      if (s.done || s.kind === 'warmup') return s
      const from = past[n++] ?? past[past.length - 1]
      return {
        ...s, weight: from?.weight ?? null,
        reps: e.unit === 'reps' ? (from?.reps ?? e.min) : null,
        secs: e.unit === 'sec' ? (from?.secs ?? e.min) : null,
        ...(step?.lowering ? { lowering: from?.lowering ?? 3 } : {}),
        ...(step?.assisted ? { help: from?.help ?? null, assist: from?.assist ?? null } : {}),
      }
    }),
  }
}

/** The session as planned, without saving it. */
export function draft(day: DayKey, slot: string, date = slot, heavyLegs = false): Session {
  const data = currentData()
  const s = buildSession(data, { day, slot, date, now: Date.now(), heavyLegs })
  return { ...s, exercises: s.exercises.map((e) => prefill(e, s, data.sessions)) }
}

export const slotFor = (day: DayKey, date: string) => addDays(mondayOf(date), DAY_KEYS.indexOf(day))
export const dayOfSlot = (slot: string) => DAY_KEYS[weekdayIndex(slot)]

export function startWorkout(slot: string, o: { backfill?: boolean; heavyLegs?: boolean } = {}): Session {
  const open = activeSession()
  if (open) return open
  const s = { ...draft(dayOfSlot(slot), slot, o.backfill ? slot : today(), o.heavyLegs), backfill: !!o.backfill }
  if (o.backfill) s.pos = 0
  putSession(s)
  if (dayLog(slot).skipped) updateDay(slot, { skipped: undefined })
  setRest(null)
  return s
}

export const setPos = (id: string, pos: number) => {
  changeSession(id, (s) => ({ ...s, pos: Math.max(-1, Math.min(visible(s).length, pos)) }))
}

export const editExercise = (id: string, uid: string, fn: (e: ExLog) => ExLog, label?: string) =>
  changeSession(id, (s) => ({ ...s, exercises: s.exercises.map((e) => (e.uid === uid ? fn(e) : e)) }), label)

/** A changed weight carries on to the later open sets that had the same weight. */
export const editSet = (id: string, uid: string, setId: string, patch: Partial<SetLog>) =>
  editExercise(id, uid, (e) => {
    const at = e.sets.findIndex((x) => x.id === setId)
    const old = e.sets[at]
    return {
      ...e, sets: e.sets.map((x, i) => {
        if (i === at) return { ...x, ...patch }
        const follows = 'weight' in patch && !old.done && i > at && !x.done && x.kind === 'work' && x.weight === old.weight
        return follows ? { ...x, weight: patch.weight! } : x
      }),
    }
  })

export type TickResult = 'ok' | 'need-weight' | 'need-amount'

export function tickSet(id: string, uid: string, setId: string, patch: Partial<SetLog> = {}): TickResult {
  const session = getState().sessions.find((s) => s.id === id)!
  const ex = session.exercises.find((e) => e.uid === uid)!
  const set = { ...ex.sets.find((x) => x.id === setId)!, ...patch }
  const done = !set.done
  if (done && ex.load === 'weight' && set.weight === null) return 'need-weight'
  if (done && !(ex.unit === 'sec' ? set.secs : set.reps)) return 'need-amount'
  const live = session.status === 'active' && !session.backfill
  changeSession(id, (s) => ({
    ...s, lastSetAt: done && live ? Date.now() : s.lastSetAt,
    exercises: s.exercises.map((e) => {
      if (e.uid !== uid) return e
      return { ...e, status: 'open', sets: e.sets.map((x) => (x.id === setId ? { ...set, done } : x)) }
    }),
  }), done ? 'Set ticked' : 'Set reopened')
  if (live) {
    if (done) beginRest(restFor(ex, getState().settings.rest), ex.name)
    else setRest(null)
  }
  return 'ok'
}

export function tickLighter(id: string, uid: string, set: LighterSet, index: number) {
  const session = getState().sessions.find((s) => s.id === id)!
  const ex = session.exercises.find((e) => e.uid === uid)!
  const key = `${uid}-light-${index}`
  const was = ex.sets.some((x) => x.id === key)
  editExercise(id, uid, (e) => ({
    ...e,
    sets: was ? e.sets.filter((x) => x.id !== key)
      : [{ ...newSet('warmup', { weight: set.weight, reps: set.reps }), id: key, done: true }, ...e.sets],
  }), 'Lighter set')
  if (session.status === 'active' && !session.backfill && !was) beginRest(getState().settings.rest.other, 'Lighter set')
}

export const addSet = (id: string, uid: string) => editExercise(id, uid, (e) => {
  const last = e.sets.findLast((s) => s.kind === 'work')
  return { ...e, sets: [...e.sets, newSet('work', last ? { ...last } : { reps: e.unit === 'reps' ? e.min : null, secs: e.unit === 'sec' ? e.min : null })] }
}, 'Set added')

export const removeSet = (id: string, uid: string) => editExercise(id, uid, (e) => {
  const at = e.sets.findLastIndex((s) => s.kind === 'work')
  return at < 0 ? e : { ...e, sets: e.sets.filter((_, i) => i !== at) }
}, 'Set removed')

/** Runs a change to the list and keeps the same exercise on screen. */
function restack(id: string, fn: (s: Session) => { exercises?: ExLog[]; heavyLegs?: boolean; focus?: string }, label: string) {
  changeSession(id, (s) => {
    const current = visible(s)[s.pos]?.uid
    const { focus, ...patch } = fn(s)
    const next = { ...s, ...patch }
    const at = visible(next).findIndex((e) => e.uid === (focus ?? current))
    return { ...next, pos: s.pos < 0 ? s.pos : at >= 0 ? at : Math.min(s.pos, visible(next).length) }
  }, label)
}

export const swapsFor = (e: ExLog): Swap[] => {
  for (const d of DAY_KEYS) {
    const item = PLAN[d].items.find((i) => i.id === e.planId)
    if (item) return isSkill(item) ? LADDERS[item.skill].swaps : item.swaps
  }
  return []
}

/** Finished sets stay with the exercise they were done on. The swap gets the sets that are left. */
export function swapExercise(id: string, uid: string, swap: Swap) {
  setHold(null)
  restack(id, (s) => {
    const at = s.exercises.findIndex((e) => e.uid === uid)
    const old = s.exercises[at]
    const done = old.sets.filter((x) => x.kind === 'work' && x.done).length
    const timed = old.unit === 'sec'
    const planned = Math.max(1, old.planned - done)
    const timedSwap = timed && !!swap.timed
    const reps = old.skill ? { min: 8, max: 12 } : timed && !timedSwap ? { min: 10, max: 12 } : { min: old.min, max: old.max }
    const fresh = newSet().id
    const next = prefill({
      uid: `${old.uid}-${fresh}`, planId: old.planId, exId: swap.id, name: swap.name, tip: swap.tip, load: swap.load,
      unit: timedSwap ? 'sec' : 'reps', ...reps, per: old.per, total: old.total, big: old.big, abs: old.abs, heavyLegs: old.heavyLegs,
      planned, swappedFrom: old.name, status: 'open', sets: Array.from({ length: planned }, () => newSet()),
    }, s, getState().sessions)
    const keep = done > 0 || old.status === 'hurt' || old.sets.some((x) => x.done)
    const exercises = [...s.exercises]
    exercises.splice(at, 1, ...(keep ? [{ ...old, status: old.status === 'hurt' ? 'hurt' as const : 'swapped' as const }, next] : [next]))
    return { exercises, focus: next.uid }
  }, 'Exercise swapped')
}

export const skipExercise = (id: string, uid: string) => {
  setHold(null)
  editExercise(id, uid, (e) => ({ ...e, status: e.status === 'skipped' ? 'open' : 'skipped' }), 'Exercise skipped')
}

export const markHurt = (id: string, uid: string, where: string) => {
  setHold(null)
  editExercise(id, uid, (e) => ({ ...e, status: 'hurt', hurtWhere: where }), 'Pain saved')
}

export const moveExercise = (id: string, uid: string, dir: -1 | 1) => restack(id, (s) => {
  const shown = visible(s)
  const other = shown[shown.findIndex((e) => e.uid === uid) + dir]
  if (!other) return {}
  const exercises = [...s.exercises]
  const a = exercises.findIndex((e) => e.uid === uid), b = exercises.findIndex((e) => e.uid === other.uid)
  ;[exercises[a], exercises[b]] = [exercises[b], exercises[a]]
  return { exercises }
}, 'Order changed')

export const setHeavyLegs = (id: string, on: boolean) => restack(id, () => ({ heavyLegs: on }), 'Legs option changed')

export function finishWorkout(id: string) {
  setRest(null)
  setHold(null)
  changeSession(id, (s) => ({ ...s, status: 'done', finishedAt: s.finishedAt ?? Date.now() }))
}
