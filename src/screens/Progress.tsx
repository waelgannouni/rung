import { useState } from 'react'
import { LADDERS, type LadderId } from '../data/plan'
import { addDays, longDate, mondayOf, shortDate } from '../logic/dates'
import { programWeek } from '../logic/program'
import { bestSet, compareBest, formatBest, weekAverage, type Best } from '../logic/records'
import { pendingStepUp } from '../logic/skills'
import { historyOf } from '../logic/weights'
import { LineChart, WeekBars } from '../ui/Chart'
import { Icon } from '../ui/icons'
import { Empty, IconButton, Page, Stepper } from '../ui/parts'
import { go } from '../ui/router'
import * as store from '../store/store'
import { setSummary } from './Exercise'
import { StepUpCard } from './Done'

export function Progress({ date }: { date: string }) {
  const { sessions, settings } = store.useStore()
  const names = new Map<string, { name: string; last: string; best: Best }>()
  for (const s of sessions) if (s.status === 'done') for (const e of s.exercises) {
    const best = bestSet(e)
    if (!best) continue
    const old = names.get(e.exId)
    names.set(e.exId, {
      name: e.name, last: old && old.last > s.date ? old.last : s.date,
      best: old && compareBest(old.best, best) >= 0 ? old.best : best,
    })
  }
  const list = [...names].sort((a, b) => b[1].last.localeCompare(a[1].last) || a[1].name.localeCompare(b[1].name))
  const now = Math.max(1, programWeek(date, settings.startDate))
  const first = Math.max(1, now - 7)
  const mon = mondayOf(settings.startDate)
  const weeks = Array.from({ length: now - first + 1 }, (_, i) => {
    const start = addDays(mon, (first + i - 1) * 7)
    return { label: `W${first + i}`, value: new Set(sessions.filter((s) => s.status === 'done' && mondayOf(s.slot) === start).map((s) => s.slot)).size }
  })

  return (
    <Page title="Progress">
      <section className="card">
        <h2>Sessions per week</h2>
        {sessions.some((s) => s.status === 'done') ? <WeekBars weeks={weeks} goal={5} /> : <Empty title="No sessions yet">Finish your first workout and it shows up here.</Empty>}
      </section>
      <LadderCard id="pullup" />
      <LadderCard id="dip" />
      <BodyWeight date={date} />
      <section>
        <h2 className="sub">Exercises</h2>
        {list.length ? (
          <ul className="days slim">{list.map(([id, x]) => (
            <li key={id}><button type="button" onClick={() => go(`progress/${id}`)}>
              <span><b>{x.name}</b><small>Best {formatBest(x.best)}</small></span><Icon name="right" />
            </button></li>
          ))}</ul>
        ) : <div className="card"><Empty title="Nothing logged yet">Every exercise you train gets its own chart and history.</Empty></div>}
      </section>
    </Page>
  )
}

function LadderCard({ id }: { id: LadderId }) {
  const { sessions, meta } = store.useStore()
  const ladder = LADDERS[id]
  const now = meta.ladders[id]
  const up = pendingStepUp(id, sessions, meta.ladders)
  const set = (n: number) => store.updateMeta({ ladders: { ...meta.ladders, [id]: n } })
  return (
    <>
      <section className="card">
        <h2>{ladder.name} ladder</h2>
        <ol className="ladder" reversed>
          {ladder.steps.map((s, i) => ({ s, n: i + 1 })).reverse().map(({ s, n }) => (
            <li key={s.name} value={n} className={n === now ? 'now' : n < now ? 'past' : ''} aria-current={n === now ? 'step' : undefined}>
              <span className="rung-n">{n < now ? <Icon name="check" size={18} /> : n}</span>
              <div>
                <b>{s.name}{n === now && <em>Current step</em>}</b>
                {n === now && <small>{s.how}.{s.moveUp && ` Move up at: ${s.moveUp}.`}</small>}
              </div>
            </li>
          ))}
        </ol>
        <div className="row">
          <button type="button" className="btn" disabled={now === 1} onClick={() => set(now - 1)}><Icon name="down" />Step down</button>
          <button type="button" className="btn" disabled={now === 4} onClick={() => set(now + 1)}><Icon name="up" />Step up</button>
        </div>
      </section>
      {up && <StepUpCard key={up.from} up={up} />}
    </>
  )
}

function BodyWeight({ date }: { date: string }) {
  const { days } = store.useStore()
  const today = store.dayLog(date).bodyWeight ?? null
  const [open, setOpen] = useState(false)
  const logs = days.filter((d) => d.bodyWeight).sort((a, b) => a.date.localeCompare(b.date))
  return (
    <section className="card">
      <div className="card-head">
        <div><h2>Body weight</h2><p>{logs.length ? 'Line: 7-day average. Dots: each weigh-in.' : 'Optional. Log it whenever you like.'}</p></div>
        <IconButton icon={open ? 'close' : 'plus'} label={open ? 'Close body weight' : 'Log body weight'} onClick={() => setOpen(!open)} />
      </div>
      {open && <Stepper label="Today" unit="kg" decimal value={today} placeholder={String(logs[logs.length - 1]?.bodyWeight ?? 75)} step={0.1}
        onChange={(v) => { if (v === null || (v >= 1 && v < 999)) store.updateDay(date, { bodyWeight: v ?? undefined }) }} />}
      {logs.length > 1 && <LineChart label="Body weight, 7-day average" unit="kg" points={weekAverage(days)} dots={logs.map((d) => ({ date: d.date, value: d.bodyWeight!, text: '' }))} />}
      {logs.length === 1 && <p className="guide"><b>{logs[0].bodyWeight} kg</b> on {shortDate(logs[0].date)}. One more and you get a chart.</p>}
    </section>
  )
}

export function ExerciseHistory({ id }: { id: string }) {
  const { sessions } = store.useStore()
  const past = historyOf(sessions, id)
  if (!past.length) return <Page title="Exercise" back="progress"><div className="card"><Empty title="Nothing logged yet">Train this exercise and its history shows up here.</Empty></div></Page>
  const { name, unit } = past[0].log
  const byDate = new Map<string, Best>()
  for (const { session, log } of past) {
    const best = bestSet(log)
    const old = byDate.get(session.date)
    if (best && (!old || compareBest(best, old) > 0)) byDate.set(session.date, best)
  }
  const weighted = [...byDate.values()].some((b) => b.weight > 0)
  const points = [...byDate].sort(([a], [b]) => a.localeCompare(b)).map(([date, b]) => ({ date, value: weighted ? b.weight : b.amount, text: formatBest(b) }))
  return (
    <Page title={name} back="progress">
      <section className="card">
        <h2>Best set</h2>
        {points.length > 1 ? <LineChart label={`Best set of ${name}`} unit={weighted ? 'kg' : unit === 'sec' ? 'seconds' : 'reps'} points={points} />
          : <p className="guide"><b>{points[0]?.text}</b> on {shortDate(past[0].session.date)}. Train it once more and you get a chart.</p>}
      </section>
      <section className="card">
        <h2>History</h2>
        <ul className="plan-list">{past.map(({ session, log }) => (
          <li key={log.uid}><button type="button" onClick={() => go(`day/${session.slot}`)}><div><b>{longDate(session.date)}</b><Icon name="right" size={18} /></div><small>{setSummary(log)}{log.note && `. ${log.note}`}</small></button></li>
        ))}</ul>
      </section>
    </Page>
  )
}
