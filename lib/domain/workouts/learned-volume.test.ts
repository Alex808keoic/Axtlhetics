/** Cuánto entreno te va bien (D-146): sube con mejora, baja con estancamiento y cansancio, y nunca se inventa. */

import assert from 'node:assert/strict'
import test from 'node:test'

import { buildSession, estimateMinutes } from '../axis/session-builder'
import { addDays, type DayKey } from '../shared/dates'
import { EXERCISE_CATALOG, findExercise } from './catalog'
import { describeLearnedVolume, learnedVolume, LEARNING_WINDOW_WEEKS } from './learned-volume'
import { isMainExercise, type WorkoutSession } from './types'
import { WEEKLY_SET_TARGET, weeklyVolume } from './weekly-volume'

/** Primer lunes de una ventana: múltiplo de tres semanas desde el 1-1-2024. */
const START = addDays('2024-01-01', 21 * 50) as DayKey

type Week = { reps: number; target?: number; effort?: number; sets?: number }

/** Dos días de flexiones por semana, con cuatro series por defecto. */
function pushups(weeks: readonly (Week | null)[], over: Partial<WorkoutSession> = {}): WorkoutSession[] {
  return weeks.flatMap((week, index) =>
    week === null
      ? []
      : [0, 3].map((offset) => {
          const dayKey = addDays(START, index * 7 + offset)
          const at = `${dayKey}T17:00:00.000Z`
          return {
            id: `${dayKey}`, dayKey, startedAt: at, completedAt: at, durationSeconds: 2400, focus: 'tren_superior', title: 'x', intensity: 'moderada',
            muscleGroups: ['pecho'], totalVolumeKg: 0, status: 'completed', perceivedEffort: null, effort: week.effort ?? 3, proposal: null, modifications: [], notes: null,
            exercises: [{
              exerciseId: 'flexiones', name: 'Flexiones', targetSets: week.sets ?? 4, targetReps: week.target ?? week.reps,
              sets: Array.from({ length: week.sets ?? 4 }, () => ({ reps: week.reps, weightKg: null, completed: true })),
            }],
            ...over,
          } as WorkoutSession
        }),
  )
}
const after = (weeks: number) => addDays(START, weeks * 7) as DayKey
const learn = (history: WorkoutSession[], weeks: number, age: number | null = 30) => learnedVolume(history, after(weeks), EXERCISE_CATALOG, 'principiante', age)
const improving = (from: number): Week[] => [0, 1, 2].map((step) => ({ reps: from + step }))
const stuck: Week = { reps: 8, target: 12, effort: 5 }

test('mejora y le salen las series: una más cada tres semanas, y solo en ese músculo', () => {
  assert.deepEqual(learn(pushups(improving(8)), 3), { pecho: 1 })
  // Para la segunda ya le tocan nueve a la semana: con cinco por día llega; con cuatro, se queda.
  const fuller = improving(11).map((week) => ({ ...week, sets: 5 }))
  assert.equal(learn(pushups([...improving(8), ...fuller]), 6).pecho, 2)
  assert.equal(learn(pushups([...improving(8), ...improving(11)]), 6).pecho, 1)
})

test('la ventana en curso no cuenta: no cambia de un día para otro', () => {
  const history = pushups(improving(8))
  assert.deepEqual(learnedVolume(history, addDays(after(3), -1), EXERCISE_CATALOG, 'principiante', 30), {})
  for (let day = 0; day < LEARNING_WINDOW_WEEKS * 7; day++) assert.equal(learnedVolume(history, addDays(after(3), day), EXERCISE_CATALOG, 'principiante', 30).pecho, 1)
})

test('se estanca y no le salen: una menos; estancado pero fresco, igual', () => {
  assert.equal(learn(pushups([stuck, stuck, stuck]), 3).pecho, -1)
  assert.deepEqual(learn(pushups([{ reps: 10 }, { reps: 10 }, { reps: 10 }]), 3), {})
})

test('mejora sin llegar a sus series: no hace falta pedirle más', () => {
  assert.deepEqual(learn(pushups(improving(8).map((week) => ({ ...week, sets: 2 }))), 3), {})
})

test('quien ya pasa de su tope semanal no recibe más, aunque mejore', () => {
  assert.deepEqual(learn(pushups(improving(8).map((week) => ({ ...week, sets: 7 }))), 3), {})
})

test('topes: un menor no pasa de dos, un adulto de cuatro, y hacia abajo también hay suelo', () => {
  const months = Array.from({ length: 8 }, (_, index) => improving(5 + index * 3)).flat()
  const more = months.map((week) => ({ ...week, sets: 5 }))
  assert.equal(learn(pushups(more), 24, 15).pecho, 2)
  assert.equal(learn(pushups(more), 24, 30).pecho, 4)
  assert.equal(learn(pushups(Array.from({ length: 24 }, () => stuck)), 24, 15).pecho, -2)
})

test('sin datos, con días ligeros o en descarga no aprende nada; y tras un parón largo no se vuelve con las de más', () => {
  assert.deepEqual(learn([], 3), {})
  assert.deepEqual(learn(pushups(improving(8), { intensity: 'ligera' }), 3), {})
  assert.deepEqual(learn(pushups([...improving(8), null, null, null]), 6), {})
})

test('el objetivo y la sesión lo aplican: una serie más, dentro del tiempo, y no en ligeros ni descarga', () => {
  const adjusted = weeklyVolume([], START, EXERCISE_CATALOG, 'principiante', { pecho: 2 })
  assert.equal(adjusted.find((item) => item.group === 'pecho')!.target, WEEKLY_SET_TARGET.principiante + 2)

  const base = { focus: 'tren_superior', intensity: 'moderada', availableMinutes: 60, goals: ['hipertrofia'], experience: 'principiante', today: START } as const
  const setsOf = (session: ReturnType<typeof buildSession>) =>
    session.exercises
      .filter((item) => isMainExercise(item) && findExercise(item.exerciseId)!.primaryMuscles.includes('pecho'))
      .reduce((total, item) => total + item.sets, 0)
  const normal = buildSession(base)
  const up = buildSession({ ...base, volumeAdjust: { pecho: 1 } })
  assert.equal(setsOf(up), setsOf(normal) + 1)
  assert.ok(up.estimatedMinutes <= 60)
  assert.equal(up.estimatedMinutes, estimateMinutes(up.exercises))
  assert.equal(setsOf(buildSession({ ...base, volumeAdjust: { pecho: -1 } })), setsOf(normal) - 1)
  for (const quiet of [{ intensity: 'ligera' as const }, { deload: true }]) {
    assert.deepEqual(buildSession({ ...base, ...quiet, volumeAdjust: { pecho: 1 } }), buildSession({ ...base, ...quiet }))
  }
  // La primera sesión de la semana ya llevó la suya: con una de más, la segunda es la de siempre.
  const history = pushups([{ reps: 8 }]).slice(0, 1)
  const later = { ...base, today: addDays(START, 3), history }
  assert.deepEqual(buildSession({ ...later, volumeAdjust: { pecho: 1 } }), buildSession(later))
})

test('se cuenta en una frase', () => {
  assert.deepEqual(describeLearnedVolume({}, 'principiante'), [])
  assert.deepEqual(describeLearnedVolume({ pecho: 1, espalda: -1 }, 'principiante'), [
    'Subo tu objetivo de pecho (9): has mejorado y las series te salen.',
    'Bajo tu objetivo de espalda (7): no avanzabas y acababas muy justo.',
  ])
})
