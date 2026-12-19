/**
 * Rendimiento y series del Historial (D-119, revisada).
 *
 * Medir en kilos movidos nunca es justo entre ejercicios: 10 flexiones mueven
 * unos 250 kg de cuerpo y 10 curls con 4 kg, 40 kg, y cuestan parecido. Contar
 * solo las pesas dejaba fuera todo lo que se hace sin ellas; contar el cuerpo
 * dejaba las pesas en nada. Por eso el Historial mide dos cosas distintas, como
 * un entrenador:
 *
 * - **Cuánto trabajas: series.** Cada serie hecha de entrenamiento vale 1, sea
 *   del ejercicio que sea. El calentamiento no cuenta (D-086).
 * - **Cuánto mejoras: fuerza.** Cada ejercicio tiene una marca por sesión (su
 *   mejor serie) y el rendimiento compara la mejor marca de cada ejercicio con
 *   la del periodo anterior. Se hace la media de esos cambios: subir de 10 a 12
 *   curls pesa lo mismo que subir de 10 a 12 flexiones.
 *
 * La marca de una serie:
 * - Con carga —pesa o el propio cuerpo (`BODYWEIGHT_SHARE`)—, el 1RM estimado
 *   de Epley con las repeticiones hasta el fallo (D-056), así subir de peso o de
 *   repeticiones cuenta por igual.
 * - Por tiempo, los segundos aguantados.
 * - Sin carga que contar (gomas, core por repeticiones, o sin peso corporal
 *   conocido), las repeticiones hasta el fallo.
 */

import type { DayKey } from '../shared/dates'
import { BODYWEIGHT_SHARE } from '../workouts/bodyweight'
import { EXERCISE_CATALOG, findExercise } from '../workouts/catalog'
import { plausibleSession } from '../workouts/plausibility'
import { epley, repsToFailure } from '../workouts/strength'
import { isMainExercise, type CompletedSet, type PerformedExercise, type WorkoutSession } from '../workouts/types'

/** El peso corporal de un día, o `null` si no se sabe. */
export type BodyWeightOf = (dayKey: DayKey) => number | null

const UNKNOWN_BODY_WEIGHT: BodyWeightOf = () => null

/** Series de entrenamiento hechas: cada una vale 1. Sin calentamiento ni las imposibles (D-106). */
export function workingSets(session: Pick<WorkoutSession, 'exercises' | 'durationSeconds'>): number {
  const checked = plausibleSession(session as WorkoutSession, EXERCISE_CATALOG)
  return checked.exercises
    .filter(isMainExercise)
    .reduce((total, exercise) => total + exercise.sets.filter((set) => set.completed).length, 0)
}

/** La marca de una serie, en las unidades de su ejercicio. `null` si no dice nada. */
function setMark(set: CompletedSet, timed: boolean, bodyLoadKg: number): number | null {
  if (!set.completed || set.reps < 1) return null
  if (timed) return set.reps
  const load = bodyLoadKg + (set.weightKg ?? 0)
  const reps = repsToFailure(set)
  return load > 0 ? epley(load, reps) : reps
}

/**
 * La marca de un ejercicio en una sesión: su mejor serie. `null` en el
 * calentamiento o si no hay ninguna serie hecha.
 */
export function exerciseMark(exercise: PerformedExercise, bodyWeightKg: number | null): number | null {
  if (!isMainExercise(exercise)) return null
  const known = findExercise(exercise.exerciseId)
  // Caminar más minutos no es más fuerza (D-120).
  if (known?.category === 'cardio') return null
  const timed = known?.work.isTimed === true
  const share = BODYWEIGHT_SHARE[exercise.exerciseId] ?? 0
  const bodyLoad = share > 0 && bodyWeightKg !== null && bodyWeightKg > 0 ? share * bodyWeightKg : 0
  let best: number | null = null
  for (const set of exercise.sets) {
    const mark = setMark(set, timed, bodyLoad)
    if (mark !== null && (best === null || mark > best)) best = mark
  }
  return best
}

/** La mejor marca de cada ejercicio entre unas sesiones completadas. */
export function bestMarks(
  sessions: readonly WorkoutSession[],
  bodyWeightOf: BodyWeightOf = UNKNOWN_BODY_WEIGHT,
): Map<string, number> {
  const best = new Map<string, number>()
  for (const session of sessions) {
    if (session.status !== 'completed') continue
    const checked = plausibleSession(session, EXERCISE_CATALOG)
    const bodyWeight = bodyWeightOf(session.dayKey)
    for (const exercise of checked.exercises) {
      const mark = exerciseMark(exercise, bodyWeight)
      if (mark === null) continue
      const previous = best.get(exercise.exerciseId)
      if (previous === undefined || mark > previous) best.set(exercise.exerciseId, mark)
    }
  }
  return best
}

/**
 * Cuánto ha cambiado la fuerza entre dos periodos: la media de lo que cambió la
 * mejor marca de cada ejercicio hecho en los dos. `null` si no hay ninguno en común.
 */
export function strengthChange(
  current: ReadonlyMap<string, number>,
  previous: ReadonlyMap<string, number>,
): { percent: number; exercises: number } | null {
  const changes: number[] = []
  for (const [exerciseId, mark] of current) {
    const before = previous.get(exerciseId)
    if (before === undefined || before <= 0) continue
    changes.push(mark / before - 1)
  }
  if (changes.length === 0) return null
  const mean = changes.reduce((total, change) => total + change, 0) / changes.length
  const percent = Math.round(mean * 100)
  // Sin «-0 %».
  return { percent: percent === 0 ? 0 : percent, exercises: changes.length }
}
