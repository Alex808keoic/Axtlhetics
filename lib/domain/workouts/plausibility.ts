/**
 * Series imposibles (D-106).
 *
 * Una serie marcada como hecha no siempre se hizo: «Ya lo hice» pulsado diez
 * veces en catorce segundos, o un ejercicio por tiempo terminado a los dos. Si
 * contaran, el motor progresaría sobre trabajo que no existe y el volumen de la
 * semana diría que una zona ya va servida.
 *
 * Lo guardado no se toca: el historial enseña lo que el usuario apuntó. Solo se
 * deja de contar al decidir (contexto de AXIS) y al sumar el volumen semanal.
 */

import type { Exercise, WorkoutSession } from './types'
import { isMainExercise } from './types'

/** Lo mínimo que se tarda en una repetición. Una flexión rápida no baja de 1,5 s. */
export const MIN_SECONDS_PER_REP = 1.5
/** Por debajo de esto, una serie por tiempo no es una serie (el selector empieza en 5 s, D-103). */
export const MIN_TIMED_SET_SECONDS = 5

/**
 * El tiempo mínimo que exigen las series de entrenamiento marcadas como hechas,
 * sin contar descansos: cada repetición (por lado en un unilateral) o cada
 * segundo de un ejercicio por tiempo.
 */
export function minimumWorkSeconds(session: WorkoutSession, catalog: readonly Exercise[]): number {
  const byId = new Map(catalog.map((exercise) => [exercise.id, exercise]))
  let seconds = 0
  for (const performed of session.exercises) {
    if (!isMainExercise(performed)) continue
    const exercise = byId.get(performed.exerciseId)
    if (!exercise) continue
    for (const set of performed.sets) {
      if (!set.completed) continue
      if (exercise.work.isTimed) seconds += set.reps
      else seconds += set.reps * MIN_SECONDS_PER_REP * (exercise.unilateral ? 2 : 1)
    }
  }
  return seconds
}

/**
 * La sesión con las series imposibles marcadas como no hechas. Si la sesión
 * entera duró menos que su trabajo mínimo, no cuenta ninguna de sus series de
 * entrenamiento; si no, solo caen las series por tiempo de menos de 5 s. Sin
 * duración guardada (0) no se juzga la sesión. Devuelve el mismo objeto si no
 * cambia nada.
 */
export function plausibleSession(session: WorkoutSession, catalog: readonly Exercise[]): WorkoutSession {
  const byId = new Map(catalog.map((exercise) => [exercise.id, exercise]))
  const tooShort = session.durationSeconds > 0 && session.durationSeconds < minimumWorkSeconds(session, catalog)
  let changed = false
  const exercises = session.exercises.map((performed) => {
    if (!isMainExercise(performed)) return performed
    const timed = byId.get(performed.exerciseId)?.work.isTimed ?? false
    let touched = false
    const sets = performed.sets.map((set) => {
      if (!set.completed) return set
      if (tooShort || (timed && set.reps < MIN_TIMED_SET_SECONDS)) {
        touched = true
        return { ...set, completed: false }
      }
      return set
    })
    if (!touched) return performed
    changed = true
    return { ...performed, sets }
  })
  return changed ? { ...session, exercises } : session
}

/** Todas las sesiones, con sus series imposibles fuera. */
export function plausibleSessions(sessions: readonly WorkoutSession[], catalog: readonly Exercise[]): WorkoutSession[] {
  return sessions.map((session) => plausibleSession(session, catalog))
}
