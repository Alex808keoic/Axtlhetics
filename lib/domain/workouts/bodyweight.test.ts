import assert from 'node:assert/strict'
import test from 'node:test'

import type { BodyMeasurement } from '../body/measurements'
import { computeHistoryStats } from '../history/stats'
import { BODYWEIGHT_SHARE, bodyWeightOn, exerciseVolumeKg, sessionVolumeKg } from './bodyweight'
import { EXERCISE_CATALOG, findExercise } from './catalog'
import type { PerformedExercise, WorkoutSession } from './types'

function done(exerciseId: string, reps: number[], weightKg: number | null = null, extra: Partial<PerformedExercise> = {}): PerformedExercise {
  return {
    exerciseId,
    name: findExercise(exerciseId)?.name ?? exerciseId,
    sets: reps.map((r) => ({ reps: r, weightKg, completed: true })),
    ...extra,
  }
}

test('D-119: las flexiones cuentan el peso corporal que mueven', () => {
  // 3 × 10 flexiones con 40 kg: 30 × 0,64 × 40 = 768 kg.
  assert.equal(exerciseVolumeKg(done('flexiones', [10, 10, 10]), 40), 768)
  // Sin peso conocido, como antes: nada.
  assert.equal(exerciseVolumeKg(done('flexiones', [10, 10, 10]), null), 0)
})

test('D-119: con pesa y cuerpo, suman los dos; solo pesa, como antes', () => {
  // Sentadilla con 4 kg y 40 kg de cuerpo: 10 × (28 + 4).
  assert.equal(exerciseVolumeKg(done('sentadilla-con-pesa', [10], 4), 40), 320)
  // Un curl no mueve el cuerpo: 10 × 4.
  assert.equal(exerciseVolumeKg(done('curl-mancuernas', [10], 4), 40), 40)
})

test('D-119: lo que no se cuenta: series sin completar, calentamiento, tiempo y core', () => {
  const half = done('flexiones', [10, 10])
  half.sets[1].completed = false
  assert.equal(exerciseVolumeKg(half, 40), Math.round(10 * 0.64 * 40 * 100) / 100)
  assert.equal(exerciseVolumeKg(done('flexiones', [5], null, { phase: 'calentamiento' }), 40), 0)
  assert.equal(exerciseVolumeKg(done('plancha', [30, 30]), 40), 0)
  assert.equal(exerciseVolumeKg(done('dead-bug', [10]), 40), 0)
})

test('D-119: la tabla solo nombra ejercicios del catálogo, por repeticiones y en (0, 1]', () => {
  for (const [id, share] of Object.entries(BODYWEIGHT_SHARE)) {
    const exercise = EXERCISE_CATALOG.find((item) => item.id === id)
    assert.ok(exercise, `${id} no está en el catálogo`)
    assert.equal(exercise.work.isTimed, false, `${id} va por tiempo`)
    assert.ok(share > 0 && share <= 1, id)
  }
})

test('D-119: el peso de cada día es el último pesaje hasta ese día, o el del perfil', () => {
  const weights: BodyMeasurement[] = [
    { dayKey: '2026-11-01', weightKg: 39, perimeters: {}, updatedAt: '2026-11-01T08:00:00.000Z' },
    { dayKey: '2026-12-01', weightKg: 41, perimeters: {}, updatedAt: '2026-12-01T08:00:00.000Z' },
  ]
  assert.equal(bodyWeightOn('2026-10-20', weights, 38), 38)
  assert.equal(bodyWeightOn('2026-11-15', weights, 38), 39)
  assert.equal(bodyWeightOn('2026-12-10', weights, 38), 41)
})

test('D-119: el Historial compara con el volumen que se le pasa', () => {
  const session = (dayKey: string, exercises: PerformedExercise[]): WorkoutSession => ({
    id: dayKey,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T18:40:00.000Z`,
    durationSeconds: 2400,
    focus: 'tren_superior',
    title: 'Fuerza · Tren superior',
    intensity: 'moderada',
    muscleGroups: ['pecho'],
    exercises,
    totalVolumeKg: 0,
    effort: null,
    status: 'completed',
    modifications: [],
    proposal: null,
  }) as unknown as WorkoutSession
  const sessions = [session('2026-12-08', [done('flexiones', [10])]), session('2026-12-15', [done('flexiones', [10, 10])])]
  const stored = computeHistoryStats(sessions, 'semana', '2026-12-15')
  assert.equal(stored.totalVolumeKg, 0)
  assert.equal(stored.performance.available, false)
  const withBody = computeHistoryStats(sessions, 'semana', '2026-12-15', (s) => sessionVolumeKg(s.exercises, 40))
  assert.equal(withBody.totalVolumeKg, 512)
  assert.equal(withBody.performance.percent, 100)
})
