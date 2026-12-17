import { LADDERS, type LadderId } from '../data/plan'
import { doneWork, isFinished } from './program'
import type { ExLog, Session } from './types'

/** Did this exercise pass the test of the step it was trained on? */
export function passesTest(log: ExLog): boolean {
  if (!log.skill || log.skill.mode !== 'main' || log.swappedFrom || !isFinished(log)) return false
  const ladder = LADDERS[log.skill.ladder]
  const step = ladder.steps[log.skill.step - 1]
  const test = step?.test
  if (!test) return false
  const sets = doneWork(log)
  // Always the full number of sets, even when the week plans fewer.
  if (sets.length < ladder.testSets) return false
  return sets.every((s) => {
    const value = (step.unit === 'sec' ? s.secs : s.reps) ?? 0
    if (value < test.value) return false
    if (test.lowering && (s.lowering ?? 0) < test.lowering) return false
    if (test.littleHelp && s.help !== 'little') return false
    return true
  })
}

export interface StepUp { ladder: LadderId; from: number; to: number }

/** Step-ups a finished session earned, for steps that are still current. */
export function earnedStepUps(session: Session, ladders: Record<LadderId, number>): StepUp[] {
  if (session.status !== 'done') return []
  return session.exercises
    .filter((e) => e.skill && e.skill.step === ladders[e.skill.ladder] && passesTest(e))
    .map((e) => ({ ladder: e.skill!.ladder, from: e.skill!.step, to: e.skill!.step + 1 }))
}

/** The same offer, taken from the newest main-day log, for the Progress screen. */
export function pendingStepUp(ladder: LadderId, sessions: Session[], ladders: Record<LadderId, number>): StepUp | null {
  const newest = sessions
    .filter((s) => s.status === 'done' && s.exercises.some((e) => e.skill?.ladder === ladder && e.skill.mode === 'main'))
    .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt)[0]
  return newest ? (earnedStepUps(newest, ladders).find((u) => u.ladder === ladder) ?? null) : null
}
