/**
 * El cardio suave en el motor y en el entrenamiento (D-120): la resistencia
 * alterna cardio suave e intervalos, un día suave nunca son intervalos, el
 * cardio suave nunca es un día fuerte y se mide en minutos.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { UserProfile } from '../profile/types'
import type { RecoveryInputs } from '../recovery/types'
import { adjustReps, completeSet, maxRepsFor, MAX_CARDIO_SECONDS, reserveQuestionFor, startWorkout, toWorkoutSession } from '../workouts/active-workout'
import { findExercise } from '../workouts/catalog'
import { formatSets, personalRecords } from '../workouts/history'
import { isMainExercise, type WorkoutSession } from '../workouts/types'
import { weeklySets } from '../workouts/weekly-volume'
import { EXERCISE_CATALOG } from '../workouts/catalog'
import { buildAxisContext } from './context'
import { decide } from './engine'
import type { AxisProposal } from './types'

const MONDAY = new Date(2026, 11, 14, 10, 0)
const MONDAY_KEY = '2026-12-14'

function profile(partial: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'primary',
    name: 'Alex',
    age: 30,
    heightCm: 175,
    weightKg: 70,
    goals: ['resistencia'],
    experience: 'intermedio',
    availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
    typicalSessionMinutes: 45,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
    ...partial,
  }
}

const GOOD: RecoveryInputs = {
  dayKey: MONDAY_KEY,
  sleepHours: 8.5,
  energy: 4,
  muscleFatigue: 2,
  stress: 2,
  hydrationGlasses: 6,
  updatedAt: `${MONDAY_KEY}T08:00:00.000Z`,
}

function contextWith(partial: { profile?: UserProfile; recentSessions?: WorkoutSession[]; recoveryInputs?: RecoveryInputs | null } = {}) {
  return buildAxisContext({
    profile: partial.profile ?? profile(),
    recoveryInputs: partial.recoveryInputs === undefined ? GOOD : partial.recoveryInputs,
    recentSessions: partial.recentSessions ?? [],
    activities: [],
    now: MONDAY,
  })
}

function cardioDone(dayKey: string, exerciseId = 'trote-suave'): WorkoutSession {
  return {
    id: `cardio-${dayKey}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T18:30:00.000Z`,
    durationSeconds: 1800,
    focus: 'cardio_suave',
    title: 'Resistencia · Cardio suave',
    intensity: 'moderada',
    muscleGroups: [],
    exercises: [
      { exerciseId, name: findExercise(exerciseId)!.name, sets: [{ reps: 1800, weightKg: null, completed: true }], targetSets: 1, targetReps: 1800 },
    ],
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: null,
    effort: 3,
    proposal: null,
    modifications: [],
    notes: null,
    goal: 'resistencia',
  }
}

test('la primera sesión de resistencia es cardio suave: un bloque en minutos, sin calentamiento ni grupos', () => {
  const decision = decide(contextWith())
  const session = decision.primary.session!
  assert.equal(session.focus, 'cardio_suave')
  assert.equal(session.goal, 'resistencia')
  assert.equal(session.exercises.length, 1, 'sin calentamiento: los primeros minutos suaves lo son')
  const [block] = session.exercises
  assert.ok(isMainExercise(block))
  assert.equal(findExercise(block.exerciseId)?.category, 'cardio')
  assert.equal(block.sets, 1)
  assert.equal(block.reps % 60, 0)
  assert.ok(session.estimatedMinutes <= 45)
  assert.deepEqual(session.muscleGroups, [])
  assert.match(decision.primary.headline, /cardio suave: \d+ minutos/)
})

test('el cardio suave nunca es un día fuerte', () => {
  const decision = decide(contextWith())
  assert.notEqual(decision.primary.session?.intensity, 'alta')
  assert.ok(!decision.primary.factors.some((factor) => factor.key === 'hard_day'))
})

test('tras un cardio suave, la resistencia de hoy son intervalos', () => {
  const decision = decide(contextWith({ recentSessions: [cardioDone('2026-12-12')] }))
  assert.equal(decision.primary.session?.focus, 'acondicionamiento')
})

test('quien empieza camina; con experiencia, trota; con la rodilla a cuidar, nada de impacto', () => {
  const beginner = decide(contextWith({ profile: profile({ experience: 'principiante' }) }))
  assert.equal(beginner.primary.session?.exercises[0].exerciseId, 'caminar-rapido')
  const intermediate = decide(contextWith())
  assert.equal(intermediate.primary.session?.exercises[0].exerciseId, 'trote-suave')
  const knee = decide(contextWith({ profile: profile({ careZones: ['rodilla'] }) }))
  const id = knee.primary.session?.exercises[0].exerciseId
  assert.ok(id === 'caminar-rapido' || id === 'bici-suave', id)
})

test('la forma elegida se respeta si hay material para ella', () => {
  const withBike = decide(
    contextWith({
      profile: profile({ exerciseLevels: { 'cardio-suave': 'bici-suave' }, equipment: { items: ['bici'], weights: [] } }),
    }),
  )
  assert.equal(withBike.primary.session?.exercises[0].exerciseId, 'bici-suave')
  const noBike = decide(contextWith({ profile: profile({ exerciseLevels: { 'cardio-suave': 'bici-suave' }, equipment: { items: [], weights: [] } }) }))
  assert.notEqual(noBike.primary.session?.exercises[0].exerciseId, 'bici-suave')
})

test('con un objetivo de fuerza, el cardio suave se puede pedir como alternativa', () => {
  const decision = decide(contextWith({ profile: profile({ goals: ['hipertrofia'] }) }))
  const cardio = decision.alternatives.find((item) => item.rule === 'alternative_cardio')
  assert.ok(cardio, 'falta la alternativa de cardio suave')
  assert.equal(cardio.session?.focus, 'cardio_suave')
  assert.equal(cardio.session?.goal, 'resistencia')
})

test('el cardio suave no suma series por músculo ni récords', () => {
  const first = cardioDone('2026-12-08')
  const longer: WorkoutSession = {
    ...cardioDone('2026-12-14'),
    exercises: [{ ...cardioDone('2026-12-14').exercises[0], sets: [{ reps: 2400, weightKg: null, completed: true }], targetReps: 2400 }],
  }
  const sets = weeklySets([longer], MONDAY_KEY, EXERCISE_CATALOG)
  assert.equal(sets.piernas, 0)
  assert.deepEqual(personalRecords(longer, [first]), [])
  assert.equal(formatSets(longer.exercises[0].sets, { isTimed: true, cardio: true }), '40 min')
})

test('en el entreno: hasta una hora, de minuto en minuto, y sin preguntar «cuánto más podrías»', () => {
  const decision = decide(contextWith())
  const proposal: AxisProposal = decision.primary
  let workout = startWorkout(proposal, MONDAY)!
  const entry = workout.entries[0]
  assert.equal(maxRepsFor(entry), MAX_CARDIO_SECONDS)
  workout = adjustReps(workout, 60 * 90)
  assert.equal(workout.entries[0].reps, MAX_CARDIO_SECONDS)
  workout = completeSet(workout, new Date(MONDAY.getTime() + 60 * 60_000))
  assert.equal(reserveQuestionFor(workout), null)
  const saved = toWorkoutSession(workout, { status: 'completed', completedAt: new Date(MONDAY.getTime() + 61 * 60_000) })
  assert.equal(saved.focus, 'cardio_suave')
  assert.equal(saved.exercises[0].sets[0].reps, MAX_CARDIO_SECONDS)
})

test('un día ligero con la resistencia pendiente es cardio suave, nunca intervalos', () => {
  // Recuperación justa (D-002): día ligero. Ayer fue cardio suave, así que un día normal tocarían intervalos.
  const tired: RecoveryInputs = { ...GOOD, sleepHours: 6, energy: 2, muscleFatigue: 3, stress: 3, hydrationGlasses: 4 }
  const decision = decide(contextWith({ recoveryInputs: tired, recentSessions: [cardioDone('2026-12-12')] }))
  assert.equal(decision.primary.type, 'LIGHT_TRAINING', decision.primary.rule)
  assert.equal(decision.primary.session?.focus, 'cardio_suave')
  assert.equal(decision.primary.session?.intensity, 'ligera')
})
