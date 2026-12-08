/**
 * D-109: un día ligero no frena la progresión. Sus repeticiones de menos ya no
 * son la referencia del siguiente día normal.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { findExercise } from '../workouts/catalog'
import type { WorkoutSession } from '../workouts/types'
import { progressionHistory, suggestWorkFor } from './session-builder'

function done(dayKey: string, reps: number, sets: number, intensity: 'moderada' | 'ligera', reserve: 'una_dos' | 'tres_mas'): WorkoutSession {
  return {
    id: `s-${dayKey}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T18:45:00.000Z`,
    durationSeconds: 2700,
    focus: 'tren_superior',
    title: 'Sesión',
    intensity,
    muscleGroups: ['pecho'],
    exercises: [
      {
        exerciseId: 'flexiones-negativas',
        name: 'Flexiones negativas',
        sets: Array.from({ length: sets }, () => ({ reps, weightKg: null, completed: true, reserve })),
        reserve,
        targetSets: sets,
        targetReps: reps,
      },
    ],
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: null,
    effort: 3,
    proposal: null,
    modifications: [],
    notes: null,
  }
}

const negativas = findExercise('flexiones-negativas')!
const options = { goal: 'hipertrofia' as const, experience: 'principiante' as const }

test('tras 3×6 en un día normal y 2×4 en uno ligero, el siguiente normal sube de 6', () => {
  const history = [done('2027-01-12', 4, 2, 'ligera', 'tres_mas'), done('2027-01-07', 6, 3, 'moderada', 'una_dos')]
  const normal = suggestWorkFor(negativas, { ...options, intensity: 'moderada', history })
  assert.ok(normal.reps > 6, `reps: ${normal.reps}`)
  // Sin el día ligero, lo mismo: el ligero ya no cambia nada.
  const without = suggestWorkFor(negativas, { ...options, intensity: 'moderada', history: history.slice(1) })
  assert.equal(normal.reps, without.reps)
})

test('el día ligero sigue partiendo de lo último que se hizo', () => {
  const history = [done('2027-01-12', 4, 2, 'ligera', 'tres_mas'), done('2027-01-07', 6, 3, 'moderada', 'una_dos')]
  const light = suggestWorkFor(negativas, { ...options, intensity: 'ligera', history })
  const fromLight = suggestWorkFor(negativas, { ...options, intensity: 'ligera', history: history.slice(0, 1) })
  assert.equal(light.reps, fromLight.reps)
})

test('si solo se ha hecho en días ligeros, esos cuentan', () => {
  const history = [done('2027-01-12', 8, 2, 'ligera', 'una_dos')]
  assert.equal(progressionHistory(history).length, 0)
  const normal = suggestWorkFor(negativas, { ...options, intensity: 'moderada', history })
  assert.ok(normal.reps >= 8, `reps: ${normal.reps}`)
})
