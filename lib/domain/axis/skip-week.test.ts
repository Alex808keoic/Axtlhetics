/**
 * «Esta semana no hay baloncesto» (D-112): del día marcado en la actividad
 * al motor, a la semana prevista y al chat, con su botón y su vuelta atrás.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { isSkippedOn, skippableDays, withSkippedDay } from '../profile/skips'
import { activityOccursOn, isScheduledActivity, type ScheduledActivity, type UserProfile } from '../profile/types'
import type { RecoveryInputs } from '../recovery/types'
import { executeAction, proposeAction, undoAction, type AxisDay, type AxisMemoryPort } from './action-engine'
import { buildBriefing } from './briefing'
import { buildAxisContext } from './context'
import { answerFromBriefing } from './conversation/deterministic'
import { decide } from './engine'
import { emptyDayMemory, type AxisDayMemory } from './memory'
import { projectWeek } from './week-view'

// Miércoles 6 de enero de 2027, 10:00. El baloncesto es los miércoles (weekday 2).
const NOW_DATE = new Date(2027, 0, 6, 10, 0)
const TODAY = '2027-01-06'
const NEXT_WEDNESDAY = '2027-01-13'
const NOW = '2027-01-06T10:00:00.000Z'

const PROFILE: UserProfile = {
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
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
}

const GOOD: RecoveryInputs = { dayKey: TODAY, sleepHours: 8, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 8, updatedAt: '2027-01-06T09:00:00.000Z' }

function basketball(patch: Partial<ScheduledActivity> = {}): ScheduledActivity {
  return {
    id: 'basket',
    name: 'Baloncesto',
    weekday: 2,
    date: null,
    startMinute: 19 * 60,
    endMinute: 20 * 60 + 30,
    intensity: 'alta',
    loadsMuscleGroups: ['piernas', 'gluteos'],
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...patch,
  }
}

function setup(activities: ScheduledActivity[]) {
  const context = buildAxisContext({ profile: PROFILE, recoveryInputs: GOOD, recentSessions: [], activities, now: NOW_DATE })
  const decision = decide(context)
  const briefing = buildBriefing(context, decision, [], decision.primary, null, [])
  const day: AxisDay = { context, decision, selected: decision.primary }
  return { context, decision, briefing, day }
}

test('D-112: un día marcado deja de contar; los demás miércoles siguen', () => {
  const skipped = withSkippedDay(basketball(), TODAY, true, TODAY, NOW)
  assert.ok(skipped)
  assert.deepEqual(skipped!.skippedDates, [TODAY])
  assert.equal(activityOccursOn(skipped!, TODAY), false)
  assert.equal(activityOccursOn(skipped!, NEXT_WEDNESDAY), true)
  // Desmarcar lo devuelve y no deja la lista vacía guardada.
  const back = withSkippedDay(skipped!, TODAY, false, TODAY, NOW)
  assert.equal(back!.skippedDates, undefined)
  assert.equal(activityOccursOn(back!, TODAY), true)
})

test('D-112: solo esta semana y la siguiente, de hoy en adelante, y solo las semanales', () => {
  assert.deepEqual(skippableDays(basketball(), TODAY), [TODAY, NEXT_WEDNESDAY])
  // El martes de esta semana ya pasó.
  assert.deepEqual(skippableDays(basketball({ weekday: 1 }), TODAY), ['2027-01-12'])
  assert.equal(withSkippedDay(basketball(), '2027-01-20', true, TODAY, NOW), null, 'dentro de dos semanas, no')
  assert.equal(withSkippedDay(basketball(), '2027-01-07', true, TODAY, NOW), null, 'otro día de la semana, no')
  assert.equal(withSkippedDay(basketball({ date: '2027-01-09', weekday: 5 }), '2027-01-09', true, TODAY, NOW), null, 'un partido de un día, no')
  // Lo de semanas anteriores se olvida al guardar.
  const old = withSkippedDay(basketball({ skippedDates: ['2026-12-30'] }), NEXT_WEDNESDAY, true, TODAY, NOW)
  assert.deepEqual(old!.skippedDates, [NEXT_WEDNESDAY])
})

test('D-112: una copia con días marcados se valida; con basura, no', () => {
  assert.ok(isScheduledActivity(basketball({ skippedDates: [TODAY] })))
  assert.equal(isScheduledActivity({ ...basketball(), skippedDates: ['ayer'] }), false)
  assert.equal(isScheduledActivity({ ...basketball(), skippedDates: 'hoy' }), false)
})

test('D-112: el motor y la semana prevista lo saben', () => {
  const normal = setup([basketball()])
  assert.ok(normal.context.activities.length === 1)
  assert.ok(projectWeek(normal.context, normal.decision.primary).find((day) => day.dayKey === TODAY)!.activities.includes('Baloncesto'))

  const free = setup([withSkippedDay(basketball(), TODAY, true, TODAY, NOW)!])
  assert.equal(projectWeek(free.context, free.decision.primary).find((day) => day.dayKey === TODAY)!.activities.length, 0)
  // Sin baloncesto hoy, ninguna regla del día habla de él.
  assert.doesNotMatch(free.decision.primary.reason, /baloncesto/i)
})

/** Un puerto que guarda en memoria las actividades y la memoria del día. */
function port(activities: ScheduledActivity[]) {
  const store = new Map(activities.map((item) => [item.id, item]))
  const saved: AxisDayMemory[] = []
  const disk: AxisMemoryPort & { store: Map<string, ScheduledActivity>; saved: AxisDayMemory[] } = {
    store,
    saved,
    async save(memory) {
      saved.push(memory)
    },
    async saveActivity(item) {
      store.set(item.id, item)
    },
  }
  return disk
}

test('D-112: «esta semana no tengo baloncesto» se propone, se confirma y se deshace', async () => {
  const { briefing, day } = setup([basketball()])
  const reply = answerFromBriefing('esta semana no tengo baloncesto', briefing)
  assert.deepEqual(reply.proposedEffect, { kind: 'skip_activity', activityName: 'Baloncesto', week: 'this' })
  assert.equal(reply.proposedTarget, null)

  const action = proposeAction(day, reply)
  assert.ok(action && action.type === 'skip_activity')
  if (!action || action.type !== 'skip_activity') return
  assert.deepEqual(action.days, [{ activityId: 'basket', day: TODAY }])

  const disk = port([basketball()])
  const result = await executeAction(action, day, emptyDayMemory(TODAY, NOW), disk, NOW)
  assert.ok(result.ok)
  assert.ok(isSkippedOn(disk.store.get('basket')!, TODAY))
  assert.equal(disk.saved.length, 1)

  const undone = await undoAction(action.id, result.memory, disk, { workoutStarted: false }, NOW)
  assert.ok(undone.ok)
  assert.equal(isSkippedOn(disk.store.get('basket')!, TODAY), false)
})

test('D-112: la semana que viene, y lo que ya está quitado o no queda', () => {
  const { briefing } = setup([basketball()])
  const next = answerFromBriefing('la semana que viene no hay baloncesto', briefing)
  assert.deepEqual(next.proposedEffect, { kind: 'skip_activity', activityName: 'Baloncesto', week: 'next' })

  const done = setup([basketball({ skippedDates: [TODAY] })])
  const already = answerFromBriefing('esta semana no tengo baloncesto', done.briefing)
  assert.equal(already.proposedEffect ?? null, null)
  assert.match(already.text, /Ya lo tengo: esta semana no hay baloncesto/)

  // Con un solo deporte, «el partido» basta.
  assert.equal(answerFromBriefing('esta semana se cancela el partido', briefing).proposedEffect?.kind, 'skip_activity')
  // El lunes ya pasó: esta semana no queda nada que quitar.
  const monday = setup([basketball({ id: 'lunes', weekday: 0 })])
  assert.match(answerFromBriefing('esta semana no hay baloncesto', monday.briefing).text, /ya no te queda baloncesto/)
})

test('D-112: «hoy no hay baloncesto» y las preguntas por la semana siguen igual', () => {
  const { briefing } = setup([basketball()])
  assert.notEqual(answerFromBriefing('¿qué me queda esta semana?', briefing).proposedEffect?.kind, 'skip_activity')
  assert.notEqual(answerFromBriefing('hoy no hay baloncesto', briefing).proposedEffect?.kind, 'skip_activity')
})
