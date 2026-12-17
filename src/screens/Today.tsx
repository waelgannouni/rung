import { useState } from 'react'
import { DAY_KEYS, PLAN, RUN_STEPS, type DayKey } from '../data/plan'
import { addDays, dayKeyOf, diffDays, mondayOf, shortDate } from '../logic/dates'
import { estimateMinutes, isBeforeStart, isEasyCandidate, programWeek, targetText, visible, weekGuide } from '../logic/program'
import { morningCheckDue, runBlocker, shinCareCount } from '../logic/shins'
import type { Session } from '../logic/types'
import { useUpdateReady, applyUpdate } from '../ui/update'
import { Icon } from '../ui/icons'
import { HeavyLegs, Sheet } from '../ui/parts'
import { go } from '../ui/router'
import * as store from '../store/store'
import { draft, slotFor, startWorkout } from '../store/workout'
import { BikeCard, SportCard } from './DayCards'
import { STATUS_ICON, STATUS_TEXT, slotStatus } from './status'

const DAY_MS = 86_400_000

export function Today({ date }: { date: string }) {
  const state = store.useStore()
  const { settings, meta } = state
  const [heavy, setHeavy] = useState(false)
  const [picking, setPicking] = useState(false)
  const key = dayKeyOf(date)
  const day = PLAN[key]
  const week = programWeek(date, settings.startDate)
  const before = isBeforeStart(date, settings.startDate)
  const active = store.activeSession(state)
  const log = store.dayLog(date)
  const status = slotStatus(state, date)
  const done = state.sessions.find((s) => s.slot === date && s.status === 'done')
  const updateReady = useUpdateReady()

  if (before) return <Countdown date={date} />

  const preview = day.kind === 'gym' ? draft(key, date, date, heavy) : null
  const guide = weekGuide(week, meta.easyWeeks[week] === true && isEasyCandidate(week), key)
  const showStart = preview && !active && !done

  return (
    <main className="page today" data-day={key}>
      {updateReady && !active && <button type="button" className="update" onClick={applyUpdate}><Icon name="save" size={20} />Update ready. Tap to restart</button>}
      <header className={`hero ${key === 'fri' ? 'athletic' : ''}`}>
        <p className="hero-day">{day.name}, {shortDate(date)}<span>Week {week}</span></p>
        {day.label && <p className="hero-label">{day.label}</p>}
        <h1>{day.title}</h1>
        {preview && <p className="hero-meta">{visible(preview).length} exercises, about {estimateMinutes(preview, settings.rest)} min</p>}
      </header>
      <WeekBar date={date} />

      {isEasyCandidate(week) && meta.easyWeeks[week] === undefined && (
        <section className="card">
          <h2>Take an easier week?</h2>
          <p>Week {week}. One set less per exercise, same weights. It helps you recover before the next block.</p>
          <div className="row">
            <button type="button" className="btn" onClick={() => store.updateMeta({ easyWeeks: { ...meta.easyWeeks, [week]: false } })}>Keep it normal</button>
            <button type="button" className="btn" onClick={() => store.updateMeta({ easyWeeks: { ...meta.easyWeeks, [week]: true } })}>Easier week</button>
          </div>
        </section>
      )}
      <MorningCheck date={date} />

      {active && <ResumeCard session={active} />}
      {day.kind === 'sport' && <SportCard date={date} check />}

      {preview && (
        <section className="card">
          {done ? <p className="state"><Icon name={STATUS_ICON[status]} />{status === 'done' ? 'Done for today' : 'Saved as partly done'}</p>
            : log.skipped ? <p className="state"><Icon name="dash" />Skipped today. The next session is ready when you are.</p>
            : <p className="guide"><b>{guide.load}.</b> {guide.effort}.</p>}
          {key === 'fri' && showStart && <HeavyLegs on={heavy} onChange={setHeavy} />}
          <ol className="brief">
            {visible(preview).map((e) => <li key={e.uid}><span>{e.name}</span><b>{e.planned} x {targetText(e)}</b></li>)}
          </ol>
          {done && <button type="button" className="btn wide" onClick={() => go(`day/${date}`)}>See what you did</button>}
        </section>
      )}
      {day.bike && <BikeCard date={date} />}
      {meta.running.unlocked && !runBlocker(state, date) && (
        <button type="button" className="card link-card" onClick={() => go('more/run')}><Icon name="timer" /><span><b>Run day possible</b><small>Step {meta.running.step} of {RUN_STEPS.length}. A run replaces a bike ride.</small></span><Icon name="right" /></button>
      )}
      <button type="button" className="card link-card" onClick={() => go('more/shin')}><Icon name="up" /><span><b>Shin care</b><small>{Math.min(3, shinCareCount(state, date))} of 3 this week</small></span><Icon name="right" /></button>
      <BackupReminder />

      <div className="row quiet">
        <button type="button" className="btn" onClick={() => setPicking(true)}>Other sessions</button>
        {!done && !active && <button type="button" className="btn" onClick={() => { store.updateDay(date, { skipped: log.skipped ? undefined : true }) }}>{log.skipped ? 'Undo skip' : 'Skip today'}</button>}
      </div>

      {showStart && <div className="cta"><button type="button" className="btn primary big" onClick={() => go(`workout/${startWorkout(date, { heavyLegs: heavy }).id}`)}><Icon name="play" />Start workout</button></div>}
      {picking && <DayPicker date={date} onClose={() => setPicking(false)} />}
    </main>
  )
}

const ResumeCard = ({ session }: { session: Session }) => (
  <div className="cta" data-day={session.day}>
    <button type="button" className="btn primary big" onClick={() => go(`workout/${session.id}`)}><Icon name="play" />Resume {PLAN[session.day].name}</button>
  </div>
)

/** The training week as plates on a bar. Filled is done, outlined is still planned. */
function WeekBar({ date }: { date: string }) {
  const state = store.useStore()
  const mon = mondayOf(date)
  return (
    <nav className="plates" aria-label="This week">
      {DAY_KEYS.map((k, i) => {
        const d = addDays(mon, i)
        const s = slotStatus(state, d)
        return (
          <button type="button" key={k} data-day={k} className={`plate ${s}`} aria-current={d === date ? 'date' : undefined}
            aria-label={`${PLAN[k].short}: ${PLAN[k].title}, ${STATUS_TEXT[s].toLowerCase()}`} onClick={() => go(`day/${d}`)}>
            <i>{s !== 'planned' && <Icon name={STATUS_ICON[s]} size={18} />}</i><span>{PLAN[k].short}</span>
          </button>
        )
      })}
    </nav>
  )
}

function Countdown({ date }: { date: string }) {
  const { settings } = store.useStore()
  const left = diffDays(date, settings.startDate)
  const updateReady = useUpdateReady()
  const active = store.useStore().sessions.find((s) => s.status === 'active')
  return (
    <main className="page today" data-day="mon">
      {updateReady && !active && <button type="button" className="update" onClick={applyUpdate}><Icon name="save" size={20} />Update ready. Tap to restart</button>}
      <header className="hero">
        <p className="hero-day">Starts {PLAN[dayKeyOf(settings.startDate)].name}, {shortDate(settings.startDate)}</p>
        <h1><span className="count">{left}</span> {left === 1 ? 'day' : 'days'} to go</h1>
        <p className="hero-meta">Have a look at the sessions, and set your usual weights when you open one.</p>
      </header>
      {active && <ResumeCard session={active} />}
      <section>
        <h2 className="sub">Your week</h2>
        <SessionList date={settings.startDate} />
      </section>
      <BackupReminder />
    </main>
  )
}

function SessionList({ date, onPick }: { date: string; onPick?: () => void }) {
  return (
    <ul className="days">
      {DAY_KEYS.map((k: DayKey) => (
        <li key={k} data-day={k}><button type="button" onClick={() => { onPick?.(); go(`day/${slotFor(k, date)}`) }}>
          <span className="bar-mark" /><span><b>{PLAN[k].name}</b><small>{PLAN[k].title}</small></span><Icon name="right" />
        </button></li>
      ))}
    </ul>
  )
}

const DayPicker = ({ date, onClose }: { date: string; onClose: () => void }) => (
  <Sheet title="Pick a session" onClose={onClose}><SessionList date={date} onPick={onClose} /></Sheet>
)

function MorningCheck({ date }: { date: string }) {
  const { days } = store.useStore()
  const due = morningCheckDue(days, date)
  if (!due?.run) return null
  const answer = (pain: boolean) => {
    store.updateDay(due.date, { run: { ...due.run!, morningPain: pain } })
    if (pain) { store.stopRunning(); store.toast('Rest until it is gone. Running is locked again.') }
  }
  return (
    <section className="card">
      <h2>Morning after your run</h2>
      <p>Any shin pain the morning after {shortDate(due.date)}?</p>
      <div className="row">
        <button type="button" className="btn" onClick={() => answer(true)}>Yes, pain</button>
        <button type="button" className="btn" onClick={() => answer(false)}>No pain</button>
      </div>
    </section>
  )
}

function BackupReminder() {
  const { meta, sessions } = store.useStore()
  const now = Date.now()
  const first = Math.min(...sessions.map((s) => s.startedAt))
  const since = meta.lastBackupAt ?? (Number.isFinite(first) ? first : now)
  if (now - since < 14 * DAY_MS || now - (meta.backupSnoozedAt ?? 0) < 14 * DAY_MS) return null
  return (
    <section className="card">
      <h2>Time for a backup</h2>
      <p>{meta.lastBackupAt ? 'Your last one is over 2 weeks old.' : 'You have not made one yet.'} It takes a few seconds.</p>
      <div className="row">
        <button type="button" className="btn" onClick={() => store.updateMeta({ backupSnoozedAt: now })}>Later</button>
        <button type="button" className="btn" onClick={() => go('more/data')}>Back up</button>
      </div>
    </section>
  )
}
