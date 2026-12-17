import { PLAN } from '../data/plan'
import { dayKeyOf } from '../logic/dates'
import { isComplete, workStarted } from '../logic/program'
import type { AppData } from '../logic/types'
import type { IconName } from '../ui/icons'

export type DayStatus = 'done' | 'partly' | 'planned' | 'skipped'

export const STATUS_TEXT: Record<DayStatus, string> = { done: 'Done', partly: 'Partly done', planned: 'Planned', skipped: 'Skipped' }
export const STATUS_ICON: Record<DayStatus, IconName> = { done: 'check', partly: 'half', planned: 'circle', skipped: 'dash' }

export function slotStatus(data: AppData, slot: string): DayStatus {
  const log = data.days.find((d) => d.date === slot)
  if (PLAN[dayKeyOf(slot)].kind === 'sport') return log?.sport === 'played' ? 'done' : log?.sport || log?.skipped ? 'skipped' : 'planned'
  const sessions = data.sessions.filter((s) => s.slot === slot)
  if (sessions.some(isComplete)) return 'done'
  if (sessions.some((s) => s.status === 'done' || workStarted(s))) return 'partly'
  return log?.skipped ? 'skipped' : 'planned'
}
