/**
 * D-118: cambiar de zona con una zona cansada (caso real de Alex).
 *
 * Baloncesto lunes (flojo), miércoles (fuerte) y jueves (medio). El viernes
 * pidió «estoy más fatigado de tren inferior que de tren superior, ¿se podría
 * cambiar a tren superior o todo el cuerpo?» y AXIS entendía que quería piernas
 * —la primera zona nombrada—, o le decía que no era lo que le propondría porque
 * solo miraba las sesiones, no el baloncesto.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { ScheduledActivity, UserProfile } from '../profile/types'
import { buildBriefing } from './briefing'
import { buildAxisContext } from './context'
import { answerFromBriefing } from './conversation/deterministic'
import { detectFocusRoles } from './conversation/intents'
import { parseChangeRequest } from './conversation/negotiation'
import { decide } from './engine'
import { deriveFacts } from './facts'

const FRIDAY = new Date(2026, 11, 18, 10, 0)
const FRIDAY_KEY = '2026-12-18'

function profile(partial: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'primary',
    name: 'Alex',
    age: 15,
    sex: 'hombre',
    heightCm: 161,
    weightKg: 40,
    goals: ['fuerza', 'hipertrofia', 'rendimiento_deportivo'],
    experience: 'principiante',
    // Todos menos el miércoles.
    availableWeekdays: [0, 1, 3, 4, 5, 6],
    typicalSessionMinutes: 45,
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...partial,
  }
}

function basket(weekday: ScheduledActivity['weekday'], intensity: ScheduledActivity['intensity']): ScheduledActivity {
  return {
    id: `b-${weekday}`,
    name: 'Basquet',
    weekday,
    date: null,
    startMinute: 18 * 60,
    endMinute: 20 * 60,
    intensity,
    loadsMuscleGroups: ['piernas', 'gluteos', 'core'],
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
  }
}

const ACTIVITIES = [basket(0, 'baja'), basket(2, 'alta'), basket(3, 'media')]
const RECOVERY = {
  dayKey: FRIDAY_KEY,
  sleepHours: 8,
  energy: 3 as const,
  muscleFatigue: 3 as const,
  stress: 2 as const,
  hydrationGlasses: 5,
  updatedAt: `${FRIDAY_KEY}T08:00:00.000Z`,
}

function friday() {
  const context = buildAxisContext({ profile: profile(), recoveryInputs: RECOVERY, recentSessions: [], activities: ACTIVITIES, now: FRIDAY })
  return { context, briefing: buildBriefing(context, decide(context), []) }
}

test('D-118: la zona cansada no es la que se pide', () => {
  const cases: [string, string | null, string | null][] = [
    ['Estoy más fatigado de tren inferior que de tren superior, ¿se podría cambiar a tren superior o todo el cuerpo?', 'tren_superior', 'tren_inferior'],
    ['Estoy cansado de piernas, ¿puedo hacer tren superior?', 'tren_superior', 'tren_inferior'],
    ['Tengo las piernas muy cargadas, prefiero hacer tren superior', 'tren_superior', 'tren_inferior'],
    ['Tengo agujetas en las piernas, hagamos pecho', 'tren_superior', 'tren_inferior'],
    ['Estoy cansado de piernas', null, 'tren_inferior'],
    ['Quiero hacer piernas', 'tren_inferior', null],
  ]
  for (const [message, wanted, tired] of cases) {
    const roles = detectFocusRoles(message)
    assert.equal(roles.wanted, wanted, message)
    assert.equal(roles.tired, tired, message)
  }
  assert.equal(detectFocusRoles('No quiero hacer tren superior, tengo las piernas cansadas').wantedNegated, true)
})

test('D-118: cansado de una zona y pidiendo otra es pedir la otra', () => {
  const request = parseChangeRequest('Estoy cansado de piernas, ¿puedo hacer tren superior?')
  assert.equal(request.kind, 'want_focus')
  assert.equal(request.focus, 'tren_superior')
  assert.equal(request.tiredFocus, 'tren_inferior')
  // Solo la cansada: evitarla.
  const tiredOnly = parseChangeRequest('Estoy cansado de piernas')
  assert.equal(tiredOnly.kind, 'avoid_focus')
  assert.equal(tiredOnly.focus, 'tren_inferior')
})

test('D-118: el viernes tras el baloncesto del miércoles (fuerte) y el jueves (medio) no es día de piernas si queda el sábado limpio', () => {
  const { context } = friday()
  assert.equal(deriveFacts(context).legDayDue, false)
})

test('D-118: el deporte de los últimos días cuenta como zona cargada', () => {
  const facts = deriveFacts(friday().context)
  assert.deepEqual(facts.recentSportNames, ['Basquet'])
  assert.ok(facts.recentSportMuscleGroups?.includes('piernas'))
})

test('D-118: el caso real se entiende y se acepta sin pegas, también fuera del modo cambio', () => {
  const { briefing } = friday()
  assert.notEqual(briefing.proposal?.session?.focus, 'tren_superior', 'el caso necesita una sesión prevista que cargue piernas')
  const answer = answerFromBriefing(
    'Estoy más fatigado de tren inferior que de tren superior, ¿se podría cambiar a tren superior o todo el cuerpo?',
    briefing,
  )
  assert.equal(answer.proposedTarget?.focus, 'tren_superior', answer.text)
  assert.doesNotMatch(answer.text, /no es lo que te propondr/)
  assert.match(answer.text, /^Tiene sentido/)
})

test('D-118: pedir piernas tras el baloncesto avisa, nombrando el baloncesto', () => {
  const { briefing } = friday()
  const answer = answerFromBriefing('Quiero hacer piernas', briefing, { lastIntent: 'change', changeMode: true })
  assert.match(answer.text, /Ya has cargado piernas y glúteos estos días, también con basquet/)
  assert.equal(answer.proposedTarget?.focus, 'tren_inferior')
})

test('D-118: quitar una zona con otra cansada no acaba en la cansada', () => {
  const { briefing } = friday()
  const answer = answerFromBriefing('No quiero hacer tren superior, tengo las piernas cansadas', briefing, { lastIntent: 'change', changeMode: true })
  const focus = answer.proposedTarget?.focus ?? null
  assert.ok(focus !== 'tren_inferior' && focus !== 'acondicionamiento', `${focus}: ${answer.text}`)
})

test('D-118: una zona a secas sigue siendo una pregunta fuera del modo cambio', () => {
  const { briefing } = friday()
  assert.equal(answerFromBriefing('¿Puedo hacer piernas?', briefing).proposedTarget ?? null, null)
})
