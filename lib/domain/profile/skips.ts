/**
 * «Esta semana no hay baloncesto» (D-112).
 *
 * Una actividad semanal guarda los días concretos en que no ocurre
 * (`skippedDates`). `activityOccursOn` ya los respeta, así que el motor, la
 * semana prevista, el tope semanal y los avisos lo saben sin tocar nada más.
 *
 * Se marca para esta semana y la siguiente, desde hoy: lo pasado ya no decide
 * nada. Al guardar se olvidan los días de semanas anteriores.
 */

import { addDays, startOfWeek, weekdayOfKey, type DayKey } from '../shared/dates'
import { isDatedActivity, type ScheduledActivity } from './types'

/** Las semanas que se pueden marcar: esta y la siguiente. */
export const SKIPPABLE_WEEKS = 2

export type SkipWeek = 'this' | 'next'

/** El día en que cae la actividad semanal en la semana de `weekStart`. */
function dayInWeek(activity: Pick<ScheduledActivity, 'weekday'>, weekStart: DayKey): DayKey {
  return addDays(weekStart, activity.weekday)
}

/**
 * Los días en que se puede decir «ese día no hay», de hoy al final de la
 * semana que viene. Solo las semanales; los marcados también salen, para poder
 * deshacerlo.
 */
export function skippableDays(activity: ScheduledActivity, today: DayKey): DayKey[] {
  if (isDatedActivity(activity)) return []
  const monday = startOfWeek(today)
  return Array.from({ length: SKIPPABLE_WEEKS }, (_, week) => dayInWeek(activity, addDays(monday, week * 7))).filter(
    (day) => day >= today,
  )
}

/** El día de esa semana en que caería la actividad, si aún no ha pasado. */
export function skippableDayIn(activity: ScheduledActivity, week: SkipWeek, today: DayKey): DayKey | null {
  if (isDatedActivity(activity)) return null
  const day = dayInWeek(activity, addDays(startOfWeek(today), week === 'next' ? 7 : 0))
  return day >= today ? day : null
}

export function isSkippedOn(activity: Pick<ScheduledActivity, 'skippedDates'>, day: DayKey): boolean {
  return activity.skippedDates?.includes(day) ?? false
}

/**
 * La actividad con ese día marcado (o desmarcado). Conserva id y `createdAt`.
 * Rechaza (devuelve `null`) un día que no es de esta actividad o que no se
 * puede marcar: una de un día concreto, otro día de la semana, o ya pasado.
 */
export function withSkippedDay(
  activity: ScheduledActivity,
  day: DayKey,
  skipped: boolean,
  today: DayKey,
  now: string,
): ScheduledActivity | null {
  if (isDatedActivity(activity) || weekdayOfKey(day) !== activity.weekday) return null
  if (!skippableDays(activity, today).includes(day)) return null
  const weekStart = startOfWeek(today)
  // Lo de semanas anteriores ya no decide nada: se olvida al guardar.
  const kept = (activity.skippedDates ?? []).filter((item) => item >= weekStart && item !== day)
  const skippedDates = (skipped ? [...kept, day] : kept).sort()
  const { skippedDates: _previous, ...rest } = activity
  return {
    ...rest,
    ...(skippedDates.length > 0 ? { skippedDates } : {}),
    updatedAt: now,
  }
}
