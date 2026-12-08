import assert from 'node:assert/strict'
import test from 'node:test'

import { buildAxisContext } from '../axis/context'
import { EXERCISE_CATALOG } from './catalog'
import { minimumWorkSeconds, plausibleSession } from './plausibility'
import type { PerformedExercise, WorkoutSession } from './types'
import { weeklySets } from './weekly-volume'

function done(exerciseId: string, reps: number[], partial: Partial<PerformedExercise> = {}): PerformedExercise {
  return { exerciseId, name: exerciseId, sets: reps.map((r) => ({ reps: r, weightKg: null, completed: true })), ...partial }
}

function session(exercises: PerformedExercise[], durationSeconds: number): WorkoutSession {
  return {
    id: 's1',
    dayKey: '2026-10-13',
    startedAt: '2026-10-13T18:00:00.000Z',
    completedAt: '2026-10-13T18:30:00.000Z',
    durationSeconds,
    focus: 'tren_superior',
    title: 'Fuerza · Tren superior',
    intensity: 'moderada',
    muscleGroups: ['pecho'],
    exercises,
    totalVolumeKg: 0,
    status: 'abandoned',
    perceivedEffort: null,
    proposal: null,
    modifications: [],
    notes: null,
  }
}

test('D-106: 2 × 10 flexiones en 14 s no son trabajo', () => {
  const stored = session([done('flexiones', [10, 10])], 14)
  assert.equal(minimumWorkSeconds(stored, EXERCISE_CATALOG), 30)
  const plausible = plausibleSession(stored, EXERCISE_CATALOG)
  assert.ok(plausible.exercises[0].sets.every((set) => !set.completed))
  assert.equal(weeklySets([stored], '2026-10-14', EXERCISE_CATALOG).pecho, 0)
  // Lo guardado no cambia.
  assert.ok(stored.exercises[0].sets.every((set) => set.completed))
})

test('D-106: una sesión con tiempo de sobra cuenta entera', () => {
  const stored = session([done('flexiones', [10, 10])], 600)
  assert.equal(plausibleSession(stored, EXERCISE_CATALOG), stored)
  assert.equal(weeklySets([stored], '2026-10-14', EXERCISE_CATALOG).pecho, 2)
})

test('D-106: una serie por tiempo de menos de 5 s no cuenta; el resto sí', () => {
  const stored = session([done('plancha', [2, 30]), done('flexiones', [10])], 900)
  const plausible = plausibleSession(stored, EXERCISE_CATALOG)
  assert.deepEqual(plausible.exercises[0].sets.map((set) => set.completed), [false, true])
  assert.equal(plausible.exercises[1].sets[0].completed, true)
})

test('D-106: sin duración guardada no se juzga la sesión', () => {
  const stored = session([done('flexiones', [10, 10])], 0)
  assert.equal(plausibleSession(stored, EXERCISE_CATALOG), stored)
})

test('D-106: el calentamiento no se toca', () => {
  const stored = session([done('flexiones', [5], { phase: 'calentamiento' }), done('flexiones', [10, 10])], 10)
  const plausible = plausibleSession(stored, EXERCISE_CATALOG)
  assert.equal(plausible.exercises[0].sets[0].completed, true)
  assert.equal(plausible.exercises[1].sets[0].completed, false)
})

test('D-106: el contexto de AXIS decide sin las series imposibles', () => {
  const context = buildAxisContext({
    profile: null,
    recoveryInputs: null,
    recentSessions: [session([done('flexiones', [10, 10])], 14)],
    activities: [],
    now: new Date(2026, 9, 14, 10),
  })
  assert.ok(context.recentSessions[0].exercises[0].sets.every((set) => !set.completed))
})
