/**
 * Minutos activos de la semana frente a la referencia de la OMS (D-120).
 *
 * Las directrices de la OMS de 2020 sobre actividad física:
 *
 * - De 5 a 17 años: una media de al menos 60 minutos al día de actividad
 *   moderada a vigorosa, sobre todo aeróbica, a lo largo de la semana. En una
 *   semana, 420 minutos.
 * - Adultos: entre 150 y 300 minutos a la semana de actividad aeróbica moderada
 *   (o de 75 a 150 de vigorosa).
 *
 * Qué cuenta, de lunes a hoy, con datos que existen:
 *
 * - Las sesiones completadas, por su duración real. La de movilidad no: estirar
 *   no es actividad moderada.
 * - Las actividades del calendario (el deporte) que ya han ocurrido, por su
 *   horario. Una semana saltada (D-112) no cuenta. Una sin horario no se puede
 *   medir: no se inventa, se dice cuántas quedan fuera.
 *
 * Es una referencia de salud, no una meta del entrenamiento: AXIS no decide nada
 * con ella.
 */

import { sportLogOn } from '../profile/sport-log'
import { activityOccursOn, type ScheduledActivity } from '../profile/types'
import { addDays, daysBetween, startOfWeek, type DayKey } from '../shared/dates'
import type { WorkoutSession } from './types'

/** Edad desde la que se aplica la referencia de adultos. */
export const ADULT_AGE = 18
/** De 5 a 17 años: media de minutos al día. */
export const YOUTH_DAILY_MINUTES = 60
/** Adultos: minutos a la semana de actividad moderada. */
export const ADULT_WEEKLY_MINUTES = { min: 150, max: 300 } as const

export type ActivityReference =
  | { kind: 'joven'; dailyMinutes: number; weeklyMinutes: number }
  | { kind: 'adulto'; weeklyMin: number; weeklyMax: number }

/** La referencia según la edad del perfil. Sin edad, la de adultos. */
export function activityReferenceFor(age: number | null | undefined): ActivityReference {
  if (typeof age === 'number' && age > 0 && age < ADULT_AGE) {
    return { kind: 'joven', dailyMinutes: YOUTH_DAILY_MINUTES, weeklyMinutes: YOUTH_DAILY_MINUTES * 7 }
  }
  return { kind: 'adulto', weeklyMin: ADULT_WEEKLY_MINUTES.min, weeklyMax: ADULT_WEEKLY_MINUTES.max }
}

export type WeekActiveMinutes = {
  /** Total de lunes a hoy, en minutos enteros. */
  minutes: number
  sessionMinutes: number
  sportMinutes: number
  /** Actividades que ya ocurrieron pero no tienen horario: no se cuentan. */
  untimedActivities: number
}

/**
 * Los minutos activos de la semana de `today`. `nowMinute` (minutos desde
 * medianoche) decide qué actividad de hoy ya ha terminado.
 */
export function weekActiveMinutes(input: {
  sessions: readonly WorkoutSession[]
  activities: readonly ScheduledActivity[]
  today: DayKey
  nowMinute: number
}): WeekActiveMinutes {
  const { sessions, activities, today, nowMinute } = input
  const monday = startOfWeek(today)

  let sessionSeconds = 0
  for (const session of sessions) {
    if (session.status !== 'completed' || session.focus === 'core_movilidad') continue
    if (session.dayKey < monday || session.dayKey > today) continue
    sessionSeconds += Math.max(0, session.durationSeconds)
  }

  let sportMinutes = 0
  let untimedActivities = 0
  const days = daysBetween(monday, today)
  for (let offset = 0; offset <= days; offset++) {
    const day = addDays(monday, offset)
    for (const activity of activities) {
      if (!activityOccursOn(activity, day)) continue
      const { startMinute, endMinute } = activity
      if (startMinute === null || endMinute === null || endMinute <= startMinute) {
        if (day < today) untimedActivities += 1
        continue
      }
      // La de hoy, solo si ya ha terminado.
      if (day === today && endMinute > nowMinute) continue
      // De un rato, la mitad del horario (D-147).
      const share = sportLogOn(activity, day)?.amount === 'rato' ? 0.5 : 1
      sportMinutes += Math.round((endMinute - startMinute) * share)
    }
  }

  const sessionMinutes = Math.round(sessionSeconds / 60)
  return { minutes: sessionMinutes + sportMinutes, sessionMinutes, sportMinutes, untimedActivities }
}

/**
 * La línea de «Esta semana»: «185 min activos de 420 · la OMS recomienda una
 * media de 60 al día a tu edad».
 */
export function describeActiveMinutes(week: WeekActiveMinutes, reference: ActivityReference): string {
  const untimed =
    week.untimedActivities > 0
      ? ` Sin contar ${week.untimedActivities === 1 ? 'una actividad sin horario' : `${week.untimedActivities} actividades sin horario`}.`
      : ''
  if (reference.kind === 'joven') {
    return `${week.minutes} min activos de ${reference.weeklyMinutes}: la OMS recomienda una media de ${reference.dailyMinutes} al día a tu edad.${untimed}`
  }
  return `${week.minutes} min activos: la OMS recomienda de ${reference.weeklyMin} a ${reference.weeklyMax} a la semana.${untimed}`
}
