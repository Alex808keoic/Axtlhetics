/**
 * D-108: auditoría del entrenador, tanda 3. Piernas con deporte de pierna, tope
 * semanal por grupo, techo de repeticiones, escalera contra el estancamiento e
 * isquios protegidos.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { ScheduledActivity, UserProfile } from '../profile/types'
import type { RecoveryInputs } from '../recovery/types'
import { findExercise } from '../workouts/catalog'
import { isMainExercise, type WorkoutSession } from '../workouts/types'
import { buildAxisContext } from './context'
import { decide } from './engine'
import { deriveFacts } from './facts'
import { chooseFocus } from './rules'
import { HAMSTRING_EXERCISES, MAX_REPS_BY_GOAL, repCapFor } from './session-builder'

function profile(partial: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'primary',
    name: 'Prueba',
    age: 25,
    sex: 'hombre',
    heightCm: 178,
    weightKg: 72,
    goals: ['hipertrofia'],
    experience: 'principiante',
    availableWeekdays: [0, 1, 3, 4, 5, 6],
    typicalSessionMinutes: 45,
    equipment: { items: [], weights: [{ kind: 'mancuerna', kg: 10, pair: true }] },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...partial,
  }
}

function basketball(weekday: number): ScheduledActivity {
  return {
    id: `b-${weekday}`,
    name: 'Baloncesto',
    weekday: weekday as ScheduledActivity['weekday'],
    date: null,
    startMinute: 1080,
    endMinute: 1200,
    intensity: 'alta',
    loadsMuscleGroups: ['piernas', 'gluteos', 'core'],
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  }
}

function recovery(dayKey: string): RecoveryInputs {
  return { dayKey, sleepHours: 8, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 8, updatedAt: `${dayKey}T09:00:00.000Z` }
}

function upper(dayKey: string): WorkoutSession {
  return {
    id: `u-${dayKey}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T18:45:00.000Z`,
    durationSeconds: 2700,
    focus: 'tren_superior',
    title: 'Hipertrofia · Tren superior',
    intensity: 'moderada',
    muscleGroups: ['pecho', 'espalda', 'hombros', 'brazos'],
    exercises: [{ exerciseId: 'flexiones', name: 'Flexiones', sets: [10, 10, 10].map((reps) => ({ reps, weightKg: null, completed: true })), targetSets: 3, targetReps: 10 }],
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: null,
    effort: 3,
    proposal: null,
    modifications: [],
    notes: null,
  }
}

// Baloncesto miércoles y domingo. Lunes 2027-01-04, jueves 2027-01-07.
const SPORTS = [basketball(2), basketball(6)]

function factsOn(date: Date, sessions: WorkoutSession[] = []) {
  const dayKey = date.toISOString().slice(0, 10)
  return deriveFacts(buildAxisContext({ profile: profile(), recoveryInputs: recovery(dayKey), recentSessions: sessions, activities: SPORTS, now: date }))
}

test('el día después del partido no es de piernas si queda un día limpio en la semana', () => {
  // Lunes tras el domingo: el viernes es limpio (sin deporte ni antes ni después).
  const monday = factsOn(new Date(2027, 0, 4, 10))
  assert.equal(monday.legDayDue, false)
  assert.equal(chooseFocus(monday), 'tren_superior')
})

test('el viernes limpio, con las piernas atrasadas, es día de piernas y se explica', () => {
  const friday = new Date(2027, 0, 8, 10)
  const facts = factsOn(friday, [upper('2027-01-04')])
  assert.equal(facts.legDayDue, true)
  const context = buildAxisContext({ profile: profile(), recoveryInputs: recovery('2027-01-08'), recentSessions: [upper('2027-01-04')], activities: SPORTS, now: friday })
  const { primary } = decide(context)
  // Principiante con 3 sesiones (D-116): el día de piernas es de cuerpo completo, con piernas.
  assert.equal(primary.session?.focus, 'cuerpo_completo')
  assert.ok(primary.session?.muscleGroups.includes('piernas'))
  assert.ok(primary.factors.some((f) => f.key === 'leg_day'))
  // Con más experiencia sigue siendo de tren inferior.
  const advanced = buildAxisContext({
    profile: profile({ experience: 'intermedio' }),
    recoveryInputs: recovery('2027-01-08'),
    recentSessions: [upper('2027-01-04')],
    activities: SPORTS,
    now: friday,
  })
  assert.equal(decide(advanced).primary.session?.focus, 'tren_inferior')
})

test('con la última sesión de la semana, las piernas van aunque sea el día después del partido', () => {
  // Menor de 16: 3 sesiones; lunes y martes hechas, el jueves es la última.
  const thursday = new Date(2027, 0, 7, 10)
  const sessions = [upper('2027-01-04'), upper('2027-01-05')]
  const facts = deriveFacts(buildAxisContext({ profile: profile({ age: 14 }), recoveryInputs: recovery('2027-01-07'), recentSessions: sessions, activities: SPORTS, now: thursday }))
  assert.equal(facts.legDayDue, true)
  // Principiante (D-116): cuerpo completo, que también lleva piernas.
  assert.equal(chooseFocus(facts), 'cuerpo_completo')
})

test('nunca piernas el día antes del partido', () => {
  const tuesday = factsOn(new Date(2027, 0, 5, 10))
  assert.equal(tuesday.legDayDue, false)
  assert.notEqual(chooseFocus(tuesday), 'tren_inferior')
})

test('una zona con un grupo pasado de 1,5 × su objetivo pierde frente a otra', () => {
  const facts = { ...factsOn(new Date(2027, 0, 4, 10)), legDayDue: false }
  const over = { ...facts, gymFulfilment: { ...facts.gymFulfilment!, brazos: 1.6, pecho: 1.6 }, yesterdayActivity: null, yesterdayMuscleGroups: [] }
  assert.notEqual(chooseFocus(over), 'tren_superior')
})

test('techo de repeticiones: 15 en fuerza, 20 en hipertrofia; los isométricos no', () => {
  assert.equal(MAX_REPS_BY_GOAL.fuerza, 15)
  assert.ok(repCapFor(findExercise('sentadilla')!, 'hipertrofia') <= 20)
  assert.ok(repCapFor(findExercise('elevacion-gemelos')!, 'hipertrofia') <= 20)
  assert.ok(repCapFor(findExercise('sentadilla')!, 'fuerza') <= 15)
  const plank = findExercise('plancha')!
  assert.equal(repCapFor(plank, 'hipertrofia'), Math.round(plank.work.reps * 1.6))
})

test('con deporte de salto y sin isquios esta semana, la sesión de pierna lleva uno aunque no guste, y se explica', () => {
  const friday = new Date(2027, 0, 8, 10)
  const disliked = ['peso-muerto-unilateral', 'puente-talones-silla', 'peso-muerto-rumano-mancuernas']
  const context = buildAxisContext({ profile: profile({ dislikedExercises: disliked }), recoveryInputs: recovery('2027-01-08'), recentSessions: [upper('2027-01-04')], activities: SPORTS, now: friday })
  const { primary } = decide(context)
  const hamstring = primary.session?.exercises.find((item) => isMainExercise(item) && HAMSTRING_EXERCISES.includes(item.exerciseId))
  assert.ok(hamstring, primary.session?.exercises.map((e) => e.exerciseId).join(','))
  assert.ok(primary.factors.some((f) => f.key === 'hamstrings'))
})
