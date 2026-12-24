/** Cómo fue el deporte de verdad (D-147): manda sobre la intensidad del calendario, solo ese día. */

import assert from 'node:assert/strict'
import test from 'node:test'

import { buildAxisContext } from '../axis/context'
import { decide } from '../axis/engine'
import { deriveFacts, sportSetsThisWeek } from '../axis/facts'
import { weekActiveMinutes } from '../workouts/active-minutes'
import { asPlayed, loggableSports, withSportLog } from './sport-log'
import { activityOccursOn, isScheduledActivity, type ScheduledActivity, type SportLog, type UserProfile } from './types'

const NOW = '2026-09-10T08:00:00.000Z'
// Jueves; el baloncesto fue el miércoles.
const TODAY = '2026-09-10'
const WED = '2026-09-09'
const basket: ScheduledActivity = {
  id: 'b', name: 'Baloncesto', weekday: 2, date: null, startMinute: 1140, endMinute: 1260, intensity: 'alta',
  loadsMuscleGroups: ['piernas', 'gluteos'], createdAt: NOW, updatedAt: NOW,
}
const logged = (log: Omit<SportLog, 'dayKey'>, day = WED) => withSportLog(basket, { dayKey: day, ...log }, TODAY, NOW)!
const factsWith = (activity: ScheduledActivity) => {
  const context = buildAxisContext({
    profile: {
      id: 'primary', name: 'Pepe', age: 15, heightCm: 170, weightKg: 60, goals: ['hipertrofia'], experience: 'intermedio',
      availableWeekdays: [0, 1, 2, 3, 4, 5, 6], typicalSessionMinutes: 60, createdAt: NOW, updatedAt: NOW,
    } as UserProfile,
    recoveryInputs: null, recentSessions: [], activities: [activity], now: new Date(2026, 8, 10, 10, 0),
  })
  return { facts: deriveFacts(context), decision: decide(context) }
}

test('sin contar nada, manda el calendario', () => {
  assert.equal(asPlayed(basket, WED), basket)
  assert.equal(factsWith(basket).facts.yesterdayActivity?.intensity, 'alta')
})

test('un rato suave no cansa las piernas; entero y muy duro, sí', () => {
  const soft = factsWith(logged({ amount: 'rato', effort: 'suave' }))
  assert.equal(soft.facts.yesterdayActivity, null)
  assert.ok(!soft.facts.yesterdayMuscleGroups.includes('piernas'))
  const mild = factsWith({ ...basket, intensity: 'baja', logs: [{ dayKey: WED, amount: 'entero', effort: 'duro' }] })
  assert.equal(mild.facts.yesterdayActivity?.intensity, 'alta')
  assert.ok(mild.facts.yesterdayMuscleGroups.includes('piernas'))
  assert.ok(soft.decision.primary && mild.decision.primary)
  assert.equal(sportSetsThisWeek([logged({ amount: 'rato', effort: 'suave' })], TODAY).piernas, 1)
  assert.equal(sportSetsThisWeek([basket], TODAY).piernas, 3)
})

test('no fui: ese día no hubo deporte, y la semana que viene sigue igual', () => {
  const none = logged({ amount: 'nada', effort: null })
  assert.equal(activityOccursOn(none, WED), false)
  assert.equal(activityOccursOn(none, '2026-09-16'), true)
  assert.equal(asPlayed(none, '2026-09-16').intensity, 'alta')
  assert.equal(factsWith(none).facts.yesterdayActivity, null)
  // Y se puede corregir: sigue saliendo para contarlo.
  assert.equal(loggableSports({ activities: [none], today: TODAY, nowMinute: 600 }).length, 1)
  assert.equal(activityOccursOn(withSportLog(none, { dayKey: WED, amount: 'entero', effort: 'normal' }, TODAY, NOW)!, WED), true)
})

test('se pregunta lo de ayer y lo de hoy ya terminado; no lo que no ocurría ni lo que aún no ha pasado', () => {
  const at = (today: string, nowMinute: number, extra = {}) => loggableSports({ activities: [basket], today, nowMinute, ...extra }).map((item) => item.day)
  assert.deepEqual(at(TODAY, 600), [WED])
  assert.deepEqual(at(WED, 1200), [])
  assert.deepEqual(at(WED, 1260), [WED])
  assert.deepEqual(at('2026-09-11', 600), [])
  assert.deepEqual(at(TODAY, 600, { cancelledYesterday: ['baloncesto'] }), [])
  assert.deepEqual(loggableSports({ activities: [{ ...basket, startMinute: null, endMinute: null }], today: WED, nowMinute: 1439 }), [])
})

test('solo hoy o ayer, solo lo que estaba, y no guarda más de 180 días', () => {
  assert.equal(withSportLog(basket, { dayKey: '2026-09-02', amount: 'entero', effort: 'duro' }, TODAY, NOW), null)
  assert.equal(withSportLog(basket, { dayKey: TODAY, amount: 'entero', effort: 'duro' }, TODAY, NOW), null)
  assert.equal(withSportLog(basket, { dayKey: WED, amount: 'entero', effort: null }, TODAY, NOW), null)
  const old = { ...basket, logs: [{ dayKey: '2026-02-05', amount: 'entero', effort: 'duro' }] as SportLog[] }
  assert.deepEqual(withSportLog(old, { dayKey: WED, amount: 'rato', effort: 'duro' }, TODAY, NOW)!.logs, [{ dayKey: WED, amount: 'rato', effort: 'duro' }])
})

test('la copia de seguridad lo valida y los minutos activos cuentan la mitad de un rato', () => {
  assert.ok(isScheduledActivity(logged({ amount: 'rato', effort: 'suave' })))
  assert.ok(isScheduledActivity(basket))
  assert.ok(!isScheduledActivity({ ...basket, logs: [{ dayKey: WED, amount: 'mucho', effort: 'duro' }] }))
  assert.ok(!isScheduledActivity({ ...basket, logs: [{ dayKey: WED, amount: 'entero', effort: null }] }))
  const minutes = (activity: ScheduledActivity) => weekActiveMinutes({ sessions: [], activities: [activity], today: TODAY, nowMinute: 600 }).sportMinutes
  assert.equal(minutes(basket), 120)
  assert.equal(minutes(logged({ amount: 'rato', effort: 'suave' })), 60)
  assert.equal(minutes(logged({ amount: 'nada', effort: null })), 0)
})
