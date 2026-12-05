/**
 * D-103: los ejercicios por tiempo de 5 en 5 segundos con su propia pregunta de
 * esfuerzo, y los unilaterales con cada lado apuntado.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { AxisProposal } from '../axis/types'
import { suggestWorkFor } from '../axis/session-builder'
import { restRemaining } from '../shared/rest'
import { findExercise } from './catalog'
import {
  adjustReps,
  adjustSideReps,
  changeExercise,
  completeSet,
  isActiveWorkout,
  nextSetAdvice,
  performedExercises,
  reserveQuestionFor,
  setHoldReserve,
  setReserve,
  sideReps,
  startWorkout,
  toWorkoutSession,
  tracksSides,
  undoLastSet,
  SECONDS_STEP,
} from './active-workout'
import { formatSets, lastPerformanceOf } from './history'
import { nextHoldAfter } from './strength'
import type { PlannedSession, WorkoutSession } from './types'
import { isWorkoutSession, sideWordFor } from './types'

const plan: PlannedSession = {
  focus: 'cuerpo_completo',
  title: 'Fuerza · Cuerpo completo',
  intensity: 'moderada',
  estimatedMinutes: 30,
  muscleGroups: ['espalda'],
  exercises: [
    { exerciseId: 'plancha', name: 'Plancha', sets: 3, reps: 40, isTimed: true, suggestedWeightKg: null, restSeconds: 60, unilateral: false, tempo: null, imageUrl: null },
    { exerciseId: 'remo-unilateral', name: 'Remo unilateral', sets: 2, reps: 10, isTimed: false, suggestedWeightKg: 5, restSeconds: 60, unilateral: true, tempo: null, imageUrl: null },
  ],
}

const proposal: AxisProposal = {
  id: 'p',
  dayKey: '2026-12-07',
  createdAt: '2026-12-07T10:00:00.000Z',
  type: 'TRAINING',
  headline: '',
  reason: '',
  session: plan,
  factors: [],
  label: 'Recomendada',
  rule: 'good_recovery',
}

const START = new Date(2026, 11, 7, 18, 0, 0)

// ---------------------------------------------------------------------------
// Por tiempo
// ---------------------------------------------------------------------------

test('los botones de un ejercicio por tiempo mueven 5 s', () => {
  let workout = startWorkout(proposal, START)!
  workout = adjustReps(workout, SECONDS_STEP)
  assert.equal(workout.entries[0].reps, 45)
  workout = adjustReps(workout, -2 * SECONDS_STEP)
  assert.equal(workout.entries[0].reps, 35)
})

test('tras una serie por tiempo se pregunta cuánto más se aguantaba y la siguiente se ajusta en segundos', () => {
  let workout = startWorkout(proposal, START)!
  workout = completeSet(workout, START) // plancha 1/3, 40 s
  assert.equal(reserveQuestionFor(workout), 0)

  // Buscamos 5–15 s. Con 15–30 s de margen, la siguiente sube.
  workout = setHoldReserve(workout, 0, 'quince_treinta', START)
  assert.equal(workout.entries[0].reps, 50)
  assert.equal(nextSetAdvice(workout, 0), 'Te sobra margen: 50 s en la siguiente.')

  // Cambiar de respuesta parte de la serie hecha, no acumula: al límite, baja.
  workout = setHoldReserve(workout, 0, 'ninguno', START)
  assert.equal(workout.entries[0].reps, 35)
  assert.equal(nextSetAdvice(workout, 0), '35 s en la siguiente.')
  // Y aguantar hasta no poder más alarga el descanso, como llegar al fallo (D-086).
  assert.equal(restRemaining(workout.rest, START)?.remainingSeconds, 90)

  // En lo buscado, se repite.
  workout = setHoldReserve(workout, 0, 'cinco_quince', START)
  assert.equal(workout.entries[0].reps, 40)
  assert.equal(restRemaining(workout.rest, START)?.remainingSeconds, 60)
})

test('la escala de repeticiones no sirve en un ejercicio por tiempo, ni la de tiempo en uno de repeticiones', () => {
  let workout = startWorkout(proposal, START)!
  workout = completeSet(workout, START)
  assert.deepEqual(setReserve(workout, 0, 'tres_mas', START), workout)
})

test('nextHoldAfter: hacia donde dice la respuesta, de 5 en 5, como mucho 10 s y nunca por debajo de 5', () => {
  assert.equal(nextHoldAfter(40, 'cinco_quince', 'cinco_quince', 300), 40)
  assert.equal(nextHoldAfter(40, 'ninguno', 'cinco_quince', 300), 35)
  assert.equal(nextHoldAfter(40, 'quince_treinta', 'cinco_quince', 300), 50)
  assert.equal(nextHoldAfter(40, 'treinta_mas', 'cinco_quince', 300), 50, 'no más de 10 s de golpe')
  assert.equal(nextHoldAfter(5, 'ninguno', 'cinco_quince', 300), 5)
  // En una sesión ligera se busca más margen (15–30 s): con 5–15, baja.
  assert.equal(nextHoldAfter(40, 'cinco_quince', 'quince_treinta', 300), 30)
})

function sessionWith(holdReserve: 'ninguno' | 'cinco_quince' | 'quince_treinta' | 'treinta_mas', seconds = 40): WorkoutSession {
  let workout = startWorkout(proposal, START)!
  workout = adjustReps(workout, seconds - 40)
  // Todas las series con lo previsto: si no, la progresión lo leería como a medias.
  workout = { ...workout, entries: workout.entries.map((entry, i) => (i === 0 ? { ...entry, targetReps: seconds } : entry)) }
  for (let i = 0; i < 3; i += 1) workout = completeSet(workout, START)
  workout = setHoldReserve(workout, 0, holdReserve, START)
  return toWorkoutSession(workout, { status: 'completed', completedAt: START })
}

test('la próxima vez, la plancha sube según lo que se aguantaba en la última serie', () => {
  const plank = findExercise('plancha')!
  const next = (hold: Parameters<typeof sessionWith>[0]) =>
    // Desde 20 s, lejos del techo de segundos de la plancha.
    suggestWorkFor(plank, { intensity: 'moderada', experience: 'intermedio', history: [sessionWith(hold, 20)] }).reps
  const steps = [next('ninguno'), next('cinco_quince'), next('quince_treinta'), next('treinta_mas')]
  const base = steps[0]
  assert.deepEqual(steps.map((value) => value - base), [0, 5, 10, 15])
})

test('lo contestado viaja con la sesión y se guarda bien', () => {
  const session = sessionWith('quince_treinta')
  assert.equal(session.exercises[0].holdReserve, 'quince_treinta')
  assert.equal(session.exercises[0].sets[2].holdReserve, 'quince_treinta')
  assert.ok(isWorkoutSession(session))
  assert.equal(lastPerformanceOf('plancha', [session])?.holdReserve, 'quince_treinta')
})

// ---------------------------------------------------------------------------
// Unilaterales
// ---------------------------------------------------------------------------

test('«por brazo», «por pierna» o «por lado» según el ejercicio', () => {
  assert.equal(sideWordFor('tiron'), 'por brazo')
  assert.equal(sideWordFor('empuje'), 'por brazo')
  assert.equal(sideWordFor('piernas'), 'por pierna')
  assert.equal(sideWordFor('core'), 'por lado')
})

function atRow(): ReturnType<typeof startWorkout> {
  let workout = startWorkout(proposal, START)!
  for (let i = 0; i < 3; i += 1) workout = completeSet(workout, START) // la plancha entera
  return workout
}

test('en un unilateral por repeticiones se apunta cada lado; la serie cuenta el lado que menos hizo', () => {
  let workout = atRow()!
  const row = workout.entries[1]
  assert.ok(tracksSides(row))
  assert.ok(!tracksSides(workout.entries[0]), 'la plancha no')
  assert.deepEqual(sideReps(row), { left: 10, right: 10 })

  workout = adjustSideReps(workout, 'right', -2)
  assert.deepEqual(sideReps(workout.entries[1]), { left: 10, right: 8 })
  workout = completeSet(workout, START)

  const [set] = workout.entries[1].sets
  assert.deepEqual({ reps: set.reps, left: set.left, right: set.right }, { reps: 8, left: 10, right: 8 })
  // La siguiente serie vuelve a lo previsto en los dos lados.
  assert.deepEqual(sideReps(workout.entries[1]), { left: 10, right: 10 })
  assert.ok(isActiveWorkout(workout))
})

test('deshacer devuelve los dos lados como se apuntaron', () => {
  let workout = atRow()!
  workout = adjustSideReps(workout, 'left', -1)
  workout = completeSet(workout, START)
  workout = undoLastSet(workout)
  assert.deepEqual(sideReps(workout.entries[1]), { left: 9, right: 10 })
  assert.equal(workout.entries[1].sets.length, 0)
})

test('ajustar la serie tras contestar el margen pone los dos lados igual', () => {
  let workout = atRow()!
  workout = adjustSideReps(workout, 'left', 1)
  workout = completeSet(workout, START)
  workout = setReserve(workout, 1, 'tres_mas', START)
  const { left, right } = sideReps(workout.entries[1])
  assert.equal(left, right)
})

test('cambiar de ejercicio olvida los lados y el margen del anterior', () => {
  let workout = atRow()!
  workout = adjustSideReps(workout, 'left', 2)
  const pushUp = findExercise('flexiones')!
  workout = changeExercise(workout, { exercise: pushUp, sets: 2, reps: 12, weightKg: null, loads: [] })
  const entry = workout.entries[1]
  assert.equal(entry.repsLeft, undefined)
  assert.equal(entry.repsRight, undefined)
})

test('los lados se ven en el historial cuando no son iguales', () => {
  let workout = atRow()!
  workout = adjustSideReps(workout, 'right', -1)
  workout = completeSet(workout, START)
  workout = completeSet(workout, START)
  const [, row] = performedExercises(workout)
  assert.equal(formatSets(row.sets, { isTimed: false }), '10-9, 10-10 (izq-der) · 5 kg')

  const even = atRow()!
  const done = completeSet(completeSet(even, START), START)
  assert.equal(formatSets(performedExercises(done)[1].sets, { isTimed: false }), '2 × 10 · 5 kg')
  assert.ok(isWorkoutSession(toWorkoutSession(workout, { status: 'completed', completedAt: START })))
})
