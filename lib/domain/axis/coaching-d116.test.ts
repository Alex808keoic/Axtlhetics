/**
 * D-116: revisión del entrenador sobre un caso real (menor, principiante, una
 * pareja de 4 kg y baloncesto). Quedarse corto baja de variante, cuerpo
 * completo para principiantes, superseries, objetivos que sirven y el peso de
 * quien quiere ganar músculo.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { recommendTargets, SINGLE_LEG_SQUAT_ID, PULL_UP_ID } from '../assessment/targets'
import { completed } from '../assessment/test-fixtures'
import type { BodyMeasurement } from '../body/measurements'
import type { UserProfile } from '../profile/types'
import type { RecoveryInputs } from '../recovery/types'
import {
  completeSet,
  currentEntry,
  isExerciseDone,
  nextEntry,
  reserveQuestionFor,
  restState,
  skipExercise,
  startWorkout,
} from '../workouts/active-workout'
import { findExercise } from '../workouts/catalog'
import { isMainExercise, type PlannedExercise, type PlannedSession, type WorkoutSession } from '../workouts/types'
import type { AxisProposal } from './types'
import { buildAxisContext } from './context'
import { deriveFacts } from './facts'
import { proactiveNote } from './proactive'
import { chooseFocus } from './rules'
import {
  buildSession,
  estimateMinutes,
  fallingShort,
  SUPERSET_REST_SECONDS,
  SUPERSET_SWITCH_SECONDS,
  suggestWorkFor,
  withSupersets,
} from './session-builder'
import { weightNote } from './weight-note'

const LIGHT_PAIR = { items: [], weights: [{ kind: 'mancuerna' as const, kg: 4, pair: true }] }

function profile(partial: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'primary',
    name: 'Prueba',
    age: 14,
    sex: 'hombre',
    heightCm: 161,
    weightKg: 39.5,
    goals: ['hipertrofia'],
    experience: 'principiante',
    availableWeekdays: [0, 2, 4],
    typicalSessionMinutes: 45,
    equipment: LIGHT_PAIR,
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...partial,
  }
}

/** Una sesión con flexiones: lo pedido y lo hecho en cada serie. */
function pushUps(dayKey: string, target: number, done: readonly number[], exerciseId = 'flexiones'): WorkoutSession {
  return {
    id: `s-${dayKey}-${exerciseId}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T18:40:00.000Z`,
    durationSeconds: 2400,
    focus: 'tren_superior',
    title: 'Hipertrofia · Tren superior',
    intensity: 'moderada',
    muscleGroups: ['pecho', 'hombros', 'brazos'],
    exercises: [
      {
        exerciseId,
        name: findExercise(exerciseId)!.name,
        sets: done.map((reps) => ({ reps, weightKg: null, completed: true })),
        targetSets: done.length,
        targetReps: target,
      },
    ],
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: null,
    effort: 3,
    proposal: null,
    modifications: [],
    notes: null,
  }
}

const OPTIONS = { intensity: 'moderada' as const, goal: 'hipertrofia' as const, experience: 'principiante' as const, gear: LIGHT_PAIR }

// ---------------------------------------------------------------------------
// 1. Quedarse corto
// ---------------------------------------------------------------------------

test('muy por debajo de lo pedido, la siguiente vez se pide lo que salió y se sube desde ahí', () => {
  const flexiones = findExercise('flexiones')!
  const short = [pushUps('2026-11-24', 10, [5, 5, 5])]
  assert.equal(suggestWorkFor(flexiones, { ...OPTIONS, history: short }).reps, 5, 'antes pedía 10 otra vez')

  // Hechas las 5, sube desde 5, no salta de golpe a 10 o 12.
  const rebuilt = [pushUps('2026-11-27', 5, [5, 5, 5]), ...short]
  const next = suggestWorkFor(flexiones, { ...OPTIONS, history: rebuilt }).reps
  assert.ok(next > 5 && next <= 7, `sube poco a poco: ${next}`)

  // Quedarse a una repetición sigue repitiendo lo pedido, como siempre.
  assert.equal(suggestWorkFor(flexiones, { ...OPTIONS, history: [pushUps('2026-11-24', 10, [9, 9, 9])] }).reps, 10)
})

test('dos veces seguidas muy corto baja a la variante más fácil, también desde el nivel elegido', () => {
  const flexiones = findExercise('flexiones')!
  const history = [pushUps('2026-11-24', 10, [5, 5, 5]), pushUps('2026-11-13', 10, [5, 5, 5])]
  assert.equal(fallingShort(flexiones, history), true)
  assert.equal(fallingShort(flexiones, history.slice(0, 1)), false, 'una sola vez no basta')

  const session = buildSession({
    focus: 'tren_superior',
    intensity: 'moderada',
    availableMinutes: 45,
    goals: ['hipertrofia'],
    experience: 'principiante',
    gear: LIGHT_PAIR,
    history,
    today: '2026-12-01',
    exerciseLevels: { flexion: 'flexiones' },
  })
  const main = session.exercises.filter(isMainExercise).map((item) => item.exerciseId)
  assert.ok(!main.includes('flexiones'), `sin flexiones normales: ${main.join(', ')}`)
  assert.ok(main.includes(findExercise('flexiones')!.regressionId!), 'con la variante más fácil')
})

// ---------------------------------------------------------------------------
// 2. Cuerpo completo para principiantes
// ---------------------------------------------------------------------------

function recovery(dayKey: string): RecoveryInputs {
  return { dayKey, sleepHours: 9, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 8, updatedAt: `${dayKey}T09:00:00.000Z` }
}

test('un principiante con 3 sesiones a la semana entrena cuerpo completo; con más experiencia, por zonas', () => {
  const now = new Date(2027, 0, 4, 10)
  const facts = deriveFacts(buildAxisContext({ profile: profile(), recoveryInputs: recovery('2027-01-04'), recentSessions: [], activities: [], now }))
  assert.equal(facts.fullBodyWeek, true)
  assert.equal(chooseFocus(facts), 'cuerpo_completo')

  const advanced = profile({ age: 25, experience: 'intermedio', availableWeekdays: [0, 1, 2, 3, 4] })
  const split = deriveFacts(buildAxisContext({ profile: advanced, recoveryInputs: recovery('2027-01-04'), recentSessions: [], activities: [], now }))
  assert.equal(split.fullBodyWeek, false)
  assert.notEqual(chooseFocus(split), 'cuerpo_completo')
})

// ---------------------------------------------------------------------------
// 4. Superseries
// ---------------------------------------------------------------------------

function planned(exerciseId: string, partial: Partial<PlannedExercise> = {}): PlannedExercise {
  const exercise = findExercise(exerciseId)!
  return {
    exerciseId,
    name: exercise.name,
    sets: 3,
    reps: 10,
    isTimed: exercise.work.isTimed,
    suggestedWeightKg: null,
    restSeconds: 90,
    unilateral: exercise.unilateral,
    tempo: null,
    imageUrl: null,
    ...partial,
  }
}

test('empuje con tirón y bíceps con tríceps van en superserie, uno detrás del otro', () => {
  const main = [
    planned('flexiones'),
    planned('press-hombro-mancuernas'),
    planned('remo-unilateral'),
    planned('curl-mancuernas', { restSeconds: 60 }),
    planned('patada-triceps-unilateral', { restSeconds: 60 }),
  ]
  const paired = withSupersets(main, [findExercise('flexiones')!, findExercise('press-hombro-mancuernas')!, findExercise('remo-unilateral')!, findExercise('curl-mancuernas')!, findExercise('patada-triceps-unilateral')!])
  assert.deepEqual(
    paired.map((item) => [item.exerciseId, item.superset ?? null]),
    [
      ['flexiones', 'A'],
      ['remo-unilateral', 'A'],
      ['press-hombro-mancuernas', null],
      ['curl-mancuernas', 'B'],
      ['patada-triceps-unilateral', 'B'],
    ],
  )
  assert.equal(paired[1].restSeconds, SUPERSET_REST_SECONDS, 'el segundo lleva el descanso de la vuelta')
  assert.equal(paired[4].restSeconds, 60, 'nunca más que el suyo')
  assert.ok(estimateMinutes(paired) < estimateMinutes(main), 'la superserie ahorra tiempo')
})

test('con descansos de fuerza (más de 2 minutos) no se emparejan', () => {
  const main = [planned('flexiones', { restSeconds: 150 }), planned('remo-unilateral', { restSeconds: 150 })]
  const paired = withSupersets(main, [findExercise('flexiones')!, findExercise('remo-unilateral')!])
  assert.ok(paired.every((item) => item.superset === undefined))
})

function pairedWorkout() {
  const exercises = [
    planned('flexiones', { sets: 2, superset: 'A' }),
    planned('remo-unilateral', { sets: 2, superset: 'A', restSeconds: SUPERSET_REST_SECONDS }),
    planned('plancha', { sets: 1, reps: 30, isTimed: true, restSeconds: 60 }),
  ]
  const plan: PlannedSession = {
    focus: 'tren_superior',
    title: 'Hipertrofia · Tren superior',
    intensity: 'moderada',
    estimatedMinutes: 20,
    muscleGroups: ['pecho', 'espalda'],
    exercises,
  }
  const proposal: AxisProposal = {
    id: 'p',
    dayKey: '2026-12-12',
    createdAt: '2026-12-12T10:00:00.000Z',
    type: 'TRAINING',
    headline: 'Entrena',
    reason: 'Bien',
    session: plan,
    factors: [],
    label: 'Recomendada',
    rule: 'good_recovery',
  }
  return startWorkout(proposal, new Date(2026, 11, 12, 18))!
}

test('en el entreno, la superserie alterna serie a serie: cambio corto y descanso de la vuelta', () => {
  const now = new Date(2026, 11, 12, 18, 5)
  let workout = pairedWorkout()
  assert.equal(nextEntry(workout)?.exerciseId, 'remo-unilateral')

  workout = completeSet(workout, now) // flexiones 1
  assert.equal(currentEntry(workout)?.exerciseId, 'remo-unilateral')
  assert.equal(restState(workout, now)?.totalSeconds, SUPERSET_SWITCH_SECONDS)
  assert.equal(reserveQuestionFor(workout), 0, 'se pregunta por la serie recién hecha')
  assert.equal(isExerciseDone(workout, 0), false, 'la primera aún no está hecha')
  assert.equal(nextEntry(workout)?.exerciseId, 'flexiones', 'tras el remo se vuelve a las flexiones')

  workout = completeSet(workout, now) // remo 1
  assert.equal(currentEntry(workout)?.exerciseId, 'flexiones')
  assert.equal(restState(workout, now)?.totalSeconds, SUPERSET_REST_SECONDS)

  workout = completeSet(workout, now) // flexiones 2
  workout = completeSet(workout, now) // remo 2
  assert.equal(currentEntry(workout)?.exerciseId, 'plancha', 'acabadas las dos, lo que va detrás')
  assert.equal(isExerciseDone(workout, 0), true)
  assert.equal(isExerciseDone(workout, 1), true)
})

test('saltar uno de la superserie deja al otro solo', () => {
  const now = new Date(2026, 11, 12, 18, 5)
  let workout = completeSet(pairedWorkout(), now) // flexiones 1, ahora remo
  workout = skipExercise(workout) // se salta el remo: se vuelve a las flexiones, ya solas
  assert.equal(currentEntry(workout)?.exerciseId, 'flexiones')
  assert.equal(currentEntry(workout)?.superset, undefined)
  workout = completeSet(workout, now) // flexiones 2: ya no hay pareja
  assert.equal(currentEntry(workout)?.exerciseId, 'remo-unilateral', 'el saltado queda detrás, como siempre')
})

// ---------------------------------------------------------------------------
// 6. Objetivos que sirven
// ---------------------------------------------------------------------------

test('con la pared o la plancha dominadas no se propone más tiempo: a una pierna y al hollow hold', () => {
  const strong = completed('2026-11-28', { push: 12, core: 107, legs: 171, pull: [25, 26] }, 'flexiones')
  const wall = { id: 'w', exerciseId: 'sentadilla-isometrica-pared', target: 215, deadline: '2027-01-23', startValue: 171, createdAt: '2026-11-28T15:00:00.000Z' }
  const drafts = recommendTargets(strong, [wall], { today: '2026-12-12' })
  assert.ok(!drafts.some((draft) => draft.exerciseId === 'plancha'))
  const core = drafts.find((draft) => draft.exerciseId === 'hollow-hold')
  assert.equal(core?.target, 30)
  assert.equal(core?.unit, 's')
  const legs = drafts.find((draft) => draft.exerciseId === SINGLE_LEG_SQUAT_ID)
  assert.ok(legs)
  assert.equal(legs.replaces, 'w')
  assert.equal(legs.target, 6)
  assert.equal(legs.deadline, '2027-02-06', 'el plazo cuenta desde hoy')
})

test('con barra de dominadas, el objetivo de tirón son las dominadas', () => {
  const assessment = completed('2026-11-28')
  const gear = { items: ['barra_dominadas' as const], weights: [] }
  const pull = recommendTargets(assessment, [], { gear }).find((draft) => draft.exerciseId === PULL_UP_ID)
  assert.equal(pull?.target, 1, 'la primera dominada')
  const after = recommendTargets(assessment, [], { gear, bestOf: (id) => (id === PULL_UP_ID ? 3 : 0) }).find((draft) => draft.exerciseId === PULL_UP_ID)
  assert.equal(after?.target, 5, 'con 3 hechas: +2')
})

// ---------------------------------------------------------------------------
// 7. El peso de quien quiere ganar músculo
// ---------------------------------------------------------------------------

function weighIn(dayKey: string, weightKg: number): BodyMeasurement {
  return { dayKey, weightKg, perimeters: {}, updatedAt: `${dayKey}T08:00:00.000Z` }
}

const GAINER = profile({ nutrition: { goal: 'ganar_musculo', adjustmentKcal: 0, since: '2026-11-04' } })

test('si el peso baja buscando ganar músculo, AXIS lo dice; a un menor, que lo comente en casa', () => {
  const records = [weighIn('2026-11-03', 40.5), weighIn('2026-11-20', 39.7)]
  const note = weightNote(GAINER, records, '2026-11-22')
  assert.equal(note?.kind, 'weight_dropping')
  assert.match(note!.text, /40,5 kg a 39,7 kg/)
  assert.match(note!.text, /coméntalo en casa/)
  assert.doesNotMatch(note!.text, /menos/, 'nunca comer menos')
  assert.equal(proactiveNote({ dayKey: '2026-11-22', profile: GAINER, sessions: [], catalog: [], discomfortsYesterday: [], recoveryRegistered: true, measurements: records })?.kind, 'weight_dropping')
})

test('más de una semana sin pesarse, lo recuerda; sin bajada ni objetivo de ganar, nada', () => {
  const records = [weighIn('2026-11-03', 40.5), weighIn('2026-11-20', 39.7)]
  const stale = weightNote(GAINER, records, '2026-12-12')
  assert.equal(stale?.kind, 'weigh_in')
  assert.match(stale!.text, /22 días/)

  assert.equal(weightNote(GAINER, [weighIn('2026-11-03', 40.5), weighIn('2026-11-20', 40.4)], '2026-11-22'), null)
  const adult = profile({ age: 30, weightKg: 80, heightCm: 175, nutrition: { goal: 'perder_grasa', adjustmentKcal: 0, since: '2026-11-04' } })
  assert.equal(weightNote(adult, records, '2026-12-12'), null)
})
