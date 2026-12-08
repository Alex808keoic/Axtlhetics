/**
 * Auditoría, tanda 1 (restos): sin sesión cuando una actividad no deja tiempo
 * (M1) y un «vale» o un emoji en modo cambio no se convierte en otra propuesta
 * (CH2).
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { ScheduledActivity, UserProfile } from '../profile/types'
import type { RecoveryInputs } from '../recovery/types'
import { buildBriefing } from './briefing'
import { buildAxisContext } from './context'
import { answerFromBriefing } from './conversation/deterministic'
import { decide } from './engine'

function profile(): UserProfile {
  return {
    id: 'primary',
    name: 'Prueba',
    age: 30,
    sex: 'hombre',
    heightCm: 178,
    weightKg: 75,
    goals: ['hipertrofia'],
    experience: 'intermedio',
    availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
    typicalSessionMinutes: 45,
    equipment: { items: [], weights: [{ kind: 'mancuerna', kg: 10, pair: true }] },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  }
}

const GOOD: RecoveryInputs = { dayKey: '2027-01-06', sleepHours: 8, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 8, updatedAt: '2027-01-06T09:00:00.000Z' }

function yoga(startMinute: number): ScheduledActivity {
  return {
    id: 'yoga',
    name: 'Yoga',
    weekday: 2,
    date: null,
    startMinute,
    endMinute: startMinute + 60,
    intensity: 'baja',
    loadsMuscleGroups: ['core'],
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  }
}

// Miércoles 6 de enero a las 17:00.
const NOW = new Date(2027, 0, 6, 17, 0)

test('M1: con una actividad en 40 minutos no se propone entrenar antes', () => {
  const context = buildAxisContext({ profile: profile(), recoveryInputs: GOOD, recentSessions: [], activities: [yoga(17 * 60 + 40)], now: NOW })
  const { primary } = decide(context)
  assert.equal(primary.rule, 'no_time_before_activity')
  assert.equal(primary.session, null)
  assert.match(primary.reason, /Antes de yoga no queda tiempo/)
})

test('M1: con tiempo de sobra, la actividad no cambia nada', () => {
  const context = buildAxisContext({ profile: profile(), recoveryInputs: GOOD, recentSessions: [], activities: [yoga(20 * 60)], now: NOW })
  assert.notEqual(decide(context).primary.rule, 'no_time_before_activity')
})

test('CH2: tras pedir menos tiempo, «vale» o «💪» no proponen otra cosa', () => {
  const context = buildAxisContext({ profile: profile(), recoveryInputs: GOOD, recentSessions: [], activities: [], now: NOW })
  const decision = decide(context)
  const briefing = buildBriefing(context, decision, [], decision.primary, null, [])
  const first = answerFromBriefing('solo tengo 25 minutos', briefing, { lastIntent: 'change', changeMode: true })
  assert.ok(first.changeRequest)
  for (const message of ['vale', '💪💪💪', 'what should I train today?']) {
    const next = answerFromBriefing(message, briefing, { lastIntent: 'change', changeMode: true, lastChangeRequest: first.changeRequest })
    assert.equal(next.proposedTarget ?? null, null, message)
  }
  const ack = answerFromBriefing('vale', briefing, { lastIntent: 'change', changeMode: true, lastChangeRequest: first.changeRequest })
  assert.match(ack.text, /pulsa «Confirmar cambio»/)
})
