export const MUSCLES = [
  { day: 'mon', muscles: 'Quads, glutes, hamstrings, calves, inner thighs, abs', tendons: 'Patellar, Achilles, hamstring, groin' },
  { day: 'tue', muscles: 'Chest, triceps, front delts', tendons: 'Triceps tendon at the elbow, front of shoulder' },
  { day: 'wed', muscles: 'Lats, mid-back, rear delts, biceps, forearms', tendons: 'Biceps tendon, forearm and grip tendons' },
  { day: 'thu', muscles: 'Front, side and rear delts, rotator cuff', tendons: 'Rotator cuff tendons' },
  { day: 'fri', muscles: 'Full body, power, grip, abs', tendons: 'Hips, shoulders and grip at light load' },
] as const

export const TENDON_RULES = [
  "Lower every rep for 2-3 s, except Friday's fast lifts.",
  'Add weight in small steps.',
  'Mild discomfort that is gone by the next day is usually fine.',
  'If it is sharp, getting worse or still there the next day, go back one step.',
  'No skill sets to failure. No swinging or dropping into the bottom.',
]

export const LIFTING_RULES = [
  { title: 'Week 1', text: '2 sets of everything, at 60-70% of your usual weights. Stop 3-4 reps before failure.' },
  { title: 'Week 2', text: 'Up to 3 sets, at about 80%.' },
  { title: 'Week 3 on', text: 'Sets as written. Stop 1-2 reps before failure.' },
  { title: 'Every 6th week', text: 'An easier week is offered: one set less, same weights. You can decline.' },
  { title: 'Go up', text: 'Top of the rep range in every set: take the smallest step up next time.' },
  { title: 'Go down', text: 'Below the range two sessions in a row: take about 5-10% off.' },
  { title: 'Friday', text: 'About 70% effort. Never push weight that day.' },
  { title: 'Rest', text: '150 s after big lifts, 75 s after the others, 60 s for abs. You can change these in Settings.' },
]

export const RECOVERY = [
  { title: 'Food', text: 'Eat about 300-500 calories below maintenance.' },
  { title: 'Protein', text: '1.6-2.2 g per kg of body weight a day.' },
  { title: 'Pace', text: 'Lose 0.5-1% of body weight per week, and no faster.' },
  { title: 'Sleep', text: '7-9 hours.' },
  { title: 'Rest days', text: 'Take a full day off every week or two.' },
]

export const SHIN_DOCTOR = [
  'One small spot on the bone hurts when pressed',
  'It hurts at rest or at night',
  'There is swelling or limping',
  'Hopping is painful',
]
export const SHIN_URGENT = 'Get urgent care for a swollen, hot or red calf, or a numb or weak foot.'
export const SHIN_LATER = 'See a doctor or physio if it is not clearly better after 2-4 weeks.'
export const SHIN_DISCLAIMER =
  'This is general guidance, not a diagnosis. The shin check is not medical clearance: a pain-free check cannot rule out a stress injury.'
