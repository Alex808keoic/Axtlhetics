/**
 * Cómo fue el deporte de verdad (D-147).
 *
 * El calendario dice lo que suele pasar: «baloncesto, alta». Pero un partido
 * desde el banquillo no cansa como uno entero. Con dos toques —cuánto y cómo de
 * duro— AXIS usa lo que pasó ese día en lugar de la intensidad de siempre.
 *
 * Se guarda en la propia actividad (`ScheduledActivity.logs`), como los días en
 * que no hay (D-112). La actividad no cambia: solo ese día.
 */

import { addDays, type DayKey } from '../shared/dates'
import {
  activityScheduledOn,
  type ActivityIntensity,
  type ScheduledActivity,
  type SportAmount,
  type SportEffort,
  type SportLog,
} from './types'

export const SPORT_AMOUNT_LABELS: Record<SportAmount, string> = {
  nada: 'No fui',
  rato: 'Un rato',
  entero: 'Entero',
}

export const SPORT_EFFORT_LABELS: Record<SportEffort, string> = {
  suave: 'Suave',
  normal: 'Normal',
  duro: 'Muy duro',
}

/** Días que se conserva lo contado: el motor mira la semana y D-149, medio año. */
const KEPT_DAYS = 180

/** Lo que cansó, en la misma escala que el calendario. */
const REAL_INTENSITY: Record<Exclude<SportAmount, 'nada'>, Record<SportEffort, ActivityIntensity>> = {
  rato: { suave: 'baja', normal: 'baja', duro: 'media' },
  entero: { suave: 'baja', normal: 'media', duro: 'alta' },
}

export function sportLogOn(activity: Pick<ScheduledActivity, 'logs'>, day: DayKey): SportLog | null {
  return activity.logs?.find((log) => log.dayKey === day) ?? null
}

/** La actividad con la intensidad que tuvo ese día, si se contó. */
export function asPlayed(activity: ScheduledActivity, day: DayKey): ScheduledActivity {
  const log = sportLogOn(activity, day)
  if (!log || log.amount === 'nada' || !log.effort) return activity
  const intensity = REAL_INTENSITY[log.amount][log.effort]
  return intensity === activity.intensity ? activity : { ...activity, intensity }
}

export type LoggableSport = { activity: ScheduledActivity; day: DayKey; log: SportLog | null }

/**
 * Lo que se puede contar ahora: lo de hoy si ya ha terminado y lo de ayer. Sin
 * hora no se sabe si lo de hoy ha pasado: se pregunta mañana. Lo que el usuario
 * ya dijo que no ocurría (D-022) no se pregunta.
 */
export function loggableSports(input: {
  activities: readonly ScheduledActivity[]
  today: DayKey
  nowMinute: number
  cancelledToday?: readonly string[]
  cancelledYesterday?: readonly string[]
}): LoggableSport[] {
  const { activities, today, nowMinute, cancelledToday = [], cancelledYesterday = [] } = input
  const on = (day: DayKey, cancelled: readonly string[], happened: (activity: ScheduledActivity) => boolean) => {
    const names = new Set(cancelled.map((name) => name.toLowerCase()))
    return activities
      .filter((activity) => activityScheduledOn(activity, day) && !names.has(activity.name.toLowerCase()) && happened(activity))
      .map((activity) => ({ activity, day, log: sportLogOn(activity, day) }))
  }
  return [
    ...on(today, cancelledToday, (activity) => activity.endMinute !== null && activity.endMinute <= nowMinute),
    ...on(addDays(today, -1), cancelledYesterday, () => true),
  ]
}

/** La actividad con lo contado de ese día. `null` si ese día no la había o no es hoy ni ayer. */
export function withSportLog(activity: ScheduledActivity, log: SportLog, today: DayKey, now: string): ScheduledActivity | null {
  if (log.dayKey !== today && log.dayKey !== addDays(today, -1)) return null
  if (!activityScheduledOn(activity, log.dayKey)) return null
  if ((log.amount === 'nada') !== (log.effort === null)) return null
  const oldest = addDays(today, -KEPT_DAYS)
  const kept = (activity.logs ?? []).filter((item) => item.dayKey >= oldest && item.dayKey !== log.dayKey)
  return { ...activity, logs: [...kept, log].sort((a, b) => a.dayKey.localeCompare(b.dayKey)), updatedAt: now }
}

/** Lo que AXIS hace con ello, en una frase. */
export function describeSportLog(log: SportLog, activity: ScheduledActivity): string {
  if (log.amount === 'nada') return 'Apuntado: no cuento con ese cansancio.'
  const intensity = asPlayed(activity, log.dayKey).intensity
  if (intensity === 'alta') return 'Apuntado: fue exigente, lo tengo en cuenta en tus próximos entrenos.'
  if (intensity === 'media') return 'Apuntado: te cansó algo, ajusto lo que toca.'
  return 'Apuntado: fue suave, casi no cambia tus entrenos.'
}
