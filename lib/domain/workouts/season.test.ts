/** El plan por meses (D-151): fases sin quitar a nadie su sesión, y aflojar antes de lo importante. */

import assert from 'node:assert/strict'
import test from 'node:test'

import { PEOPLE } from '../axis/exam/people'
import { examine, faultsOf } from '../axis/exam/run'
import { isScheduledActivity, type ScheduledActivity, type UserProfile } from '../profile/types'
import { addDays, startOfWeek, type DayKey } from '../shared/dates'
import { currentBlock } from './blocks'
import { describeSeason, phasedQuota, seasonPhase, seasonQuota, taperFor, type SeasonPhase } from './season'
import { isMainExercise, type WorkoutSession } from './types'

const MONDAY = '2027-03-08' as DayKey
const adult = PEOPLE.find((person) => person.name.startsWith('27, intermedio'))!
const teen = PEOPLE.find((person) => person.name.startsWith('15, baloncesto y partido'))!

/** Dos entrenos por semana en las `weeks` semanas anteriores; una de cada cinco, de descarga. */
function weeksOf(weeks: number, before: DayKey = MONDAY): WorkoutSession[] {
  return Array.from({ length: weeks }, (_, index) => index).flatMap((index) =>
    [0, 3].map((offset) => {
      const dayKey = addDays(before, -7 * (index + 1) + offset)
      return { id: dayKey, dayKey, startedAt: `${dayKey}T17:00:00.000Z`, status: 'completed', focus: 'tren_superior', intensity: 'moderada', exercises: [], modifications: [], proposal: index % 5 === 0 ? { deload: true } : null } as unknown as WorkoutSession
    }),
  )
}
const phaseOf = (profile: UserProfile, sessions: WorkoutSession[], jumpSport = false, today = MONDAY) => seasonPhase({ profile, sessions, today, jumpSport })?.phase ?? null

test('primero, dos meses de base; después, fases', () => {
  assert.equal(phaseOf(adult.profile, weeksOf(7)), null)
  assert.notEqual(phaseOf(adult.profile, weeksOf(9)), null)
  assert.equal(phaseOf({ ...adult.profile, goals: ['salud_general'] }, weeksOf(20)), null)
  assert.equal(phaseOf({ ...adult.profile, goals: ['resistencia', 'movilidad'] }, weeksOf(20)), null)
})

test('la fase no cambia dentro del bloque, y las tres se van turnando', () => {
  const sessions = weeksOf(20)
  const inWeek = [0, 2, 4, 6].map((offset) => phaseOf(adult.profile, sessions, true, addDays(MONDAY, offset)))
  assert.equal(new Set(inWeek).size, 1)
  const seen = [0, 5, 10].map((weeks) => {
    const before = addDays(MONDAY, weeks * 7)
    return phaseOf(adult.profile, weeksOf(20, before), true, before)
  })
  assert.deepEqual([...seen].sort(), ['fuerza', 'musculo', 'potencia'])
})

test('salto y potencia, solo con deporte o rendimiento, sin rodilla ni tobillo que cuidar y antes de los 65', () => {
  const ever = (profile: UserProfile, jumpSport: boolean) =>
    [0, 5, 10, 15, 20, 25].some((weeks) => phaseOf(profile, weeksOf(20, addDays(MONDAY, weeks * 7)), jumpSport, addDays(MONDAY, weeks * 7)) === 'potencia')
  assert.ok(ever(adult.profile, true))
  assert.ok(!ever(adult.profile, false))
  assert.ok(!ever({ ...adult.profile, careZones: ['rodilla'] }, true))
  assert.ok(!ever({ ...adult.profile, age: 70 }, true))
})

test('el acento es una sesión: mismo total, y nadie se queda sin la suya', () => {
  const quota = [{ goal: 'fuerza' as const, sessions: 1 }, { goal: 'hipertrofia' as const, sessions: 3 }, { goal: 'movilidad' as const, sessions: 1 }]
  for (const phase of ['musculo', 'fuerza', 'potencia'] as SeasonPhase[]) {
    const next = phasedQuota(quota, phase)
    assert.equal(next.reduce((total, item) => total + item.sessions, 0), 5)
    for (const { goal } of quota) assert.ok(next.some((item) => item.goal === goal && item.sessions >= 1), `${phase}: ${goal}`)
  }
  assert.deepEqual(phasedQuota(quota, 'fuerza').find((item) => item.goal === 'fuerza'), { goal: 'fuerza', sessions: 2 })
  const single = [{ goal: 'hipertrofia' as const, sessions: 1 }]
  assert.deepEqual(phasedQuota(single, 'fuerza'), single)
  assert.deepEqual(seasonQuota({ profile: adult.profile, sessions: [], today: MONDAY, jumpSport: false, goals: ['hipertrofia'], trainingDays: 3 }), [{ goal: 'hipertrofia', sessions: 3 }])
  assert.equal(describeSeason({ phase: 'fuerza', next: 'potencia' }), 'Fase de fuerza: es el acento de este bloque. El siguiente, salto y potencia.')
  assert.equal(describeSeason(null), null)
})

const match = (date: DayKey, important = true): ScheduledActivity => ({
  id: date, name: 'Final', weekday: 5, date, startMinute: null, endMinute: null, intensity: 'alta', loadsMuscleGroups: ['piernas'], createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', ...(important ? { important } : {}),
})

test('se afloja los seis días antes de lo importante, no el mismo día ni sin marcarlo', () => {
  const day = '2027-03-20' as DayKey
  const on = (today: DayKey, activities = [match(day)]) => taperFor(activities, today)?.name ?? null
  assert.equal(on('2027-03-13'), null)
  assert.equal(on('2027-03-14'), 'Final')
  assert.equal(on('2027-03-19'), 'Final')
  assert.equal(on(day), null)
  assert.equal(on('2027-03-19', [match(day, false)]), null)
  // Marcarlos todos no es entrenar menos siempre.
  assert.equal(on('2027-03-26', [match(day), match('2027-03-27')]), null)
  assert.ok(isScheduledActivity(match(day)))
  assert.ok(!isScheduledActivity({ ...match(day), important: 'sí' }))
})

test('veinte semanas con fases y una final: sigue pasando el examen, cambia de fase y llega fresco', () => {
  const final = '2027-04-17' as DayKey
  const long = { ...teen, activities: [...teen.activities.filter((activity) => activity.name !== 'Partido'), match(final)] }
  const plain = { ...long, activities: [...teen.activities.filter((activity) => activity.name !== 'Partido'), match(final, false)] }
  const result = examine(long, 20)
  assert.deepEqual(faultsOf(result), [])
  const phases = new Set(result.days.filter((day) => day.dayKey === startOfWeek(day.dayKey)).map((day) => phaseOf(long.profile, result.history.filter((session) => session.dayKey < day.dayKey), true, day.dayKey)))
  assert.ok(phases.size >= 3, [...phases].join())
  const sets = (person: typeof long) =>
    examine(person, 15).days.filter((day) => day.dayKey >= addDays(final, -6) && day.dayKey < final).flatMap((day) => day.session?.exercises.filter(isMainExercise) ?? []).reduce((total, item) => total + item.sets, 0)
  const [fresh, normal] = [sets(long), sets(plain)]
  assert.ok(fresh > 0 && fresh <= normal, `${fresh} frente a ${normal}`)
  assert.ok(currentBlock(result.history, final).deload || fresh < normal, `${fresh} frente a ${normal}`)
})
