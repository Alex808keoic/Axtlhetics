/**
 * Cardio suave (D-120): un solo bloque continuo a ritmo de conversación.
 *
 * Lo que progresa son los minutos, no la modalidad: caminar rápido, trote
 * suave, bici o comba son formas de hacer lo mismo, y la intensidad la marca la
 * prueba del habla (poder hablar con frases completas), porque la app no mide
 * el pulso. Se empieza según la experiencia y se suman 5 minutos cada vez que se
 * completa el bloque, hasta una hora:
 *
 * - Completado (o a menos de un minuto) en un día normal: +5 min.
 * - Un día ligero, una semana de descarga o una sesión «al límite»: lo mismo.
 * - Cortado antes: lo que salió, redondeado a 5 hacia abajo.
 *
 * Nunca pasa del tiempo disponible del día.
 */

import type { ExperienceLevel } from '../profile/types'
import { isCardioExercise } from './catalog'
import type { SessionIntensity, WorkoutSession } from './types'
import { isMainExercise } from './types'

/** Minutos de la primera sesión, por experiencia. */
export const CARDIO_START_MINUTES: Record<ExperienceLevel, number> = {
  principiante: 20,
  intermedio: 30,
  avanzado: 40,
}

export const CARDIO_STEP_MINUTES = 5
export const CARDIO_MIN_MINUTES = 15
export const CARDIO_MAX_MINUTES = 60
/** Cortar a menos de esto del final cuenta como completado. */
const CARDIO_TOLERANCE_SECONDS = 60
/** Esfuerzo de la sesión (D-019) que dice que no era suave: no se sube. */
const AT_LIMIT_EFFORT = 5

export type LastCardio = {
  plannedSeconds: number
  doneSeconds: number
  effort: number | null
}

/** El último bloque de cardio suave completado, con lo previsto y lo hecho. `null` si nunca. */
export function lastCardio(history: readonly WorkoutSession[]): LastCardio | null {
  let latest: { session: WorkoutSession; planned: number; done: number } | null = null
  for (const session of history) {
    if (session.status !== 'completed' || session.focus !== 'cardio_suave') continue
    const block = session.exercises.find((item) => isMainExercise(item) && isCardioExercise(item.exerciseId))
    if (!block) continue
    const done = block.sets.filter((set) => set.completed).reduce((total, set) => total + set.reps, 0)
    if (done === 0) continue
    const planned = (block.targetReps ?? done) * (block.targetSets ?? 1)
    const newer =
      !latest ||
      session.dayKey > latest.session.dayKey ||
      (session.dayKey === latest.session.dayKey && session.startedAt > latest.session.startedAt)
    if (newer) latest = { session, planned, done }
  }
  if (!latest) return null
  return { plannedSeconds: latest.planned, doneSeconds: latest.done, effort: latest.session.effort ?? null }
}

const roundDownToStep = (minutes: number) => Math.floor(minutes / CARDIO_STEP_MINUTES) * CARDIO_STEP_MINUTES

/** Los minutos que tocan hoy, sin pasar del tiempo disponible. */
export function cardioMinutesFor(input: {
  history: readonly WorkoutSession[]
  experience: ExperienceLevel
  intensity: SessionIntensity
  deload?: boolean
  availableMinutes: number
}): number {
  const { history, experience, intensity, deload = false, availableMinutes } = input
  const last = lastCardio(history)
  let minutes = CARDIO_START_MINUTES[experience] ?? CARDIO_START_MINUTES.principiante
  if (last) {
    const planned = Math.round(last.plannedSeconds / 60)
    if (last.doneSeconds + CARDIO_TOLERANCE_SECONDS < last.plannedSeconds) {
      minutes = roundDownToStep(last.doneSeconds / 60)
    } else if (intensity === 'ligera' || deload || last.effort === AT_LIMIT_EFFORT) {
      minutes = planned
    } else {
      minutes = planned + CARDIO_STEP_MINUTES
    }
  }
  const bounded = Math.min(Math.max(minutes, CARDIO_MIN_MINUTES), CARDIO_MAX_MINUTES)
  return Math.max(1, Math.min(bounded, Math.floor(availableMinutes)))
}
