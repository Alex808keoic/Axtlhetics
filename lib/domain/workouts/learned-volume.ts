/**
 * Cuánto entreno te va bien (D-146).
 *
 * El objetivo semanal de series (D-034) era el mismo para todos los de un
 * nivel y para todos los músculos. Aquí se corrige con lo que le pasa a cada
 * persona: si un músculo mejora y las series salen, una serie más a la semana;
 * si se estanca y no salen, una menos.
 *
 * Se mira por ventanas de tres semanas ya cerradas y siempre las mismas en el
 * calendario, así que la respuesta no cambia de un día para otro. Todo sale
 * del historial, sin almacén propio: una copia de seguridad lo trae consigo.
 * Sin datos suficientes no se toca nada.
 */

import type { ExperienceLevel } from '../profile/types'
import { daysBetween, startOfWeek, type DayKey } from '../shared/dates'
import { completedAsPlanned } from './history'
import { listNames } from '../shared/text'
import { bestOneRepMax } from './strength'
import { isMainExercise, MUSCLE_GROUP_LABELS, type Exercise, type MuscleGroup, type PerformedExercise, type WorkoutSession } from './types'
import { TRACKED_GROUPS, WEEKLY_SET_TARGET } from './weekly-volume'

/** Series de más o de menos a la semana, por grupo. Ausente: las de su nivel. */
export type VolumeAdjust = Partial<Record<MuscleGroup, number>>

export const LEARNING_WINDOW_WEEKS = 3
/** Sesiones normales de un músculo en la ventana para poder juzgar. */
export const MIN_WINDOW_SESSIONS = 3
/** Lo que tiene que subir la marca para contar como mejora. */
const IMPROVED = 0.03
/** Parte de los ejercicios sin completar: por debajo, las series salen; por encima, es demasiado. */
const FRESH_MISSED = 0.2
const TIRED_MISSED = 0.4
/** Esfuerzo medio de las sesiones (1–5): por encima, todo sale al límite. */
const TIRED_EFFORT = 4.5
/** Solo se sube a quien ya hace las que le tocan. */
const REACHED_SHARE = 0.9
/** Quien ya pasa de su tope semanal (D-108) no necesita más, por bien que vaya. */
const ENOUGH_SHARE = 1.5

/** Hasta dónde se aprende. Quien crece y quien pasa de 65, con más prudencia. */
export function adjustLimits(age: number | null | undefined): { min: number; max: number } {
  if (typeof age === 'number' && (age < 18 || age >= 65)) return { min: -2, max: 2 }
  return { min: -3, max: 4 }
}

type Work = { dayKey: DayKey; performed: PerformedExercise; exercise: Exercise; effort: number | null; session: string }

/** Lo que sube o baja un ejercicio entre su primera y su última vez, o `null` con una sola. */
function trendOf(works: readonly Work[]): number | null {
  const loaded = works.every(({ performed }) => performed.sets.some((set) => set.completed && set.weightKg !== null && set.weightKg > 0))
  const marks = works.flatMap(({ performed }) => {
    const done = performed.sets.filter((set) => set.completed)
    if (done.length === 0) return []
    const mark = loaded ? bestOneRepMax(done) : Math.max(...done.map((set) => set.reps))
    return mark !== null && mark > 0 ? [mark] : []
  })
  if (marks.length < 2) return null
  return marks[marks.length - 1] / marks[0] - 1
}

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/** Qué dice una ventana de un músculo: subir (1), bajar (-1), dejarlo igual (0) o `null` si no hay con qué juzgar. */
function verdict(works: readonly Work[], target: number): 1 | 0 | -1 | null {
  if (new Set(works.map((work) => work.session)).size < MIN_WINDOW_SESSIONS) return null
  const byExercise = new Map<string, Work[]>()
  for (const work of works) byExercise.set(work.exercise.id, [...(byExercise.get(work.exercise.id) ?? []), work])
  const trends = [...byExercise.values()].map(trendOf).filter((value): value is number => value !== null)
  // Pasar a la variante más difícil es mejorar, aunque salgan menos repeticiones.
  const first = (id: string) => byExercise.get(id)?.[0].dayKey
  const steppedUp = [...byExercise.values()].some(([{ exercise, dayKey }]) => {
    const easier = exercise.regressionId ? first(exercise.regressionId) : undefined
    return easier !== undefined && easier < dayKey
  })
  if (trends.length === 0 && !steppedUp) return null

  const missed = works.filter((work) => !completedAsPlanned(work.performed)).length / works.length
  const efforts = [...new Map(works.map((work) => [work.session, work.effort])).values()].filter((value): value is number => value !== null)
  const effort = efforts.length > 0 ? efforts.reduce((total, value) => total + value, 0) / efforts.length : null
  const tired = missed >= TIRED_MISSED || (effort !== null && effort >= TIRED_EFFORT)
  const change = trends.length > 0 ? median(trends) : 0

  if (steppedUp || change >= IMPROVED) {
    const weeks = new Set(works.map((work) => startOfWeek(work.dayKey))).size
    const sets = works.reduce((total, work) => total + work.performed.sets.filter((set) => set.completed).length, 0)
    const share = sets / weeks / target
    return !tired && missed <= FRESH_MISSED && share >= REACHED_SHARE && share < ENOUGH_SHARE ? 1 : 0
  }
  return tired ? -1 : 0
}

/** Un lunes fijo: las ventanas caen siempre en las mismas semanas. */
const ANCHOR_MONDAY: DayKey = '2024-01-01'

/**
 * Las series aprendidas de cada músculo a día de hoy: se recorre el historial
 * ventana a ventana, con un paso de una serie como mucho en cada una.
 */
export function learnedVolume(
  history: readonly WorkoutSession[],
  today: DayKey,
  catalog: readonly Exercise[],
  experience: ExperienceLevel,
  age?: number | null,
): VolumeAdjust {
  // Los días ligeros y las descargas hacen menos a propósito (D-109).
  const normal = history
    .filter((session) => session.status === 'completed' && session.intensity !== 'ligera' && session.proposal?.deload !== true && session.dayKey <= today)
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey) || a.startedAt.localeCompare(b.startedAt))
  if (normal.length < MIN_WINDOW_SESSIONS) return {}

  const byId = new Map(catalog.map((exercise) => [exercise.id, exercise]))
  const days = LEARNING_WINDOW_WEEKS * 7
  const windowOf = (day: DayKey) => Math.floor(daysBetween(ANCHOR_MONDAY, startOfWeek(day)) / days)
  const windows = new Map<number, Map<MuscleGroup, Work[]>>()
  for (const session of normal) {
    const index = windowOf(session.dayKey)
    const groups = windows.get(index) ?? new Map<MuscleGroup, Work[]>()
    windows.set(index, groups)
    for (const performed of session.exercises) {
      const exercise = byId.get(performed.exerciseId)
      if (!exercise || !isMainExercise(performed) || !performed.sets.some((set) => set.completed)) continue
      if (['movilidad', 'acondicionamiento', 'cardio', 'pliometria'].includes(exercise.category)) continue
      for (const group of exercise.primaryMuscles) {
        groups.set(group, [...(groups.get(group) ?? []), { dayKey: session.dayKey, performed, exercise, effort: session.effort ?? null, session: session.id }])
      }
    }
  }

  const base = WEEKLY_SET_TARGET[experience]
  const { min, max } = adjustLimits(age)
  const learned: VolumeAdjust = {}
  // Solo ventanas cerradas: la de hoy aún no dice nada.
  for (let index = windowOf(normal[0].dayKey); index < windowOf(today); index++) {
    const window = windows.get(index)
    // Tres semanas sin entrenar: se vuelve con las de siempre, no con las de más.
    if (!window) {
      for (const group of TRACKED_GROUPS) if ((learned[group] ?? 0) > 0) delete learned[group]
      continue
    }
    for (const group of TRACKED_GROUPS) {
      const step = verdict(window.get(group) ?? [], base + (learned[group] ?? 0))
      if (!step) continue
      const next = Math.min(max, Math.max(min, (learned[group] ?? 0) + step))
      if (next === 0) delete learned[group]
      else learned[group] = next
    }
  }
  return learned
}

/** Cuántas sesiones de esta semana, antes de hoy, trabajaron cada músculo como principal. */
export function groupSessionsThisWeek(history: readonly WorkoutSession[], today: DayKey, catalog: readonly Exercise[]): VolumeAdjust {
  const monday = startOfWeek(today)
  const byId = new Map(catalog.map((exercise) => [exercise.id, exercise]))
  const counts: VolumeAdjust = {}
  for (const session of history) {
    if (session.dayKey < monday || session.dayKey >= today) continue
    const groups = new Set(
      session.exercises
        .filter((performed) => isMainExercise(performed) && performed.sets.some((set) => set.completed))
        .flatMap((performed) => byId.get(performed.exerciseId)?.primaryMuscles ?? []),
    )
    for (const group of groups) counts[group] = (counts[group] ?? 0) + 1
  }
  return counts
}

/** Lo aprendido, en una o dos frases para «Series por músculo». */
export function describeLearnedVolume(adjust: VolumeAdjust, experience: ExperienceLevel): string[] {
  const base = WEEKLY_SET_TARGET[experience]
  const named = (sign: 1 | -1) =>
    TRACKED_GROUPS.filter((group) => Math.sign(adjust[group] ?? 0) === sign).map(
      (group) => `${MUSCLE_GROUP_LABELS[group].toLowerCase()} (${base + (adjust[group] ?? 0)})`,
    )
  const up = named(1)
  const down = named(-1)
  return [
    ...(up.length > 0 ? [`Subo tu objetivo de ${listNames(up)}: has mejorado y las series te salen.`] : []),
    ...(down.length > 0 ? [`Bajo tu objetivo de ${listNames(down)}: no avanzabas y acababas muy justo.`] : []),
  ]
}
