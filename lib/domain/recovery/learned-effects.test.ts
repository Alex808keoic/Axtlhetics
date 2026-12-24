/** Qué te afecta (D-149): solo con datos, solo si no es casualidad, y con un ajuste pequeño. */

import assert from 'node:assert/strict'
import test from 'node:test'

import { buildAxisContext } from '../axis/context'
import { decide } from '../axis/engine'
import { PEOPLE } from '../axis/exam/people'
import type { ScheduledActivity } from '../profile/types'
import { addDays, fromDayKey, startOfWeek, type DayKey } from '../shared/dates'
import type { WorkoutSession } from '../workouts/types'
import { describeEffect, effectToday, learnedEffects, type EffectInput } from './learned-effects'
import type { RecoveryInputs, Scale5 } from './types'

const TODAY = '2027-06-09' as DayKey
type Day = { sleep?: number; energy?: Scale5; stress?: Scale5; reps: number; effort?: number }

/** Un entreno cada dos días hacia atrás desde el domingo pasado: 12 repeticiones previstas. */
function months(days: readonly Day[]): Pick<EffectInput, 'sessions' | 'recovery'> {
  const last = addDays(startOfWeek(TODAY), -1)
  const all = days.map((day, index) => ({ ...day, dayKey: addDays(last, -index * 2) }))
  return {
    sessions: all.map(({ dayKey, reps, effort }) => ({
      id: dayKey, dayKey, startedAt: `${dayKey}T17:00:00.000Z`, completedAt: `${dayKey}T18:00:00.000Z`, durationSeconds: 2400, focus: 'tren_superior', title: 'x', intensity: 'moderada',
      muscleGroups: ['pecho'], totalVolumeKg: 0, status: 'completed', perceivedEffort: null, effort: effort ?? 3, proposal: null, modifications: [], notes: null,
      exercises: [{ exerciseId: 'flexiones', name: 'Flexiones', targetSets: 3, targetReps: 12, sets: Array.from({ length: 3 }, () => ({ reps, weightKg: null, completed: true })) }],
    }) as WorkoutSession),
    recovery: all.map(({ dayKey, sleep, energy, stress }) => ({ dayKey, sleepHours: sleep ?? null, energy: energy ?? null, muscleFatigue: 2, stress: stress ?? null, hydrationGlasses: 6, updatedAt: `${dayKey}T09:00:00.000Z` })),
  }
}
const repeat = (count: number, make: (index: number) => Day) => Array.from({ length: count }, (_, index) => make(index))
const learn = (days: readonly Day[], over: Partial<EffectInput> = {}) => learnedEffects({ ...months(days), activities: [], age: 30, today: TODAY, ...over })

test('dormir poco le quita dos repeticiones: lo aprende y lo dice', () => {
  const effects = learn(repeat(24, (i) => (i % 2 ? { sleep: 6, reps: 10 - (i % 3 === 0 ? 1 : 0) } : { sleep: 8, reps: 12 })))
  assert.deepEqual(effects.map(({ key, sleepBelow, repsLost }) => ({ key, sleepBelow, repsLost })), [{ key: 'sleep', sleepBelow: 7, repsLost: 2 }])
  assert.equal(describeEffect(effects[0]), 'Cuando duermes menos de 7h te salen unas 2 repeticiones menos por serie.')
})

test('sin bastantes sesiones de cada tipo, o si rinde igual, no dice nada', () => {
  assert.deepEqual(learn(repeat(24, (i) => (i < 5 ? { sleep: 5, reps: 8 } : { sleep: 8, reps: 12 }))), [])
  assert.deepEqual(learn(repeat(24, (i) => ({ sleep: i % 2 ? 6 : 8, reps: 12 }))), [])
  assert.deepEqual(learn([]), [])
})

test('lo que parece casualidad no cuenta: con datos al azar casi nunca encuentra nada', () => {
  // Un generador fijo: el test da siempre lo mismo.
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let found = 0
  const people = 300
  for (let person = 0; person < people; person++) {
    const days = repeat(40, () => ({ sleep: 5 + Math.round(random() * 8) / 2, energy: (1 + Math.floor(random() * 5)) as Scale5, stress: (1 + Math.floor(random() * 5)) as Scale5, reps: 8 + Math.floor(random() * 6), effort: 2 + Math.floor(random() * 4) }))
    if (learn(days).length > 0) found++
  }
  assert.ok(found / people <= 0.05, `${found} de ${people}`)
})

test('si salen las mismas repeticiones pero le cuesta más, también lo ve', () => {
  const [effect] = learn(repeat(24, (i) => ({ energy: i % 2 ? 2 : 4, reps: 12, effort: i % 2 ? 4 : 3 })))
  assert.deepEqual(effect, { key: 'energy', repsLost: 0 })
  assert.equal(describeEffect(effect), 'Cuando llegas con poca energía el mismo entreno te cuesta más.')
})

test('quien casi nunca llega a las horas de su edad se compara con su noche normal', () => {
  const effects = learn(repeat(24, (i) => (i % 3 === 0 ? { sleep: 5.5, reps: 9 } : { sleep: 7, reps: 12 })), { age: 15 })
  assert.equal(effects[0]?.sleepBelow, 7)
})

test('el deporte de ayer cuenta solo con lo que el usuario contó', () => {
  const days = repeat(24, (i) => ({ reps: i % 2 ? 9 : 12 }))
  const played = months(days).sessions.filter((_, i) => i % 2 === 1).map((session) => addDays(session.dayKey, -1))
  const activity = { id: 'b', name: 'Baloncesto', weekday: null, date: '2020-01-01', startMinute: null, endMinute: null, intensity: 'alta', loadsMuscleGroups: ['piernas'], createdAt: '', updatedAt: '' } as unknown as ScheduledActivity
  const logged = { ...activity, logs: played.map((dayKey) => ({ dayKey, amount: 'entero' as const, effort: 'duro' as const })) }
  assert.deepEqual(learn(days, { activities: [logged] }).map((effect) => effect.key), ['sport'])
  assert.deepEqual(learn(days, { activities: [activity] }), [])
})

test('hoy solo cuenta si hoy pasa', () => {
  const effect = { key: 'sleep' as const, sleepBelow: 7, repsLost: 2 }
  const inputs = (sleepHours: number | null) => ({ sleepHours }) as RecoveryInputs
  assert.equal(effectToday([effect], { inputs: inputs(6), sportYesterday: false }), effect)
  assert.equal(effectToday([effect], { inputs: inputs(7), sportYesterday: false }), null)
  assert.equal(effectToday([effect], { inputs: null, sportYesterday: true }), null)
})

test('un día así: alguna serie menos, nunca más, y lo explica', () => {
  const { sessions: all, recovery } = months(repeat(30, (i) => (i % 2 ? { sleep: 6.5, reps: 9 } : { sleep: 8, reps: 12 })))
  // Una semana sin entrenar hace poco: si no, hoy tocaría descarga (D-031), que ya hace menos.
  const free = addDays(startOfWeek(TODAY), -14)
  const sessions = all.filter((session) => startOfWeek(session.dayKey) !== free)
  const profile = { ...PEOPLE.find((person) => person.name.startsWith('27, intermedio'))!.profile, availableWeekdays: [0, 1, 2, 3, 4, 5, 6] as never }
  const now = fromDayKey(TODAY)
  now.setHours(10)
  const today = (recentRecovery: readonly RecoveryInputs[]) =>
    decide(buildAxisContext({ profile, activities: [], recentSessions: sessions, recentRecovery, now, recoveryInputs: { dayKey: TODAY, sleepHours: 6.5, energy: 5, muscleFatigue: 1, stress: 1, hydrationGlasses: 8, updatedAt: `${TODAY}T09:00:00.000Z` } })).primary
  const known = today(recovery)
  const unknown = today([])
  assert.equal(known.type, 'TRAINING')
  const sets = (proposal: typeof known) => proposal.session!.exercises.filter((item) => !item.phase).reduce((total, item) => total + item.sets, 0)
  const less = sets(unknown) - sets(known)
  assert.ok(less >= 1 && less <= 2 + (unknown.session!.intensity === 'alta' ? 6 : 0), `${less} series menos`)
  assert.ok(known.factors.some((factor) => factor.key === 'learned_effect'))
  assert.ok(!unknown.factors.some((factor) => factor.key === 'learned_effect'))
})
