/**
 * Qué ejercicios te funcionan (D-150).
 *
 * - **Te funcionan**: los has hecho varias veces en los dos últimos meses, te
 *   salen y has mejorado en ellos. Cuando empieza un bloque (D-057) y toca elegir
 *   principales, uno de ellos repite; los demás huecos siguen rotando.
 * - **No van contigo**: los que has cambiado varias veces por molestias, porque
 *   no te gustan o sin decir por qué. Pasan a contar como los que no gustan
 *   (D-037), hasta que caducan o los vuelves a hacer enteros.
 *
 * Los cambios por falta de material o por dificultad no dicen nada del ejercicio.
 * Todo sale del historial, sin almacén propio.
 */

import { addDays, type DayKey } from '../shared/dates'
import { listNames } from '../shared/text'
import { ANCHORS_BY_FOCUS } from './blocks'
import { completedAsPlanned } from './history'
import { patternOf, type MovementPattern } from './patterns'
import { exerciseHistory, oneRepMaxHistory } from './progress'
import { FOCUS_MUSCLE_GROUPS, isMainExercise, type Exercise, type SessionFocus, type WorkoutSession } from './types'

export const FIT_WINDOW_DAYS = 60
/** Veces en la ventana para saber si un ejercicio funciona. */
export const FIT_MIN_SESSIONS = 3
/** Lo que tiene que haber subido la marca. */
const FIT_IMPROVED = 0.05
/** Parte de las veces en que salió entero. */
const FIT_COMPLETED = 0.75

export const AVOID_WINDOW_DAYS = 90
export const AVOID_CHANGES = 2

/** «A → B (por molestias).» o «A → B tras 2 series, por molestias.» */
const CHANGE = /^(.+?) → .+?(?: \((.+)\)| tras \d+ series?, (.+))\.$/
/** Las notas de `SWAP_REASON_NOTES` que hablan del ejercicio y no del material ni del nivel. */
const PERSONAL = /^(por molestias|molestias en .+|no le gusta|cambio pedido)$/

export type FittingExercise = { id: string; name: string; improvement: number }

/** Lo que mejora entre la primera y la última vez, por 1RM estimado si lleva peso. */
function improvementOf(id: string, sessions: readonly WorkoutSession[]): number | null {
  const loaded = oneRepMaxHistory(id, sessions)
  const points = loaded.length >= FIT_MIN_SESSIONS ? loaded : exerciseHistory(id, sessions)
  if (points.length < FIT_MIN_SESSIONS || points[0].best <= 0) return null
  return points[points.length - 1].best / points[0].best - 1
}

/** Los que le funcionan, del que más ha mejorado al que menos. */
export function fittingExercises(history: readonly WorkoutSession[], today: DayKey, catalog: readonly Exercise[]): FittingExercise[] {
  const from = addDays(today, -FIT_WINDOW_DAYS)
  const recent = history.filter(
    (session) => session.status === 'completed' && session.dayKey >= from && session.dayKey <= today && session.intensity !== 'ligera' && session.proposal?.deload !== true,
  )
  const times = new Map<string, boolean[]>()
  for (const session of recent) {
    for (const performed of session.exercises) {
      if (!isMainExercise(performed) || !performed.sets.some((set) => set.completed)) continue
      times.set(performed.exerciseId, [...(times.get(performed.exerciseId) ?? []), completedAsPlanned(performed)])
    }
  }
  return [...times]
    .flatMap(([id, done]) => {
      const exercise = catalog.find((item) => item.id === id)
      if (!exercise || done.length < FIT_MIN_SESSIONS || done.filter(Boolean).length / done.length < FIT_COMPLETED) return []
      const improvement = improvementOf(id, recent)
      return improvement !== null && improvement >= FIT_IMPROVED ? [{ id, name: exercise.name, improvement }] : []
    })
    .sort((a, b) => b.improvement - a.improvement || a.id.localeCompare(b.id))
}

/** Los que cambia una y otra vez por algo suyo. Hacerlo entero después lo perdona. */
export function repeatedlyChanged(history: readonly WorkoutSession[], today: DayKey, catalog: readonly Exercise[]): string[] {
  const from = addDays(today, -AVOID_WINDOW_DAYS)
  const idByName = new Map(catalog.map((exercise) => [exercise.name, exercise.id]))
  const recent = history.filter((session) => session.dayKey >= from && session.dayKey <= today).sort((a, b) => a.dayKey.localeCompare(b.dayKey) || a.startedAt.localeCompare(b.startedAt))
  const changes = new Map<string, number>()
  for (const session of recent) {
    for (const performed of session.exercises) if (isMainExercise(performed) && completedAsPlanned(performed)) changes.delete(performed.exerciseId)
    const changed = new Set<string>()
    for (const { kind, detail } of session.modifications) {
      const match = kind === 'exercise_changed' ? CHANGE.exec(detail) : null
      const id = match && PERSONAL.test(match[2] ?? match[3] ?? '') ? idByName.get(match[1]) : undefined
      if (id) changed.add(id)
    }
    for (const id of changed) changes.set(id, (changes.get(id) ?? 0) + 1)
  }
  return [...changes].filter(([, count]) => count >= AVOID_CHANGES).map(([id]) => id)
}

/** Con qué se abre una sesión: primero pierna, luego empuje y tirón. */
const PATTERN_ORDER: readonly MovementPattern[] = ['sentadilla', 'bisagra', 'zancada', 'empuje_horizontal', 'tiron_horizontal', 'tiron_vertical', 'empuje_vertical']

/**
 * Los principales con que empieza un bloque nuevo: de los que le funcionan, uno
 * menos de los que fija la zona, para que siempre entre alguno distinto.
 */
export function openingAnchors(history: readonly WorkoutSession[], today: DayKey, focus: SessionFocus, catalog: readonly Exercise[]): string[] {
  const count = Math.max(0, ANCHORS_BY_FOCUS[focus] - 1)
  if (count === 0) return []
  const groups = FOCUS_MUSCLE_GROUPS[focus]
  const byPattern = new Map<MovementPattern, string>()
  for (const { id } of fittingExercises(history, today, catalog)) {
    const exercise = catalog.find((item) => item.id === id)!
    const pattern = patternOf(exercise)
    if (!pattern || !PATTERN_ORDER.includes(pattern) || byPattern.has(pattern) || byPattern.size >= count) continue
    if (exercise.primaryMuscles.some((group) => groups.includes(group))) byPattern.set(pattern, id)
  }
  return PATTERN_ORDER.flatMap((pattern) => byPattern.get(pattern) ?? [])
}

/** «Lo que mejor te funciona ahora: flexiones y remo a una mano.» */
export function describeFitting(fitting: readonly FittingExercise[]): string | null {
  if (fitting.length === 0) return null
  return `Lo que mejor te funciona ahora: ${listNames(fitting.slice(0, 3).map((item) => item.name.toLowerCase()))}. Mejoras y te sale, así que lo repito al empezar cada bloque.`
}
