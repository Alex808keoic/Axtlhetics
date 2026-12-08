/**
 * D-106: tanda 1 de la auditoría del entrenador. El motivo nombra el deporte de
 * mañana, «¿por qué otra vez?» tiene respuesta, la semana dice qué falta y
 * cuándo, equilibrio desde los 65, el test fija la variante de flexiones y el
 * aviso de pesas que se quedan cortas.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { completed, SAMPLE_VALUES } from '../assessment/test-fixtures'
import type { ScheduledActivity, UserProfile } from '../profile/types'
import { EXERCISE_CATALOG } from '../workouts/catalog'
import { levelsFromAssessments } from '../workouts/levels'
import type { WorkoutSession } from '../workouts/types'
import { weeklyVolume } from '../workouts/weekly-volume'
import { buildBriefing } from './briefing'
import { buildAxisContext } from './context'
import { answerFromBriefing } from './conversation/deterministic'
import { decide } from './engine'
import { LIGHT_WEIGHTS_MIN_EXERCISES, outgrownLoads, proactiveNote } from './proactive'
import { JUMP_SPORT_WARMUP } from './session-builder'
import { laggingGroupLine, nextDayForGroup, projectWeek } from './week-view'

/** Martes 2026-12-08: mañana, miércoles, baloncesto fuerte. */
const TUESDAY = new Date(2026, 11, 8, 10, 0)

function profile(partial: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'primary',
    name: 'Prueba',
    age: 14,
    sex: 'hombre',
    heightCm: 161,
    weightKg: 45,
    goals: ['hipertrofia'],
    experience: 'principiante',
    availableWeekdays: [0, 1, 3, 4, 5, 6],
    typicalSessionMinutes: 45,
    equipment: { items: [], weights: [{ kind: 'mancuerna', kg: 4, pair: true }] },
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...partial,
  }
}

function basketball(weekday: number): ScheduledActivity {
  return {
    id: `basket-${weekday}`,
    name: 'Baloncesto',
    weekday: weekday as ScheduledActivity['weekday'],
    date: null,
    startMinute: 1080,
    endMinute: 1200,
    intensity: 'alta',
    loadsMuscleGroups: ['piernas', 'gluteos', 'core'],
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
  }
}

function upperYesterday(dayKey = '2026-12-07'): WorkoutSession {
  return {
    id: `s-${dayKey}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T18:45:00.000Z`,
    durationSeconds: 2700,
    focus: 'tren_superior',
    title: 'Fuerza · Tren superior',
    intensity: 'moderada',
    muscleGroups: ['pecho', 'espalda', 'hombros', 'brazos'],
    exercises: [
      { exerciseId: 'flexiones', name: 'Flexiones', sets: [10, 10, 10].map((reps) => ({ reps, weightKg: null, completed: true })), targetSets: 3, targetReps: 10 },
      { exerciseId: 'remo-unilateral', name: 'Remo', sets: [12, 12, 12].map((reps) => ({ reps, weightKg: 4, completed: true })), targetSets: 3, targetReps: 12 },
    ],
    totalVolumeKg: 144,
    status: 'completed',
    perceivedEffort: null,
    effort: 3,
    proposal: null,
    modifications: [],
    notes: null,
  }
}

function today(partial: Partial<UserProfile> = {}, sessions: WorkoutSession[] = [upperYesterday()]) {
  const context = buildAxisContext({ profile: profile(partial), recoveryInputs: null, recentSessions: sessions, activities: [basketball(2)], now: TUESDAY })
  const decision = decide(context)
  return { context, decision }
}

test('sin recuperación y con baloncesto fuerte mañana, el motivo lo nombra', () => {
  const { decision } = today()
  assert.equal(decision.primary.rule, 'unknown_recovery')
  assert.match(decision.primary.reason, /mañana tienes baloncesto/)
  assert.match(decision.primary.reason, /ni cargar/)
})

test('«¿por qué tren superior otra vez?» reconoce que se repite y dice por qué no piernas', () => {
  const { context, decision } = today()
  assert.equal(decision.primary.session?.focus, 'tren_superior')
  const briefing = buildBriefing(context, decision, [upperYesterday()], decision.primary)
  const answer = answerFromBriefing('¿por qué hoy tren superior otra vez si ayer ya hice?', briefing)
  assert.equal(answer.intent, 'why_not')
  assert.match(answer.text, /^Sí, repites tren superior/)
  assert.match(answer.text, /Las piernas las guardo porque mañana tienes baloncesto/)
  assert.doesNotMatch(answer.text, /Justo eso es lo que te propongo/)
})

test('la semana dice qué grupo falta y qué día está previsto', () => {
  const { context, decision } = today()
  const days = projectWeek(context, decision.primary)
  const volumes = weeklyVolume(context.recentSessions, context.dayKey, EXERCISE_CATALOG, 'principiante')
  const line = laggingGroupLine(volumes, days)
  assert.ok(line)
  assert.match(line, /^Lo que más falta esta semana: /)
  const lag = volumes.reduce((worst, v) => (v.sets / v.target < worst.sets / worst.target ? v : worst))
  const day = nextDayForGroup(days, lag.group)
  if (day) assert.match(line, day.isToday ? /Toca hoy\.$/ : /Previsto el \w+\.$/)
  else assert.match(line, /No queda un día previsto/)
})

test('sin nada por debajo de la mitad, no hay línea', () => {
  const volumes = weeklyVolume([], '2026-12-08', EXERCISE_CATALOG, 'principiante').map((v) => ({ ...v, sets: v.target }))
  assert.equal(laggingGroupLine(volumes, []), null)
})

test('desde los 65, el calentamiento de fuerza lleva equilibrio; antes, no sin deporte de salto', () => {
  const warmupOf = (age: number) => {
    const context = buildAxisContext({ profile: profile({ age, availableWeekdays: [1] }), recoveryInputs: null, recentSessions: [], activities: [], now: TUESDAY })
    return decide(context).primary.session?.exercises.filter((e) => e.phase === 'calentamiento').map((e) => e.exerciseId) ?? []
  }
  assert.ok(warmupOf(70).includes(JUMP_SPORT_WARMUP))
  assert.ok(!warmupOf(40).includes(JUMP_SPORT_WARMUP))
})

test('el test de flexiones fija la variante de partida; por debajo de 8, no', () => {
  const twelve = completed('2026-12-01', { ...SAMPLE_VALUES, push: 12 }, 'flexiones')
  assert.deepEqual(levelsFromAssessments([twelve]), { flexion: 'flexiones' })
  const five = completed('2026-12-01', { ...SAMPLE_VALUES, push: 5 }, 'flexiones')
  assert.deepEqual(levelsFromAssessments([five]), {})
  // El último test completado es el que cuenta.
  const older = completed('2026-11-01', { ...SAMPLE_VALUES, push: 12 }, 'flexiones-diamante')
  assert.deepEqual(levelsFromAssessments([older, twelve]), { flexion: 'flexiones' })
})

test('con 12 flexiones en el test, la sesión no propone negativas ni inclinadas', () => {
  const assessments = [completed('2026-12-01', { ...SAMPLE_VALUES, push: 12 }, 'flexiones')]
  for (let day = 0; day < 7; day += 1) {
    const now = new Date(2026, 11, 7 + day, 10, 0)
    const context = buildAxisContext({ profile: profile({ availableWeekdays: [0, 1, 2, 3, 4, 5, 6] }), recoveryInputs: null, recentSessions: [], activities: [], assessments, now })
    for (const proposal of [decide(context).primary, ...decide(context).alternatives]) {
      const ids = proposal.session?.exercises.filter((e) => e.phase !== 'calentamiento').map((e) => e.exerciseId) ?? []
      assert.ok(!ids.includes('flexiones-negativas') && !ids.includes('flexiones-inclinadas') && !ids.includes('flexiones-rodillas'), ids.join(','))
    }
  }
})

function loaded(dayKey: string, ids: string[], reps: number, kg = 4): WorkoutSession {
  return {
    ...upperYesterday(dayKey),
    exercises: ids.map((exerciseId) => ({ exerciseId, name: exerciseId, sets: [reps, reps].map((r) => ({ reps: r, weightKg: kg, completed: true })), targetSets: 2, targetReps: reps })),
  }
}

test('pesas que se quedan cortas: tres ejercicios a más de 15 con la más pesada, aviso el martes', () => {
  const ids = ['remo-unilateral', 'curl-biceps-unilateral', 'press-hombro-unilateral']
  const sessions = [loaded('2026-12-04', ids, 18)]
  assert.equal(outgrownLoads(sessions, profile(), EXERCISE_CATALOG, '2026-12-08').length, LIGHT_WEIGHTS_MIN_EXERCISES)
  // Sin revisión mensual pendiente (movilidad no pide medidas, D-067), para que la nota sea esta.
  const input = { profile: profile({ goals: ['movilidad'] }), sessions, catalog: EXERCISE_CATALOG, discomfortsYesterday: [], recoveryRegistered: false }
  assert.equal(proactiveNote({ ...input, dayKey: '2026-12-08' })?.kind, 'light_weights')
  // Otro día de la semana, no.
  assert.notEqual(proactiveNote({ ...input, dayKey: '2026-12-10' })?.kind, 'light_weights')
  // Con 15 o menos, o con una pesa más pesada sin usar, tampoco.
  assert.equal(outgrownLoads([loaded('2026-12-04', ids, 15)], profile(), EXERCISE_CATALOG, '2026-12-08').length, 0)
  const heavier = profile({ equipment: { items: [], weights: [{ kind: 'mancuerna', kg: 4, pair: true }, { kind: 'mancuerna', kg: 8, pair: true }] } })
  assert.equal(outgrownLoads(sessions, heavier, EXERCISE_CATALOG, '2026-12-08').length, 0)
})
