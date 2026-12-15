/**
 * Agujetas por músculo (D-117): se marcan en Recuperación y AXIS las deja
 * descansar en la sesión de hoy.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { BODY_VIEWS } from '../../body-map/paths'
import type { ScheduledActivity, UserProfile } from '../profile/types'
import { computeRecoveryScore } from '../recovery/score'
import { isRecoveryInputs, type RecoveryInputs } from '../recovery/types'
import { EXERCISE_CATALOG, findExercise } from '../workouts/catalog'
import {
  EXTRA_MUSCLES,
  musclesWorkedBy,
  SORE_MUSCLES,
  soreMuscleNames,
  soreMusclesIn,
  toggleSoreMuscle,
  type SoreMuscle,
} from '../workouts/soreness'
import { swapOptions } from '../workouts/swap'
import { availableEquipment, LEGACY_EQUIPMENT } from '../workouts/equipment'
import { isMainExercise } from '../workouts/types'
import { buildAxisContext } from './context'
import { decide } from './engine'
import { projectWeek } from './week-view'

const MONDAY = new Date(2026, 8, 7, 10, 0)
const GOOD: RecoveryInputs = {
  dayKey: '2026-09-07',
  sleepHours: 9,
  energy: 5,
  muscleFatigue: 1,
  stress: 1,
  hydrationGlasses: 6,
  updatedAt: '2026-09-07T08:00:00.000Z',
}

function profile(partial: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'primary',
    name: 'Alex',
    age: 20,
    heightCm: 175,
    weightKg: 68,
    goals: ['hipertrofia'],
    experience: 'intermedio',
    availableWeekdays: [0, 1, 2, 3, 4],
    typicalSessionMinutes: 45,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
    ...partial,
  }
}

function contextWith(sore: SoreMuscle[] | undefined, partial: Partial<UserProfile> = {}, activities: ScheduledActivity[] = []) {
  return buildAxisContext({
    profile: profile(partial),
    recoveryInputs: { ...GOOD, ...(sore ? { soreMuscles: sore } : {}) },
    recentSessions: [],
    activities,
    now: MONDAY,
  })
}

const LEGS: SoreMuscle[] = ['gluteos', 'aductores', 'cuadriceps', 'isquios', 'gemelos']
const UPPER: SoreMuscle[] = ['trapecio', 'hombros', 'pecho', 'espalda', 'biceps', 'triceps', 'antebrazos']

test('cada ejercicio de entrenamiento trabaja algún músculo del mapa, y cada músculo tiene ejercicios', () => {
  const training = EXERCISE_CATALOG.filter((exercise) => exercise.category !== 'movilidad')
  for (const exercise of training) assert.ok(musclesWorkedBy(exercise).length > 0, `${exercise.id} no trabaja ninguno`)
  for (const muscle of SORE_MUSCLES) {
    assert.ok(training.some((exercise) => musclesWorkedBy(exercise).includes(muscle)), `${muscle} no cambia nada`)
  }
  for (const id of Object.keys(EXTRA_MUSCLES)) assert.ok(findExercise(id), `sobra ${id}`)
})

test('los catorce músculos se pueden tocar en el dibujo, y no hay ninguno repetido en un lado', () => {
  const drawn = [...BODY_VIEWS.front.muscles, ...BODY_VIEWS.back.muscles].map((item) => item.muscle)
  for (const muscle of SORE_MUSCLES) assert.ok(drawn.includes(muscle), `falta ${muscle}`)
  for (const view of Object.values(BODY_VIEWS)) {
    assert.equal(new Set(view.muscles.map((item) => item.muscle)).size, view.muscles.length)
  }
})

test('solo cuenta lo principal: el tríceps descansa en fondos y extensiones, no en flexiones', () => {
  const worked = (id: string) => musclesWorkedBy(findExercise(id)!)
  assert.ok(worked('fondos-banco').includes('triceps'))
  assert.ok(worked('flexiones-diamante').includes('triceps'))
  assert.ok(!worked('flexiones').includes('triceps'))
  assert.deepEqual(worked('estiramiento-isquiotibiales'), [])
})

test('marcar y quitar: sin repetidos y siempre en el mismo orden', () => {
  assert.deepEqual(toggleSoreMuscle(['gemelos'], 'pecho'), ['pecho', 'gemelos'])
  assert.deepEqual(toggleSoreMuscle(['pecho', 'gemelos'], 'pecho'), ['gemelos'])
  assert.equal(soreMuscleNames(['gemelos', 'triceps', 'pecho']), 'pecho, tríceps y gemelos')
})

test('se guarda con la recuperación del día, los registros de antes siguen valiendo y no cambia la puntuación', () => {
  assert.ok(isRecoveryInputs(GOOD))
  assert.ok(isRecoveryInputs({ ...GOOD, soreMuscles: [] }))
  assert.ok(isRecoveryInputs({ ...GOOD, soreMuscles: ['pecho'] }))
  assert.ok(!isRecoveryInputs({ ...GOOD, soreMuscles: ['codo'] }))
  assert.deepEqual(computeRecoveryScore({ ...GOOD, soreMuscles: ['pecho'] }), computeRecoveryScore(GOOD))
})

test('con hasta tres músculos con agujetas, la recomendada nunca los trabaja, y lo dice', () => {
  const combos: SoreMuscle[][] = []
  SORE_MUSCLES.forEach((a, i) => {
    combos.push([a])
    SORE_MUSCLES.slice(i + 1).forEach((b, j) => {
      combos.push([a, b])
      SORE_MUSCLES.slice(i + j + 2).forEach((c) => combos.push([a, b, c]))
    })
  })
  combos.push(LEGS, UPPER, [...SORE_MUSCLES], [...LEGS, 'pecho', 'hombros'], [...UPPER, 'cuadriceps'])

  for (const experience of ['principiante', 'intermedio'] as const) {
    for (const sore of combos) {
      const { primary } = decide(contextWith(sore, { experience }))
      const session = primary.session!
      assert.deepEqual(soreMusclesIn(session, sore), [], `${experience}: ${sore.join(', ')} → ${session.title}`)
      assert.ok(session.exercises.filter(isMainExercise).length >= 2, `${sore.join(', ')} deja la sesión vacía`)
      assert.equal(primary.factors.filter((factor) => factor.key === 'soreness').length, 1)
      assert.match(primary.reason, /agujetas/i)
    }
  }
})

test('tampoco entran por el salto, un objetivo medible, los isquios protegidos ni el nivel elegido', () => {
  const basket: ScheduledActivity = {
    id: 'basket',
    name: 'Baloncesto',
    weekdays: [4],
    intensity: 'alta',
    startMinute: null,
    durationMinutes: 90,
    loadsMuscleGroups: ['piernas', 'gluteos'],
  } as unknown as ScheduledActivity
  const partial: Partial<UserProfile> = {
    targets: [{ id: 't', exerciseId: 'sentadilla', target: 40, startValue: 10, deadline: '2026-12-01', createdAt: '2026-09-01' }] as never,
    exerciseLevels: { flexiones: 'flexiones-diamante' },
  }
  for (const sore of [['cuadriceps'], ['isquios'], ['gemelos'], ['triceps']] as SoreMuscle[][]) {
    const { primary } = decide(contextWith(sore, partial, [basket]))
    assert.deepEqual(soreMusclesIn(primary.session!, sore), [], sore.join())
  }
})

test('con las piernas cargadas toca tren superior, y al revés', () => {
  assert.equal(decide(contextWith(LEGS)).primary.session!.focus, 'tren_superior')
  assert.equal(decide(contextWith(UPPER)).primary.session!.focus, 'tren_inferior')
})

test('con agujetas en casi todo, movilidad suave', () => {
  const { primary } = decide(contextWith([...SORE_MUSCLES]))
  assert.equal(primary.type, 'LIGHT_TRAINING')
  assert.equal(primary.session!.focus, 'core_movilidad')
  assert.equal(primary.rule, 'sore_all_over')
})

test('si el usuario pide justo la zona con agujetas, la tiene, con un aviso', () => {
  const { alternatives } = decide(contextWith(LEGS))
  const legs = alternatives.find((item) => item.session?.focus === 'tren_inferior')
  assert.ok(legs, 'la zona sigue disponible')
  assert.match(legs.reason, /Esta sesión trabaja .*donde tienes agujetas/)
})

test('con agujetas no hay día fuerte', () => {
  const advanced = { experience: 'avanzado' as const }
  assert.equal(decide(contextWith(undefined, advanced)).primary.session!.intensity, 'alta')
  assert.notEqual(decide(contextWith(['biceps'], advanced)).primary.session!.intensity, 'alta')
})

test('decir que no hay agujetas es lo mismo que no decir nada, y solo cuentan hoy', () => {
  const plain = decide(contextWith(undefined)).primary
  const none = decide(contextWith([])).primary
  assert.deepEqual(none.session, plain.session)
  assert.equal(none.reason, plain.reason)

  const context = contextWith(LEGS)
  const week = projectWeek(context, decide(context).primary)
  assert.ok(week.some((day) => day.status === 'planned' && day.muscleGroups.includes('piernas')))
})

test('al cambiar un ejercicio, lo que trabaja las agujetas se ofrece al final', () => {
  const options = swapOptions(findExercise('flexiones')!, 'otro', {
    equipment: availableEquipment(LEGACY_EQUIPMENT),
    sore: ['triceps'],
  })
  const sore = options.map((exercise) => musclesWorkedBy(exercise).includes('triceps'))
  assert.deepEqual(sore, [...sore].sort((a, b) => Number(a) - Number(b)))
})
