/**
 * The training plan. This is the only file to edit to change exercises.
 *
 * Rules that depend on the week (sets in week 1, easier weeks, rest times)
 * live in src/logic/program.ts. Keep each exercise `id` stable: history and
 * records are stored under it.
 */

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
export type LadderId = 'pullup' | 'dip'

/** weight: needs a load. bodyweight: load is optional. */
export type Load = 'weight' | 'bodyweight'

export interface Swap {
  id: string
  name: string
  tip: string
  load: Load
  /** Held for seconds, like the exercise it replaces. */
  timed?: boolean
}

export interface Exercise {
  id: string
  name: string
  sets: number
  /** Reps, or seconds when unit is "sec". */
  min: number
  max: number
  unit: 'reps' | 'sec'
  per?: 'leg' | 'side' | 'arm'
  /** Reps are the total of both sides (Russian twist). */
  total?: boolean
  tip: string
  load: Load
  big?: boolean
  abs?: boolean
  /** Hidden on Friday when "Legs still heavy?" is on. */
  heavyLegs?: boolean
  swaps: Swap[]
}

export interface SkillSlot {
  id: string
  skill: LadderId
  mode: 'main' | 'practice'
  name: string
  sets: number
  optionalSets?: number
  tip: string
}

export type PlanItem = Exercise | SkillSlot
export const isSkill = (i: PlanItem): i is SkillSlot => 'skill' in i

export interface WarmupMove {
  name: string
  dose: string
  /** Dropped when "Legs still heavy?" is on. */
  heavyLegs?: boolean
}

export interface TrainingDay {
  key: DayKey
  name: string
  short: string
  title: string
  kind: 'gym' | 'sport'
  label?: string
  items: PlanItem[]
  warmup: WarmupMove[]
  bike?: boolean
}

export const DAY_KEYS: DayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']

export const DEFAULT_START = '2026-12-21'

const w = (id: string, name: string, tip: string): Swap => ({ id, name, tip, load: 'weight' })
const bw = (id: string, name: string, tip: string): Swap => ({ id, name, tip, load: 'bodyweight' })
const timed = (s: Swap): Swap => ({ ...s, timed: true })

export const RAISE_HEAT: WarmupMove[] = [
  { name: 'March in place', dose: '45 s' },
  { name: 'Bodyweight squats', dose: '10' },
  { name: 'Hip hinges', dose: '10' },
  { name: 'Arm circles', dose: '10 each way' },
]

export const PLAN: Record<DayKey, TrainingDay> = {
  mon: {
    key: 'mon', name: 'Monday', short: 'Mon', title: 'Legs + abs', kind: 'gym',
    items: [
      { id: 'smith-squat', name: 'Smith machine squat', sets: 3, min: 6, max: 8, unit: 'reps', big: true, load: 'weight',
        tip: 'Feet slightly forward, 2-3s down',
        swaps: [w('leg-press', 'Leg press', 'Feet hip width, lower back stays on the pad'), w('goblet-squat', 'Dumbbell goblet squat', 'Dumbbell at your chest, sit between your hips')] },
      { id: 'leg-curl', name: 'Leg curls', sets: 3, min: 10, max: 12, unit: 'reps', load: 'weight',
        tip: 'Slow on the way down',
        swaps: [w('db-leg-curl', 'Lying dumbbell leg curl', 'Dumbbell between your feet, hips pressed into the bench'), w('smith-rdl', 'Smith machine RDL', 'Push hips back, flat back, soft knees')] },
      { id: 'reverse-lunge', name: 'Reverse lunges', sets: 3, min: 8, max: 10, unit: 'reps', per: 'leg', load: 'bodyweight',
        tip: 'Step back, back knee close to floor',
        swaps: [bw('split-squat', 'Split squat', 'Feet stay in place, lower straight down'), w('smith-reverse-lunge', 'Smith machine reverse lunge', 'Front foot slightly ahead of the bar')] },
      { id: 'sl-rdl', name: 'Single-leg dumbbell RDL', sets: 3, min: 8, max: 12, unit: 'reps', per: 'leg', load: 'weight',
        tip: 'Hips square, flat back, soft knee',
        swaps: [w('kickstand-rdl', 'Kickstand dumbbell RDL', 'Back toes on the floor for balance'), w('cable-sl-rdl', 'Single-leg cable RDL', 'Low pulley, hips square')] },
      { id: 'calf-raise', name: 'Calf raises', sets: 3, min: 12, max: 15, unit: 'reps', load: 'bodyweight',
        tip: 'Only if shins are pain-free. Pause at top',
        swaps: [bw('seated-calf', 'Seated dumbbell calf raise', 'Dumbbells on your knees. Only if shins are pain-free'), w('smith-calf', 'Smith machine calf raise', 'Balls of the feet on a plate. Only if shins are pain-free')] },
      { id: 'copenhagen', name: 'Copenhagen plank', sets: 3, min: 20, max: 20, unit: 'sec', per: 'side', load: 'bodyweight', abs: true,
        tip: 'Start with your knee on the bench',
        swaps: [timed(bw('side-plank', 'Side plank', 'Hips high, straight line from head to feet')), timed(bw('groin-squeeze', 'Lying groin squeeze', 'Squeeze a rolled towel between your knees'))] },
      { id: 'hanging-raise', name: 'Hanging leg raises', sets: 3, min: 10, max: 10, unit: 'reps', load: 'bodyweight', abs: true,
        tip: 'No swinging, lift with your abs',
        swaps: [bw('reverse-crunch', 'Reverse crunch on a bench', 'Curl your hips up, lower slowly'), w('cable-crunch', 'Cable crunch', 'Ribs toward hips, hips stay still')] },
      { id: 'pullup-practice', skill: 'pullup', mode: 'practice', name: 'Pull-up practice', sets: 2, optionalSets: 1,
        tip: 'Hangs and shoulder blade pulls. Stay far from failure' },
    ],
    warmup: [
      { name: 'Leg swings', dose: '10 per side' }, { name: 'Hip circles', dose: '8 per side' },
      { name: 'Glute bridges', dose: '12' }, { name: 'Bodyweight squats', dose: '10' },
      { name: 'Ankle rocks', dose: '10 per side' }, { name: 'Reverse lunges', dose: '5 per side' },
    ],
  },
  tue: {
    key: 'tue', name: 'Tuesday', short: 'Tue', title: 'Chest + triceps', kind: 'gym', bike: true,
    items: [
      { id: 'dip-main', skill: 'dip', mode: 'main', name: 'Dips', sets: 3, tip: 'Do these first' },
      { id: 'incline-press', name: 'Incline dumbbell press', sets: 3, min: 8, max: 10, unit: 'reps', big: true, load: 'weight',
        tip: 'Bench at 30-45 degrees',
        swaps: [w('smith-incline', 'Smith machine incline press', 'Bar to the upper chest, elbows under the bar'), w('low-high-fly', 'Low-to-high cable fly', 'Slight elbow bend, hands up to eye level')] },
      { id: 'flat-press', name: 'Flat dumbbell press', sets: 3, min: 8, max: 10, unit: 'reps', big: true, load: 'weight',
        tip: 'Shoulder blades squeezed, feet planted',
        swaps: [w('machine-press', 'Machine chest press', 'Handles at mid-chest, shoulder blades back'), w('smith-bench', 'Smith machine bench press', 'Bar to mid-chest, feet planted')] },
      { id: 'cable-fly', name: 'High-to-low cable fly', sets: 3, min: 12, max: 12, unit: 'reps', load: 'weight',
        tip: 'Slight elbow bend, squeeze at the bottom',
        swaps: [w('db-fly', 'Flat dumbbell fly', 'Slight elbow bend, stop at chest height'), w('pec-deck', 'Machine chest fly', 'Elbows soft, squeeze in the middle')] },
      { id: 'lying-triceps', name: 'Lying dumbbell triceps extension', sets: 2, min: 15, max: 15, unit: 'reps', load: 'weight',
        tip: 'Upper arms still, lower slowly',
        swaps: [w('overhead-cable', 'Overhead cable extension', 'Elbows close to your head, full stretch'), w('db-overhead', 'Seated dumbbell overhead extension', 'Ribs down, elbows point forward')] },
      { id: 'rope-pushdown', name: 'Rope triceps pushdown', sets: 3, min: 12, max: 12, unit: 'reps', load: 'weight',
        tip: 'Elbows pinned, split the rope at the bottom',
        swaps: [w('bar-pushdown', 'Straight bar pushdown', 'Elbows pinned, wrists straight'), w('db-kickback', 'Dumbbell kickback', 'Upper arm level with your body')] },
    ],
    warmup: [
      { name: 'Arm circles', dose: '10 each way' }, { name: 'Shoulder blade push-ups', dose: '10' },
      { name: 'Light cable external rotation', dose: '12 per side' }, { name: 'Incline push-ups', dose: '8' },
      { name: 'Light rope pushdown', dose: '15' },
    ],
  },
  wed: {
    key: 'wed', name: 'Wednesday', short: 'Wed', title: 'Back + biceps', kind: 'gym', bike: true,
    items: [
      { id: 'pullup-main', skill: 'pullup', mode: 'main', name: 'Pull-ups', sets: 4, tip: 'Do these first' },
      { id: 'chest-row', name: 'Chest-supported row', sets: 3, min: 10, max: 10, unit: 'reps', big: true, load: 'weight',
        tip: 'Chest on the bench, squeeze shoulder blades',
        swaps: [w('cable-row', 'Seated cable row', 'Chest tall, pull to your belly'), w('one-arm-row', 'One-arm dumbbell row', 'Hand on the bench, elbow to your hip')] },
      { id: 'machine-row', name: 'Machine row', sets: 2, min: 12, max: 12, unit: 'reps', load: 'weight',
        tip: 'Chest up, control the way back',
        swaps: [w('cable-row', 'Seated cable row', 'Chest tall, pull to your belly'), bw('inverted-rows', 'Inverted rows', 'Smith bar at hip height')] },
      { id: 'lat-pulldown', name: 'Lat pulldown', sets: 3, min: 12, max: 12, unit: 'reps', load: 'weight',
        tip: 'Pull elbows down to your ribs',
        swaps: [w('straight-arm', 'Straight-arm cable pulldown', 'Arms long, hands to your thighs'), w('one-arm-pulldown', 'One-arm cable pulldown', 'Elbow down to your ribs')] },
      { id: 'cable-curl', name: 'Cable curl', sets: 2, min: 12, max: 12, unit: 'reps', load: 'weight',
        tip: 'Elbows still',
        swaps: [w('db-curl', 'Dumbbell curl', 'Palms up, elbows still'), w('incline-curl', 'Incline dumbbell curl', 'Lean back, arms hang straight')] },
      { id: 'hammer-curl', name: 'Hammer curl', sets: 3, min: 10, max: 10, unit: 'reps', load: 'weight',
        tip: 'Palms facing each other',
        swaps: [w('rope-curl', 'Rope cable curl', 'Palms facing each other, elbows still')] },
    ],
    warmup: [
      { name: 'Cat-cow', dose: '8' }, { name: 'Thoracic rotations', dose: '6 per side' },
      { name: 'Wrist circles', dose: '10 each way' }, { name: 'Light face pulls', dose: '15' },
      { name: 'Light lat pulldown', dose: '10' }, { name: 'Dead hang', dose: '10-15 s' },
    ],
  },
  thu: {
    key: 'thu', name: 'Thursday', short: 'Thu', title: 'Delts', kind: 'gym', bike: true,
    items: [
      { id: 'shoulder-press', name: 'Dumbbell shoulder press', sets: 3, min: 10, max: 10, unit: 'reps', big: true, load: 'weight',
        tip: "Back against the bench, don't arch",
        swaps: [w('machine-shoulder', 'Machine shoulder press', 'Back on the pad, handles at ear height'), w('smith-shoulder', 'Smith machine shoulder press', 'Bar in front of your face, ribs down')] },
      { id: 'supported-lateral', name: 'Supported lateral raise', sets: 3, min: 10, max: 10, unit: 'reps', load: 'weight',
        tip: 'Lean on a bench, lead with elbows',
        swaps: [w('seated-lateral', 'Seated dumbbell lateral raise', 'Lead with elbows, no swinging')] },
      { id: 'cable-lateral', name: 'One-arm cable lateral raise', sets: 3, min: 12, max: 12, unit: 'reps', per: 'arm', load: 'weight',
        tip: 'Low pulley, stop at shoulder height',
        swaps: [w('one-arm-db-lateral', 'One-arm dumbbell lateral raise', 'Hold a post with the other hand, stop at shoulder height')] },
      { id: 'reverse-fly', name: 'Dumbbell reverse fly', sets: 3, min: 15, max: 15, unit: 'reps', load: 'weight',
        tip: 'Slight elbow bend, no jerking',
        swaps: [w('face-pull', 'Cable face pull', 'Rope to your forehead, elbows high'), w('cable-reverse-fly', 'Cable reverse fly', 'Cross the cables, open your arms wide')] },
      { id: 'external-rotation', name: 'Cable external rotation', sets: 2, min: 15, max: 15, unit: 'reps', per: 'side', load: 'weight',
        tip: 'Elbow at your side, light and slow',
        swaps: [w('db-external', 'Side-lying dumbbell external rotation', 'Elbow on your ribs, light and slow')] },
      { id: 'dip-practice', skill: 'dip', mode: 'practice', name: 'Dip practice', sets: 2,
        tip: 'Top holds only. Stay far from failure' },
    ],
    warmup: [
      { name: 'Arm circles', dose: '10 each way' }, { name: 'Wall slides', dose: '10' },
      { name: 'Towel or band dislocates', dose: '10' }, { name: 'Light cable external rotation', dose: '12 per side' },
      { name: 'Very light lateral raises', dose: '12' },
    ],
  },
  fri: {
    key: 'fri', name: 'Friday', short: 'Fri', title: 'Light full body + abs', label: 'Athletic session', kind: 'gym',
    items: [
      { id: 'push-press', name: 'Dumbbell push press', sets: 3, min: 5, max: 5, unit: 'reps', big: true, load: 'weight',
        tip: 'Quick knee dip, drive weights up fast',
        swaps: [w('smith-push-press', 'Smith machine push press', 'Quick knee dip, drive the bar up'), w('one-arm-push-press', 'One-arm dumbbell push press', 'Brace your abs, switch arms each set')] },
      { id: 'db-swing', name: 'Dumbbell swings', sets: 3, min: 8, max: 8, unit: 'reps', load: 'weight', heavyLegs: true,
        tip: 'Hold dumbbell by the head, snap hips',
        swaps: [w('cable-pull-through', 'Cable pull-through', 'Low pulley, push hips back, snap forward'), bw('glute-bridge', 'Fast glute bridge', 'Drive hips up fast, lower slowly')] },
      { id: 'db-deadlift', name: 'Dumbbell deadlift, moderate', sets: 3, min: 6, max: 6, unit: 'reps', big: true, load: 'weight', heavyLegs: true,
        tip: 'Dumbbells at your sides, flat back',
        swaps: [w('smith-deadlift', 'Smith machine deadlift', 'Bar close to your legs, flat back'), w('db-rdl', 'Dumbbell RDL', 'Push hips back, soft knees')] },
      { id: 'pushup', name: 'Push-ups', sets: 3, min: 12, max: 12, unit: 'reps', load: 'bodyweight',
        tip: 'Body in a straight line',
        swaps: [bw('incline-pushup', 'Incline push-ups', 'Hands on a bench, body straight'), w('machine-press', 'Machine chest press', 'Light and fast, shoulder blades back')] },
      { id: 'inverted-rows', name: 'Inverted rows', sets: 3, min: 10, max: 10, unit: 'reps', load: 'bodyweight',
        tip: 'Smith bar at hip height',
        swaps: [w('cable-row', 'Seated cable row', 'Chest tall, pull to your belly'), w('one-arm-row', 'One-arm dumbbell row', 'Hand on the bench, elbow to your hip')] },
      { id: 'farmers-hold', name: "Farmer's hold, standing", sets: 3, min: 30, max: 45, unit: 'sec', load: 'weight',
        tip: "Heavy dumbbells, stand tall, don't shrug",
        swaps: [timed(w('smith-hold', 'Smith bar hold', 'Bar at thigh height, stand tall')), timed(bw('dead-hang', 'Dead hang', 'Shoulders active, relaxed breathing'))] },
      { id: 'pallof', name: 'Pallof press', sets: 2, min: 10, max: 10, unit: 'reps', per: 'side', load: 'weight', abs: true,
        tip: 'Resist the cable pulling you sideways',
        swaps: [bw('bird-dog', 'Bird dog', 'Reach long, hips level'), bw('plank-taps', 'Plank shoulder taps', 'Feet wide, hips stay still')] },
      { id: 'ab-rollout', name: 'Ab rollout', sets: 3, min: 8, max: 12, unit: 'reps', load: 'bodyweight', abs: true,
        tip: "Ribs down, don't let your lower back sag",
        swaps: [bw('dead-bug', 'Dead bug', 'Lower back stays on the floor'), w('cable-crunch', 'Cable crunch', 'Ribs toward hips, hips stay still')] },
      { id: 'russian-twist', name: 'Russian twist', sets: 3, min: 20, max: 20, unit: 'reps', total: true, load: 'bodyweight', abs: true,
        tip: '10 per side, turn your chest, not just your arms',
        swaps: [w('cable-woodchop', 'Cable woodchop', 'Turn your chest, arms stay long'), bw('bicycle-crunch', 'Bicycle crunch', 'Slow, shoulder toward the opposite knee')] },
    ],
    warmup: [
      { name: "World's greatest stretch", dose: '4 per side' }, { name: 'Hip hinges', dose: '10' },
      { name: 'Glute bridges', dose: '10' }, { name: 'Incline push-ups', dose: '8' },
      { name: 'Dead bugs', dose: '6 per side' }, { name: 'Light push press', dose: '1 set' },
      { name: 'Light swings', dose: '1 set', heavyLegs: true },
    ],
  },
  sat: {
    key: 'sat', name: 'Saturday', short: 'Sat', title: 'Football', kind: 'sport', items: [],
    warmup: [
      { name: 'Easy jog and side shuffles', dose: '3-4 min' }, { name: 'Leg swings', dose: '10 per side' },
      { name: 'Walking lunges', dose: '6 per side' }, { name: 'Groin squeezes', dose: '5 x 5 s' },
      { name: 'Runs building from 50% to 90% speed', dose: '3-4' },
    ],
  },
  sun: {
    key: 'sun', name: 'Sunday', short: 'Sun', title: 'Padel', kind: 'sport', items: [],
    warmup: [
      { name: 'Brisk walk and side shuffles', dose: '3 min' }, { name: 'Arm circles', dose: '10 each way' },
      { name: 'Wrist circles', dose: '10 each way' }, { name: 'Trunk rotations', dose: '10 per side' },
      { name: 'Lunges', dose: '5 per side' }, { name: 'Easy hitting before smashing', dose: '5 min' },
    ],
  },
}

export interface LadderStep {
  name: string
  how: string
  min: number
  max: number
  unit: 'reps' | 'sec'
  /** Also log how many seconds each rep is lowered. */
  lowering?: boolean
  /** Also log how much help was used. */
  assisted?: boolean
  moveUp?: string
  /** What every one of the full number of sets must reach. */
  test?: { value: number; lowering?: number; littleHelp?: boolean }
}

export interface Ladder {
  id: LadderId
  name: string
  mainId: string
  /** Full number of sets a test is judged on. */
  testSets: number
  steps: LadderStep[]
  swaps: Swap[]
}

export const LADDERS: Record<LadderId, Ladder> = {
  pullup: {
    id: 'pullup', name: 'Pull-ups', mainId: 'pullup-main', testSets: 4,
    swaps: [w('lat-pulldown', 'Lat pulldown', 'Pull elbows down to your ribs'), bw('inverted-rows', 'Inverted rows', 'Smith bar at hip height')],
    steps: [
      { name: 'Hang', how: 'Dead hang, then 8 shoulder blade pulls', min: 20, max: 30, unit: 'sec',
        moveUp: 'Hang 30 s in every set (4 sets)', test: { value: 30 } },
      { name: 'Lower', how: 'Step up to the top, lower for 3-5 s', min: 3, max: 5, unit: 'reps', lowering: true,
        moveUp: '4 sets of 5, each 5 s down', test: { value: 5, lowering: 5 } },
      { name: 'Assisted', how: 'Machine, band or a foot on a bench', min: 5, max: 8, unit: 'reps', assisted: true,
        moveUp: '4 sets of 8 with very little help', test: { value: 8, littleHelp: true } },
      { name: 'Full', how: 'Clean reps, then add slowly. Straight arms at the bottom, chin over the bar', min: 1, max: 2, unit: 'reps' },
    ],
  },
  dip: {
    id: 'dip', name: 'Dips', mainId: 'dip-main', testSets: 3,
    swaps: [w('machine-press', 'Machine chest press', 'Handles at mid-chest, shoulder blades back'), bw('pushup', 'Push-ups', 'Body in a straight line')],
    steps: [
      { name: 'Hold', how: 'Top position, arms straight, shoulders down', min: 15, max: 20, unit: 'sec',
        moveUp: 'Hold 30 s in every set (3 sets)', test: { value: 30 } },
      { name: 'Assisted', how: 'Machine, band or feet on the floor', min: 6, max: 8, unit: 'reps', assisted: true,
        moveUp: '3 sets of 8 with very little help', test: { value: 8, littleHelp: true } },
      { name: 'Lower', how: 'Start at the top, lower for 3-5 s, step back up', min: 3, max: 5, unit: 'reps', lowering: true,
        moveUp: '3 sets of 5, each 5 s down', test: { value: 5, lowering: 5 } },
      { name: 'Full', how: 'Clean reps, then add slowly. Lower until upper arms are about level with the floor', min: 1, max: 3, unit: 'reps' },
    ],
  },
}

export interface RunStep { jog: number; walk: number; times: number }
/** Minutes. Every run starts with a 5 min walk. */
export const RUN_STEPS: RunStep[] = [
  { jog: 1, walk: 2, times: 8 },
  { jog: 2, walk: 2, times: 6 },
  { jog: 3, walk: 1, times: 5 },
  { jog: 5, walk: 1, times: 4 },
  { jog: 20, walk: 0, times: 1 },
]
export const RUN_WARMUP_MIN = 5

export const SHIN_CARE = [
  { name: 'Bent-knee calf raises', dose: '3 x 15' },
  { name: 'Wall toe raises', dose: '3 x 15-20' },
]
