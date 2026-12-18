import assert from 'node:assert/strict'
import test from 'node:test'

import type { BodyMeasurement } from '../body/measurements'
import { BODYWEIGHT_SHARE, bodyWeightOn } from '../workouts/bodyweight'
import { EXERCISE_CATALOG } from '../workouts/catalog'
import { exerciseMark, strengthChange } from './strength-marks'

test('D-119: la tabla de peso corporal solo nombra ejercicios del catálogo, por repeticiones y en (0, 1]', () => {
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

test('D-119: la marca cuenta lo que quedaba en reserva y suma pesa y cuerpo', () => {
  const squat = (reserve?: 'tres_mas') => ({
    exerciseId: 'sentadilla-con-pesa',
    name: 'Sentadilla con pesa',
    sets: [{ reps: 10, weightKg: 4, completed: true, ...(reserve ? { reserve } : {}) }],
  })
  // (0,7 × 40 + 4) × (1 + 10/30).
  assert.equal(Math.round(exerciseMark(squat(), 40)! * 10) / 10, 42.7)
  // Con 3 en reserva, hasta el fallo eran 13.
  assert.ok(exerciseMark(squat('tres_mas'), 40)! > exerciseMark(squat(), 40)!)
})

test('D-119: sin «-0 %»', () => {
  assert.equal(Object.is(strengthChange(new Map([['a', 99.9]]), new Map([['a', 100]]))?.percent, -0), false)
})
