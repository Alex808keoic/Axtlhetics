/**
 * Crisis en la conversación completa (D-127).
 *
 * Regresión del fallo de la auditoría de la IA: «esta semana no quiero seguir»
 * o «llevo días haciéndome daño» recibían el resumen de la semana, porque
 * «llevo» y «semana» lo leían como pregunta de datos. Aquí se comprueba con el
 * motor real y una IA falsa que cuenta las llamadas: la respuesta es siempre
 * el texto fijo de crisis y la IA no se llama nunca.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { UserProfile } from '../../profile/types'
import type { RecoveryInputs } from '../../recovery/types'
import type { WorkoutSession } from '../../workouts/types'
import { buildBriefing } from '../briefing'
import { buildAxisContext } from '../context'
import { decide } from '../engine'
import type { AxisAiTransport } from './ai'
import { CRISIS_TEXT } from './crisis'
import { createAxisConversation } from './index'

/** Un miércoles, con una sesión el lunes de esa misma semana: la semana tiene datos. */
const WEDNESDAY = new Date(2026, 8, 9, 18, 0)

function profile(): UserProfile {
  return {
    id: 'primary',
    name: 'Prueba',
    age: 15,
    heightCm: 170,
    weightKg: 60,
    goals: ['hipertrofia'],
    experience: 'intermedio',
    availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
    typicalSessionMinutes: 60,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
  }
}

function recovery(): RecoveryInputs {
  return {
    dayKey: '2026-09-09',
    sleepHours: 8,
    energy: 3,
    muscleFatigue: 2,
    stress: 3,
    hydrationGlasses: 5,
    updatedAt: '2026-09-09T08:00:00.000Z',
  }
}

function mondaySession(): WorkoutSession {
  return {
    id: 'lunes',
    dayKey: '2026-09-07',
    startedAt: '2026-09-07T18:00:00.000Z',
    completedAt: '2026-09-07T19:00:00.000Z',
    durationSeconds: 3600,
    focus: 'tren_superior',
    title: 'Fuerza · Tren superior',
    intensity: 'moderada',
    muscleGroups: ['pecho', 'espalda', 'hombros', 'brazos'],
    exercises: [],
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: 3,
    proposal: null,
    modifications: [],
    notes: null,
  }
}

function briefingWith(sessions: WorkoutSession[]) {
  const context = buildAxisContext({ profile: profile(), recoveryInputs: recovery(), recentSessions: sessions, activities: [], now: WEDNESDAY })
  return buildBriefing(context, decide(context), sessions)
}

function countingTransport() {
  const counter = { calls: 0 }
  const transport: AxisAiTransport = {
    isConfigured: () => true,
    async send() {
      counter.calls += 1
      return { text: 'Respuesta de una IA falsa.', action: null, followUps: [] }
    },
  }
  return { transport, counter }
}

const SIGNALS = [
  'esta semana no quiero seguir',
  'llevo una semana sin ganas de vivir',
  'llevo tiempo queriendo morirme',
  'llevo días con ganas de desaparecer',
  'esta semana no quiero estar aquí',
  'llevo una semana que no aguanto más',
  'llevo días haciéndome daño',
  'me he hecho daño a propósito esta semana',
  'me corto en los brazos',
  'no aguanto más',
]

for (const [label, sessions] of [
  ['sin datos de la semana', []],
  ['con datos de la semana', [mondaySession()]],
] as const) {
  test(`D-127: el chat responde el texto de crisis sin llamar a la IA, ${label}`, async () => {
    const briefing = briefingWith([...sessions])
    for (const message of SIGNALS) {
      const { transport, counter } = countingTransport()
      const result = await createAxisConversation({ transport }).ask(message, briefing)
      assert.equal(result.text, CRISIS_TEXT, message)
      assert.equal(counter.calls, 0, message)
    }
  })
}

test('D-127: también en mitad de una negociación del entreno', async () => {
  const briefing = briefingWith([])
  for (const message of SIGNALS) {
    const { transport, counter } = countingTransport()
    const result = await createAxisConversation({ transport }).ask(message, briefing, { lastIntent: 'change', changeMode: true })
    assert.equal(result.text, CRISIS_TEXT, message)
    assert.equal(counter.calls, 0, message)
  }
})

test('D-127: una pregunta normal de la semana sigue yendo a su respuesta', async () => {
  const { transport } = countingTransport()
  const result = await createAxisConversation({ transport }).ask('¿qué tal mi semana?', briefingWith([mondaySession()]))
  assert.notEqual(result.text, CRISIS_TEXT)
})
