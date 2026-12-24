/**
 * Lo que AXIS ha aprendido de sus entrenos, en frases (D-152): para que la IA
 * sepa contestar «¿por qué me has subido las series?» o «¿qué has aprendido de
 * mí?» con lo mismo que se ve en la app.
 */

import type { ScheduledActivity, UserProfile } from '../profile/types'
import { describeEffect, type LearnedEffect } from '../recovery/learned-effects'
import type { DayKey } from '../shared/dates'
import { describeFitting, fittingExercises, repeatedlyChanged } from '../workouts/exercise-fit'
import { describeLearnedVolume, learnedVolume } from '../workouts/learned-volume'
import { describeSeason, seasonPhase } from '../workouts/season'
import type { Exercise, WorkoutSession } from '../workouts/types'
import { listNames } from '../shared/text'
import { practicesJumpSport } from './engine'

export function trainingInsights(input: {
  profile: UserProfile | null
  sessions: readonly WorkoutSession[]
  activities: readonly ScheduledActivity[]
  effects: readonly LearnedEffect[]
  catalog: readonly Exercise[]
  today: DayKey
}): string[] {
  const { profile, sessions, activities, effects, catalog, today } = input
  if (!profile) return []
  const changed = repeatedlyChanged(sessions, today, catalog).map((id) => catalog.find((exercise) => exercise.id === id)?.name.toLowerCase() ?? id)
  const volume = describeLearnedVolume(learnedVolume(sessions, today, catalog, profile.experience, profile.age), profile.experience)
  return [
    // En pantalla la cifra va bajo «Series por músculo»; aquí hay que decir qué es.
    ...volume.map((line) => line.replace(' tu objetivo de ', ' las series a la semana de ')),
    ...effects.map(describeEffect),
    describeFitting(fittingExercises(sessions, today, catalog)),
    changed.length > 0 ? `Evito ${listNames(changed)}: siempre acaba cambiándolos.` : null,
    describeSeason(seasonPhase({ profile, sessions, today, jumpSport: practicesJumpSport(activities) })),
  ].filter((line): line is string => line !== null)
}
