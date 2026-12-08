/**
 * D-107: auditoría del entrenador, tanda 2 (lo aprobado). Solo sesiones suaves
 * sin visto bueno médico, descanso por tipo de ejercicio en hipertrofia, igual
 * para hombres y mujeres, calentamiento corto hasta 45 min y rodilla que se
 * trabaja en vez de quitarse.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { UserProfile } from '../profile/types'
import type { RecoveryInputs } from '../recovery/types'
import { findExercise } from '../workouts/catalog'
import { loadsCareZone } from '../workouts/joints'
import { buildBriefing } from './briefing'
import { buildAxisContext } from './context'
import { answerFromBriefing } from './conversation/deterministic'
import { decide } from './engine'
import { restFor, SHORT_ACTIVATION_SECONDS } from './session-builder'

const MONDAY = new Date(2027, 0, 4, 10, 0)
const GOOD: RecoveryInputs = { dayKey: '2027-01-04', sleepHours: 8, energy: 5, muscleFatigue: 1, stress: 1, hydrationGlasses: 8, updatedAt: '2027-01-04T09:00:00.000Z' }

function profile(partial: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'primary',
    name: 'Prueba',
    age: 35,
    sex: 'hombre',
    heightCm: 175,
    weightKg: 75,
    goals: ['hipertrofia'],
    experience: 'avanzado',
    availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
    typicalSessionMinutes: 60,
    equipment: { items: ['barra_dominadas', 'banco'], weights: [5, 10, 15, 20].map((kg) => ({ kind: 'mancuerna' as const, kg, pair: true })) },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...partial,
  }
}

function day(partial: Partial<UserProfile> = {}) {
  const context = buildAxisContext({ profile: profile(partial), recoveryInputs: GOOD, recentSessions: [], activities: [], now: MONDAY })
  return { context, decision: decide(context) }
}

const CHEST_PAIN = { health: { flags: ['dolor_pecho' as const], cleared: false } }

test('sin visto bueno médico, todas las propuestas son suaves y no hay «Más intensa»', () => {
  const { decision } = day(CHEST_PAIN)
  for (const proposal of [decision.primary, ...decision.alternatives]) {
    if (proposal.session) assert.equal(proposal.session.intensity, 'ligera', proposal.label)
  }
  assert.ok(!decision.alternatives.some((p) => p.rule === 'alternative_harder' || p.rule === 'alternative_normal'))
  assert.ok(decision.primary.factors.some((f) => f.key === 'health_check' && /sesiones suaves/.test(f.detail)))
})

test('sin visto bueno médico, AXIS no sube la intensidad aunque se lo pidan', () => {
  const { context, decision } = day(CHEST_PAIN)
  const answer = answerFromBriefing('quiero algo más intenso', buildBriefing(context, decision, [], decision.primary))
  assert.match(answer.text, /visto bueno de tu médico/)
  assert.equal(answer.proposedTarget ?? null, null)
})

test('con el visto bueno, todo vuelve a la normalidad', () => {
  const { decision } = day({ health: { flags: ['dolor_pecho'], cleared: true } })
  assert.notEqual(decision.primary.session?.intensity, 'ligera')
})

test('hipertrofia: compuestos 90–120 s, ejercicios de un músculo 60–90 s', () => {
  assert.ok(restFor(findExercise('flexiones')!, 'hipertrofia') >= 90)
  assert.ok(restFor(findExercise('remo-unilateral')!, 'hipertrofia') >= 90)
  assert.ok(restFor(findExercise('zancadas')!, 'hipertrofia') <= 120)
  const curl = restFor(findExercise('curl-biceps-unilateral')!, 'hipertrofia')
  assert.ok(curl >= 60 && curl <= 90)
})

test('en sesiones de 45 minutos el calentamiento es el corto; en 60, el completo', () => {
  const activation = (minutes: number) =>
    day({ typicalSessionMinutes: minutes }).decision.primary.session?.exercises.find((e) => e.warmupPart === 'activacion')?.reps
  assert.equal(activation(45), SHORT_ACTIVATION_SECONDS)
  assert.notEqual(activation(60), SHORT_ACTIVATION_SECONDS)
})

test('con la rodilla a cuidar, la isométrica en pared y el puente siguen; las zancadas, no', () => {
  assert.equal(loadsCareZone('sentadilla-isometrica-pared', ['rodilla']), false)
  assert.equal(loadsCareZone('puente-talones-silla', ['rodilla']), false)
  assert.equal(loadsCareZone('zancadas', ['rodilla']), true)
  assert.equal(loadsCareZone('sentadilla', ['rodilla']), true)
  assert.equal(loadsCareZone('sentadilla-isometrica-pared', ['tobillo']), false)
})
