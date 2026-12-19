import assert from 'node:assert/strict'
import test from 'node:test'

import type { ScheduledActivity } from '../profile/types'
import { activityReferenceFor, describeActiveMinutes, weekActiveMinutes } from './active-minutes'
import type { WorkoutSession } from './types'

// 2026-12-16 es miércoles: la semana empieza el lunes 14.
const WEDNESDAY = '2026-12-16'

function session(dayKey: string, minutes: number, partial: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id: `s-${dayKey}-${minutes}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T19:00:00.000Z`,
    durationSeconds: minutes * 60,
    focus: 'cuerpo_completo',
    title: 'Fuerza · Cuerpo completo',
    intensity: 'moderada',
    muscleGroups: [],
    exercises: [],
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: null,
    proposal: null,
    modifications: [],
    notes: null,
    ...partial,
  }
}

function activity(partial: Partial<ScheduledActivity>): ScheduledActivity {
  return {
    id: 'a',
    name: 'Baloncesto',
    weekday: 0,
    startMinute: 1080,
    endMinute: 1200,
    intensity: 'alta',
    loadsMuscleGroups: ['piernas'],
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
    ...partial,
  }
}

test('la referencia de la OMS depende de la edad: 60 min al día de media hasta los 17, 150–300 a la semana después', () => {
  assert.deepEqual(activityReferenceFor(15), { kind: 'joven', dailyMinutes: 60, weeklyMinutes: 420 })
  assert.deepEqual(activityReferenceFor(17), { kind: 'joven', dailyMinutes: 60, weeklyMinutes: 420 })
  assert.deepEqual(activityReferenceFor(18), { kind: 'adulto', weeklyMin: 150, weeklyMax: 300 })
  assert.deepEqual(activityReferenceFor(null), { kind: 'adulto', weeklyMin: 150, weeklyMax: 300 })
})

test('cuentan las sesiones completadas de la semana, menos la movilidad, y el deporte ya jugado', () => {
  const sessions = [
    session('2026-12-14', 40),
    session('2026-12-15', 30, { focus: 'cardio_suave' }),
    session('2026-12-15', 20, { focus: 'core_movilidad' }),
    session('2026-12-13', 60), // domingo de la semana pasada
    session('2026-12-16', 45, { status: 'abandoned' }),
  ]
  // Lunes 18:00–20:00 (120 min) y miércoles de 18:00 a 20:00, que a las 19:00 aún no ha acabado.
  const activities = [activity({ id: 'lun', weekday: 0 }), activity({ id: 'mie', weekday: 2 })]
  const week = weekActiveMinutes({ sessions, activities, today: WEDNESDAY, nowMinute: 19 * 60 })
  assert.equal(week.sessionMinutes, 70)
  assert.equal(week.sportMinutes, 120)
  assert.equal(week.minutes, 190)
  const later = weekActiveMinutes({ sessions, activities, today: WEDNESDAY, nowMinute: 21 * 60 })
  assert.equal(later.sportMinutes, 240)
})

test('una semana saltada no cuenta, y una actividad sin horario no se inventa: se dice', () => {
  const activities = [
    activity({ id: 'saltada', weekday: 0, skippedDates: ['2026-12-14'] }),
    activity({ id: 'sin-hora', weekday: 1, startMinute: null, endMinute: null }),
  ]
  const week = weekActiveMinutes({ sessions: [], activities, today: WEDNESDAY, nowMinute: 12 * 60 })
  assert.equal(week.minutes, 0)
  assert.equal(week.untimedActivities, 1)
  assert.match(describeActiveMinutes(week, activityReferenceFor(15)), /Sin contar una actividad sin horario/)
})

test('la línea dice el total y la referencia de su edad', () => {
  const week = { minutes: 190, sessionMinutes: 70, sportMinutes: 120, untimedActivities: 0 }
  assert.equal(
    describeActiveMinutes(week, activityReferenceFor(15)),
    '190 min activos de 420: la OMS recomienda una media de 60 al día a tu edad.',
  )
  assert.equal(describeActiveMinutes(week, activityReferenceFor(40)), '190 min activos: la OMS recomienda de 150 a 300 a la semana.')
})
