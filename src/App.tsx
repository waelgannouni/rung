import { useEffect, useState, type ReactNode } from 'react'
import { today } from './logic/dates'
import { restState } from './logic/timer'
import * as store from './store/store'
import { beep } from './ui/device'
import { Icon, type IconName } from './ui/icons'
import { go, useRoute } from './ui/router'
import { DataPage } from './screens/Data'
import { Done } from './screens/Done'
import { More, Muscles, Recovery, Rules, SettingsPage, Shin, WarmupGuide } from './screens/More'
import { ExerciseHistory, Progress } from './screens/Progress'
import { Run } from './screens/Run'
import { Today } from './screens/Today'
import { Day, Week } from './screens/Week'
import { Workout } from './screens/Workout'

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: 'today', label: 'Today', icon: 'today' }, { to: 'week', label: 'Week', icon: 'week' },
  { to: 'progress', label: 'Progress', icon: 'progress' }, { to: 'more', label: 'More', icon: 'more' },
]

/** Today's date, refreshed at midnight and when the app comes back. */
function useToday() {
  const [date, setDate] = useState(() => today())
  useEffect(() => {
    const check = () => setDate(today())
    const id = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check) }
  }, [])
  return date
}

function useTheme(ready: boolean, theme: 'dark' | 'light' | 'system') {
  useEffect(() => {
    if (!ready) return
    const light = matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const t = theme === 'system' ? (light.matches ? 'light' : 'dark') : theme
      document.documentElement.dataset.theme = t
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#eceef1' : '#15171b')
      // index.html reads this before the first paint, so the theme never flashes.
      try { localStorage.setItem('rung-theme', t) } catch { /* storage is blocked */ }
    }
    apply()
    light.addEventListener('change', apply)
    return () => light.removeEventListener('change', apply)
  }, [ready, theme])
}

/** Beeps once when rest ends, on any screen. A late return stays quiet and shows how long ago it was. */
function useRestAlarm() {
  const { rest, settings } = store.useStore()
  useEffect(() => {
    if (!rest || rest.beeped) return
    const check = () => {
      const r = restState(rest, Date.now())
      if (!r.done) return
      store.setRest({ ...rest, beeped: true })
      if (settings.sound && r.overdue < 3) beep()
    }
    check()
    const id = setInterval(check, 200)
    return () => clearInterval(id)
  }, [rest, settings.sound])
}

function screen(tab: string, arg: string | undefined, date: string): ReactNode {
  switch (tab) {
    case 'workout': return <Workout key={arg} id={arg ?? ''} />
    case 'done': return <Done key={arg} id={arg ?? ''} />
    case 'week': return <Week date={date} shown={arg} />
    case 'day': return <Day key={arg} slot={arg ?? ''} date={date} />
    case 'progress': return arg ? <ExerciseHistory id={arg} /> : <Progress date={date} />
    case 'more':
      switch (arg) {
        case 'warmup': return <WarmupGuide />
        case 'muscles': return <Muscles />
        case 'shin': return <Shin date={date} />
        case 'run': return <Run date={date} />
        case 'rules': return <Rules />
        case 'recovery': return <Recovery />
        case 'settings': return <SettingsPage />
        case 'data': return <DataPage />
        default: return <More />
      }
    default: return <Today key={date} date={date} />
  }
}

export function App() {
  const state = store.useStore()
  const [tab, arg] = useRoute()
  const date = useToday()
  useTheme(state.ready, state.settings.theme)
  useRestAlarm()

  if (state.fatal) return (
    <main className="page"><h1>Storage is not available</h1><p>The app could not open its storage, so nothing can be saved. Close other tabs of this app, turn off private browsing, then open it again.</p><p className="muted small">{state.fatal}</p></main>
  )
  if (!state.ready) return null

  const full = tab === 'workout' || tab === 'done' || (tab === 'more' && arg === 'run' && !!state.run)
  const on = tab === 'day' ? 'week' : TABS.some((t) => t.to === tab) ? tab : 'today'
  const { toast } = state
  return (
    <div className={`app ${full ? 'full' : ''}`}>
      {(state.saveError || state.outdated) && (
        <p className="banner" role="alert">{state.outdated ? 'The app was updated in another tab. Close this one to keep logging.' : 'Your last change could not be saved. Free some space on the phone, then tap again.'}</p>
      )}
      {screen(tab, arg, date)}
      {!full && (
        <nav className="tabs" aria-label="Main">
          {TABS.map((t) => <button type="button" key={t.to} aria-current={on === t.to ? 'page' : undefined} onClick={() => go(t.to)}><Icon name={t.icon} />{t.label}</button>)}
        </nav>
      )}
      <div className="toast-area" role="status" aria-live="polite">
        {toast && <div className="toast" key={toast.key}><span>{toast.text}</span>{toast.undo && <button type="button" onClick={() => { toast.undo!(); store.set({ toast: null }) }}>Undo</button>}</div>}
      </div>
    </div>
  )
}
