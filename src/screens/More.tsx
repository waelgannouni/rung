import { LIFTING_RULES, MUSCLES, RECOVERY, SHIN_DISCLAIMER, SHIN_DOCTOR, SHIN_LATER, SHIN_URGENT, TENDON_RULES } from '../data/guide'
import { DAY_KEYS, PLAN, RAISE_HEAT, SHIN_CARE } from '../data/plan'
import { isDateStr } from '../logic/dates'
import { shinCareCount } from '../logic/shins'
import { beep, unlockSound } from '../ui/device'
import { Icon, type IconName } from '../ui/icons'
import { Choice, Page, Stepper, Switch } from '../ui/parts'
import { go } from '../ui/router'
import * as store from '../store/store'

const LINKS: { to: string; icon: IconName; title: string; text: string }[] = [
  { to: 'warmup', icon: 'timer', title: 'Warm-up guide', text: 'What to do before each session' },
  { to: 'muscles', icon: 'today', title: 'Muscles and tendons', text: 'What each day trains' },
  { to: 'shin', icon: 'hurt', title: 'Shin care', text: 'Exercises and when to see a doctor' },
  { to: 'run', icon: 'play', title: 'Return to running', text: 'Five steps with an interval timer' },
  { to: 'rules', icon: 'list', title: 'Lifting rules', text: 'Sets, effort and when to add weight' },
  { to: 'recovery', icon: 'star', title: 'Fat loss and recovery', text: 'Food, pace and sleep' },
  { to: 'settings', icon: 'gear', title: 'Settings', text: 'Start date, weights, rest times, theme' },
  { to: 'data', icon: 'save', title: 'Backup and data', text: 'Export, import, restore, reset' },
]

export const More = () => (
  <Page title="More">
    <ul className="days">{LINKS.map((l) => (
      <li key={l.to}><button type="button" onClick={() => go(`more/${l.to}`)}><Icon name={l.icon} /><span><b>{l.title}</b><small>{l.text}</small></span><Icon name="right" /></button></li>
    ))}</ul>
  </Page>
)

const DoseList = ({ items }: { items: { name: string; dose: string }[] }) => (
  <ul className="brief">{items.map((m) => <li key={m.name}><span>{m.name}</span><b>{m.dose}</b></li>)}</ul>
)

export const WarmupGuide = () => (
  <Page title="Warm-up guide" back="more">
    <p className="muted">8-12 min before each session. Stop any move that causes shin or joint pain. Long still stretches go after training.</p>
    <section className="card"><h2>1. Raise heat</h2><p>2-3 rounds, no machine needed, no jumping.</p><DoseList items={RAISE_HEAT} /></section>
    <h2 className="sub">2. Day moves</h2>
    {DAY_KEYS.map((k) => <details className="card" key={k} data-day={k}><summary>{PLAN[k].name}<small>{PLAN[k].title}</small><Icon name="down" size={20} /></summary><DoseList items={PLAN[k].warmup} /></details>)}
    <section className="card"><h2>3. Lighter sets</h2><p>First big lift only: 10 reps very light, 5 reps at 50%, 3 reps at 75% of today's weight. The app works out the weights. One light set is enough for later lifts.</p></section>
  </Page>
)

export const Muscles = () => (
  <Page title="Muscles and tendons" back="more">
    {MUSCLES.map((m) => (
      <section className="card edge" key={m.day} data-day={m.day}><h2>{PLAN[m.day].name}</h2><p>{m.muscles}</p><p className="muted small"><b>Tendons:</b> {m.tendons}</p></section>
    ))}
    <section className="card"><h2>Tendons adapt slower than muscles</h2><ul className="bullets">{TENDON_RULES.map((t) => <li key={t}>{t}</li>)}</ul></section>
  </Page>
)

const Facts = ({ title, items }: { title: string; items: { title: string; text: string }[] }) => (
  <Page title={title} back="more"><section className="card"><dl className="terms">{items.map((r) => <div key={r.title}><dt>{r.title}</dt><dd>{r.text}</dd></div>)}</dl></section></Page>
)
export const Rules = () => <Facts title="Lifting rules" items={LIFTING_RULES} />
export const Recovery = () => <Facts title="Fat loss and recovery" items={RECOVERY} />

export function Shin({ date }: { date: string }) {
  const state = store.useStore()
  const done = !!store.dayLog(date).shinCare
  return (
    <Page title="Shin care" back="more">
      <section className="card">
        <h2>3 times a week, if pain-free</h2>
        <DoseList items={SHIN_CARE} />
        <p>{Math.min(3, shinCareCount(state, date))} of 3 done this week. Monday's calf raises count as one.</p>
        <button type="button" className={`btn wide ${done ? '' : 'primary'}`} aria-pressed={done} onClick={() => store.updateDay(date, { shinCare: done ? undefined : true })}><Icon name={done ? 'check' : 'plus'} />{done ? 'Done today' : 'Mark as done today'}</button>
      </section>
      <section className="card result warn">
        <h2>See a doctor first</h2>
        <p>Before any running, jumping or football, if:</p>
        <ul className="bullets">{SHIN_DOCTOR.map((t) => <li key={t}>{t}</li>)}</ul>
        <p><b>{SHIN_URGENT}</b></p>
        <p>{SHIN_LATER}</p>
      </section>
      <section className="card"><h2>Before football or padel</h2><p>Saturday and Sunday open with a short shin check. Any pain means no game that day.</p></section>
      <p className="muted">{SHIN_DISCLAIMER}</p>
    </Page>
  )
}

export function SettingsPage() {
  const { settings, sessions } = store.useStore()
  const set = store.updateSettings
  const rest = (k: 'big' | 'other' | 'abs', label: string) => (
    <Stepper label={label} unit="s" value={settings.rest[k]} step={15} onChange={(v) => { if (v !== null && v >= 5 && v <= 900) set({ rest: { ...store.getState().settings.rest, [k]: v } }) }} />
  )
  return (
    <Page title="Settings" back="more">
      <section className="card">
        <label className="field">Program start date<input type="date" value={settings.startDate} onChange={(e) => { if (isDateStr(e.target.value)) set({ startDate: e.target.value }) }} /></label>
        <p className="muted small">Weeks run Monday to Sunday. {sessions.length ? 'Workouts you already logged keep their week.' : ''}</p>
      </section>
      <section className="card"><Choice label="Weight steps in kg" value={settings.step} options={[0.5, 1, 2.5, 5].map((v) => ({ value: v, label: String(v) }))} onChange={(step) => set({ step })} /></section>
      <section className="card"><Choice label="Theme" value={settings.theme} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }]} onChange={(theme) => set({ theme })} /></section>
      <section className="card">
        <Switch title="Sound" hint="Beeps when a timer ends" on={settings.sound} onChange={(sound) => { set({ sound }); if (sound) { unlockSound(); setTimeout(() => beep(2), 150) } }} />
        <p className="muted small">The beep may not play while the phone is locked or on silent. The time is always right when you come back.</p>
      </section>
      <section className="card"><h2>Rest times</h2><div className="rests">{rest('big', 'Big lifts')}{rest('other', 'Others')}{rest('abs', 'Abs')}</div></section>
    </Page>
  )
}
