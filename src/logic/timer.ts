/** All timers store timestamps, never a running count, so they survive a locked or restarted phone. */
export interface RestTimer { startedAt: number; endsAt: number; label: string; beeped: boolean }

export const startRest = (secs: number, label: string, now: number): RestTimer =>
  ({ startedAt: now, endsAt: now + secs * 1000, label, beeped: false })

export interface RestState { done: boolean; left: number; overdue: number; progress: number }

export function restState(t: RestTimer, now: number): RestState {
  const ms = t.endsAt - now
  const total = Math.max(1, t.endsAt - t.startedAt)
  return {
    done: ms <= 0,
    left: Math.max(0, Math.ceil(ms / 1000)),
    overdue: Math.max(0, Math.floor(-ms / 1000)),
    progress: Math.min(1, Math.max(0, (now - t.startedAt) / total)),
  }
}

/** After the end, +15 s starts again from now. */
export function adjustRest(t: RestTimer, secs: number, now: number): RestTimer {
  const endsAt = Math.max(now, Math.max(t.endsAt, secs > 0 ? now : 0) + secs * 1000)
  return { ...t, endsAt, beeped: endsAt <= now }
}

export function clock(secs: number): string {
  const s = Math.max(0, Math.floor(secs))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const tail = `${String(s % 60).padStart(2, '0')}`
  return h ? `${h}:${String(m).padStart(2, '0')}:${tail}` : `${m}:${tail}`
}

export function ago(secs: number): string {
  if (secs < 60) return `${Math.max(0, secs)} s ago`
  const m = Math.floor(secs / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h} h ago` : `${Math.floor(h / 24)} d ago`
}
