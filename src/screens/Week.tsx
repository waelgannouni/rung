import { useState } from 'react'
import { DAY_KEYS, PLAN, RUN_STEPS } from '../data/plan'
import { addDays, dayKeyOf, isDateStr, longDate, mondayOf, shortDate } from '../logic/dates'
import { doneWork, durationMs, programWeek, targetText, visible, weekGuide } from '../logic/program'
import { workSetCount } from '../logic/records'
import type { Session } from '../logic/types'
import { Icon } from '../ui/icons'
import { IconButton, Page, Sheet } from '../ui/parts'
import { go } from '../ui/router'
import * as store from '../store/store'
import { draft, startWorkout } from '../store/workout'
import { BikeCard, SportCard } from './DayCards'
import { STATUS, setSummary } from './Exercise'
import { STATUS_ICON, STATUS_TEXT, slotStatus } from './status'

export function Week({ date, shown }: { date: string; shown?: string }) {
  const state = store.useStore()
  const mon = mondayOf(isDateStr(shown) ? shown : date)
  const n = programWeek(mon, state.settings.startDate)
  const here = mon === mondayOf(date)
  return (
    <main className="page">
      <header className="week-head">
        <IconButton icon="left" label="Week before" onClick={() => go(`week/${addDays(mon, -7)}`)} />
        <div><h1>{n > 0 ? `Week ${n}` : 'Before the start'}</h1><p>{shortDate(mon)} to {shortDate(addDays(mon, 6))}</p></div>
        <IconButton icon="right" label="Week after" onClick={() => go(`week/${addDays(mon, 7)}`)} />
      </header>
      {!here && <button type="button" className="btn wide" onClick={() => go('week')}>Back to this week</button>}
      {n > 0 && <p className="muted">{weekGuide(n, state.meta.easyWeeks[n] === true).load}. {weekGuide(n, state.meta.easyWeeks[n] === true).effort}.</p>}
      <ul className="days">
        {DAY_KEYS.map((k, i) => {
          const d = addDays(mon, i)
          const s = slotStatus(state, d)
          const log = state.days.find((x) => x.date === d)
          const extra = [log?.bike && 'bike', log?.run && 'run', log?.shinCare && 'shin care'].filter(Boolean).join(', ')
          return (
            <li key={k} data-day={k}><button type="button" aria-current={d === date ? 'date' : undefined} onClick={() => go(`day/${d}`)}>
              <span className="bar-mark" />
              <span><b>{PLAN[k].name} <small>{shortDate(d)}</small></b><small>{PLAN[k].title}{extra && ` + ${extra}`}</small></span>
              <span className={`status ${s}`}><Icon name={STATUS_ICON[s]} size={18} />{STATUS_TEXT[s]}</span>
            </button></li>
          )
        })}
      </ul>
    </main>
  )
}

export function Day({ slot, date }: { slot: string; date: string }) {
  const state = store.useStore()
  const [deleting, setDeleting] = useState(false)
  if (!isDateStr(slot)) return <Page title="Day" back="week"><p>This day does not exist.</p></Page>
  const key = dayKeyOf(slot)
  const day = PLAN[key]
  const log = store.dayLog(slot)
  const week = programWeek(slot, state.settings.startDate)
  const status = slotStatus(state, slot)
  const active = store.activeSession(state)
  const session = state.sessions.filter((s) => s.slot === slot).sort((a, b) => b.startedAt - a.startedAt)[0]
  const past = slot < date
  const plan = day.kind === 'gym' ? draft(key, slot) : null
  const start = (backfill: boolean) => go(`workout/${startWorkout(slot, { backfill }).id}`)

  return (
    <Page title={day.name} back={mondayOf(slot) === mondayOf(date) ? 'week' : `week/${slot}`} day={key}>
      <div className="day-top">
        <p className="day-title">{day.title}</p>
        <p className="muted">{longDate(slot)}{week > 0 ? `, week ${week}` : ''}</p>
        <span className={`status ${status}`}><Icon name={STATUS_ICON[status]} size={18} />{STATUS_TEXT[status]}</span>
      </div>

      {session ? <Logged session={session} /> : plan && (
        <section className="card">
          <p className="guide"><b>{weekGuide(week, plan.easy, key).load}.</b> {weekGuide(week, plan.easy, key).effort}.</p>
          <ul className="plan-list">{plan.exercises.map((e) => (
            <li key={e.uid}><div><b>{e.name}</b><b>{e.planned} x {targetText(e)}</b></div><small>{e.tip}</small></li>
          ))}</ul>
        </section>
      )}
      {day.kind === 'sport' && <SportCard date={slot} check={slot === date} />}
      {day.bike && slot <= date && <BikeCard date={slot} />}
      {log.run && <section className="card"><p className="state"><Icon name="check" />Run, step {log.run.step} of {RUN_STEPS.length}{log.run.pain || log.run.morningPain ? ', with pain' : ''}</p></section>}

      <div className="stack">
        {session && <button type="button" className="btn primary wide" onClick={() => go(`workout/${session.id}`)}>{session.status === 'active' ? 'Resume workout' : 'Edit workout'}</button>}
        {session && <button type="button" className="btn wide" onClick={() => setDeleting(true)}><Icon name="trash" />Delete workout</button>}
        {!session && plan && (active
          ? <button type="button" className="btn primary wide" onClick={() => go(`workout/${active.id}`)}>Finish {PLAN[active.day].name} first</button>
          : <>
            <button type="button" className="btn primary wide" onClick={() => start(false)}><Icon name="play" />{slot === date ? 'Start workout' : 'Start it now'}</button>
            {past && <button type="button" className="btn wide" onClick={() => start(true)}>Log it as done on {shortDate(slot)}</button>}
          </>)}
        {!session && <button type="button" className="btn wide" onClick={() => store.updateDay(slot, { skipped: log.skipped ? undefined : true, sport: undefined })}>{log.skipped ? 'Undo skip' : 'Mark as skipped'}</button>}
      </div>

      {deleting && session && (
        <Sheet title="Delete this workout?" onClose={() => setDeleting(false)}>
          <p>{workSetCount(session)} logged sets will be removed. You can undo this for a few seconds.</p>
          <div className="row">
            <button type="button" className="btn" onClick={() => setDeleting(false)}>Keep it</button>
            <button type="button" className="btn danger" onClick={() => {
              const old = store.removeSession(session.id)
              if (session.status === 'active') store.setRest(null)
              setDeleting(false)
              store.toast('Workout deleted', () => { if (old) store.putSession(old) })
            }}>Delete</button>
          </div>
        </Sheet>
      )}
    </Page>
  )
}

function Logged({ session }: { session: Session }) {
  const ms = durationMs(session)
  return (
    <section className="card">
      <p className="guide">
        {session.date !== session.slot && <>Done on {shortDate(session.date)}. </>}
        <b>{workSetCount(session)} sets</b>{ms !== null && `, ${Math.max(1, Math.round(ms / 60_000))} min`}{session.effort && `, effort ${session.effort} of 5`}
      </p>
      <ul className="plan-list">{visible(session).map((e) => (
        <li key={e.uid}>
          <div><b>{e.name}</b><span>{e.status !== 'open' ? STATUS[e.status] : `${doneWork(e).length} of ${e.planned} sets`}</span></div>
          <small>{doneWork(e).length ? setSummary(e) : 'No sets'}{e.hurtWhere && `. Pain: ${e.hurtWhere.toLowerCase()}`}{e.note && `. ${e.note}`}</small>
        </li>
      ))}</ul>
      {session.note && <p className="quote">{session.note}</p>}
    </section>
  )
}
