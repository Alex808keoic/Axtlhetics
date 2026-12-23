/** Clasificación (D-131): los sentimientos no son la semana, y la semana sigue siéndolo. */

import assert from 'node:assert/strict'
import test from 'node:test'

import { buildBriefing } from '../briefing'
import { buildAxisContext } from '../context'
import { decide } from '../engine'
import { answerFromBriefing } from './deterministic'
import { FEELING_TEXT } from './feelings'
import { detectIntent } from './intents'

const NOW = new Date(2026, 8, 7, 10, 0)
const context = buildAxisContext({
  profile: {
    id: 'primary',
    name: 'Prueba',
    age: 15,
    heightCm: 175,
    weightKg: 68,
    goals: ['fuerza'],
    experience: 'intermedio',
    availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
    typicalSessionMinutes: 60,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
  },
  recoveryInputs: { dayKey: '2026-09-07', sleepHours: 8, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 4, updatedAt: NOW.toISOString() },
  recentSessions: [],
  activities: [],
  now: NOW,
})
const briefing = buildBriefing(context, decide(context), [])
const intentOf = (message: string, changeMode = false) => answerFromBriefing(message, briefing, { lastIntent: null, changeMode }).intent

test('D-131: lo que siente va a la charla, no al resumen de la semana', () => {
  for (const message of [
    'Llevo unos días muy triste',
    'llevo días fatal',
    'esta semana estoy agobiado con los exámenes',
    'llevo una semana con mucha ansiedad',
    'hoy estoy de bajón',
    'me siento solo',
    'lo estoy pasando mal en casa',
    'esta semana estoy muy estresado por el insti',
    '¿por qué estoy tan triste?',
    'estoy desmotivado',
  ]) {
    assert.equal(intentOf(message), 'social', message)
    assert.equal(intentOf(message, true), 'social', `en modo cambio: ${message}`)
  }
  assert.equal(answerFromBriefing('Llevo unos días muy triste', briefing).text, FEELING_TEXT)
})

test('D-131: si además pide un cambio, se atiende el cambio', () => {
  assert.equal(intentOf('estoy triste, quiero una sesión más corta'), 'change')
  assert.equal(intentOf('estoy agobiado, hoy no quiero hacer piernas'), 'change')
})

test('D-131: lo físico y lo que sabe el motor no cambian', () => {
  const cases: [string, string][] = [
    ['estoy cansado', 'tired'],
    ['llevo semanas agotado', 'tired'],
    ['¿cómo voy de estrés?', 'recovery'],
    ['¿qué tal mi semana?', 'week'],
    ['¿Qué llevo esta semana?', 'week'],
    ['cómo voy esta semana', 'week'],
    ['resumen de la semana', 'week'],
    ['llevo una semana entrenando fuerte', 'week'],
    ['llevo 3 semanas sin entrenar', 'week'],
    ['¿cuántos kilos llevo?', 'week'],
    ['¿estoy progresando?', 'week'],
    ['¿qué me queda esta semana?', 'week_plan'],
  ]
  for (const [message, intent] of cases) assert.equal(intentOf(message), intent, message)
})

test('D-131: «semana» o «llevo» sin hablar de entreno ya no son mi semana', () => {
  for (const message of ['esta semana tengo exámenes', 'llevo dos meses viviendo en Madrid', 'la semana ha sido larga en clase']) {
    assert.notEqual(detectIntent(message), 'week', message)
  }
})

test('D-131: el descanso entre series es una pregunta general, no la recuperación', () => {
  for (const message of ['¿Cuánto descanso entre series?', 'cuanto hay que descansar entre serie y serie', '¿cuánto descanso entre series hoy?']) {
    assert.equal(intentOf(message), 'general', message)
  }
  assert.equal(intentOf('¿he descansado bien?'), 'recovery')
})
