/**
 * El test del entrenador (D-106): cuatro semanas seguidas del motor real para
 * varios perfiles, haciendo cada día lo que AXIS propone, y reglas que un buen
 * entrenador nunca rompería. Si un cambio futuro rompe una, este test falla.
 *
 * Incluye las reglas de la tanda 3 (D-108). Las de menores de la tanda 2 no se
 * aprobaron y no están.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { ScheduledActivity, UserProfile } from '../profile/types'
import type { RecoveryInputs } from '../recovery/types'
import { todayKey, type DayKey } from '../shared/dates'
import { EXERCISE_CATALOG, findExercise, isAvailable } from '../workouts/catalog'
import { availableEquipment, equipmentOf, loadsFor } from '../workouts/equipment'
import { loadsCareZone } from '../workouts/joints'
import type { PlannedSession, WorkoutSession } from '../workouts/types'
import { isMainExercise } from '../workouts/types'
import { buildAxisContext } from './context'
import { decide } from './engine'
import { HAMSTRING_EXERCISES, JUMP_SPORT_WARMUP } from './session-builder'
import { weeklyVolume } from '../workouts/weekly-volume'
import { FOCUS_MUSCLE_GROUPS } from '../workouts/types'
import { WEEKLY_GROUP_CAP } from './rules'
import { isTrainingRecommendation } from './types'

const START = new Date(2027, 0, 4, 10, 0) // lunes
const WEEKS = 4

function profile(partial: Partial<UserProfile>): UserProfile {
  return {
    id: 'primary',
    name: 'Prueba',
    age: 30,
    sex: 'hombre',
    heightCm: 175,
    weightKg: 72,
    goals: ['hipertrofia'],
    experience: 'principiante',
    availableWeekdays: [0, 2, 4],
    typicalSessionMinutes: 45,
    equipment: { items: [], weights: [] },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...partial,
  }
}

function sport(name: string, weekday: number): ScheduledActivity {
  return {
    id: `${name}-${weekday}`,
    name,
    weekday: weekday as ScheduledActivity['weekday'],
    date: null,
    startMinute: 1080,
    endMinute: 1200,
    intensity: 'alta',
    loadsMuscleGroups: ['piernas', 'gluteos', 'core'],
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  }
}

type Scenario = { name: string; profile: UserProfile; activities: ScheduledActivity[] }

const SCENARIOS: Scenario[] = [
  {
    name: 'menor de 16 con baloncesto y pesas ligeras',
    profile: profile({ age: 14, weightKg: 45, goals: ['fuerza', 'hipertrofia', 'rendimiento_deportivo'], availableWeekdays: [0, 1, 3, 4, 5, 6], equipment: { items: [], weights: [{ kind: 'mancuerna', kg: 4, pair: true }] } }),
    activities: [sport('Baloncesto', 2), sport('Baloncesto', 6)],
  },
  { name: 'adulto principiante con mancuernas y banco', profile: profile({ equipment: { items: ['banco'], weights: [5, 10, 15].map((kg) => ({ kind: 'mancuerna' as const, kg, pair: true })) } }), activities: [] },
  { name: 'mayor de 70 sin material', profile: profile({ age: 72, goals: ['salud_general', 'movilidad'], typicalSessionMinutes: 30 }), activities: [] },
  { name: 'rodilla a cuidar con gomas', profile: profile({ age: 45, sex: 'mujer', goals: ['salud_general'], careZones: ['rodilla'], equipment: { items: ['gomas'], weights: [] } }), activities: [] },
]

function goodRecovery(dayKey: DayKey): RecoveryInputs {
  return { dayKey, sleepHours: 8, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 8, updatedAt: `${dayKey}T09:00:00.000Z` }
}

/**
 * La sesión hecha tal cual se propuso, contestando el margen que se buscaba ese
 * día: «1–2» en uno normal, «3 o más» en uno ligero o de descarga (D-055).
 */
function asDone(session: PlannedSession, dayKey: DayKey): WorkoutSession {
  const reserve = session.intensity === 'ligera' || session.deload ? ('tres_mas' as const) : ('una_dos' as const)
  return {
    id: `sim-${dayKey}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T19:00:00.000Z`,
    durationSeconds: session.estimatedMinutes * 60,
    focus: session.focus,
    title: session.title,
    intensity: session.intensity,
    goal: session.goal,
    muscleGroups: session.muscleGroups,
    exercises: session.exercises.map((planned) => ({
      exerciseId: planned.exerciseId,
      name: planned.name,
      sets: Array.from({ length: planned.sets }, () => ({ reps: planned.reps, weightKg: planned.suggestedWeightKg, completed: true, reserve })),
      reserve,
      targetSets: planned.sets,
      targetReps: planned.reps,
      ...(planned.phase ? { phase: planned.phase } : {}),
      ...(planned.warmupPart ? { warmupPart: planned.warmupPart } : {}),
    })),
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: null,
    effort: 3,
    proposal: null,
    modifications: [],
    notes: null,
  }
}

type Day = { dayKey: DayKey; session: PlannedSession | null }

function simulate({ profile, activities }: Scenario): Day[] {
  let history: WorkoutSession[] = []
  const days: Day[] = []
  for (let i = 0; i < WEEKS * 7; i += 1) {
    const now = new Date(START)
    now.setDate(now.getDate() + i)
    const dayKey = todayKey(now)
    const context = buildAxisContext({ profile, recoveryInputs: goodRecovery(dayKey), recentSessions: history, activities, now })
    const { primary } = decide(context)
    const session = isTrainingRecommendation(primary.type) ? primary.session : null
    days.push({ dayKey, session })
    if (session) history = [asDone(session, dayKey), ...history]
  }
  return days
}

const RESULTS = SCENARIOS.map((scenario) => ({ scenario, days: simulate(scenario) }))

test('cuatro semanas: solo material que tiene, pesos que tiene y nada que cargue una zona a cuidar', () => {
  for (const { scenario, days } of RESULTS) {
    const gear = equipmentOf(scenario.profile)
    const equipment = availableEquipment(gear)
    for (const { dayKey, session } of days) {
      for (const planned of session?.exercises ?? []) {
        const exercise = findExercise(planned.exerciseId, EXERCISE_CATALOG)
        assert.ok(exercise, `${scenario.name} ${dayKey}: ${planned.exerciseId} no existe`)
        assert.ok(isAvailable(exercise, equipment), `${scenario.name} ${dayKey}: ${planned.exerciseId} pide material que no tiene`)
        if (planned.suggestedWeightKg !== null) assert.ok(loadsFor(exercise, gear).includes(planned.suggestedWeightKg), `${scenario.name} ${dayKey}: ${planned.exerciseId} con un peso que no tiene`)
        assert.ok(!loadsCareZone(planned.exerciseId, scenario.profile.careZones ?? []), `${scenario.name} ${dayKey}: ${planned.exerciseId} carga una zona a cuidar`)
      }
    }
  }
})

test('cuatro semanas: nunca más sesiones a la semana que el tope (D-096) ni entreno un día no disponible', () => {
  for (const { scenario, days } of RESULTS) {
    for (let week = 0; week < WEEKS; week += 1) {
      const trained = days.slice(week * 7, week * 7 + 7).filter((day) => day.session)
      assert.ok(trained.length <= (scenario.profile.age < 16 ? 3 : 5), `${scenario.name}: ${trained.length} sesiones en la semana ${week + 1}`)
    }
    for (const [i, day] of days.entries()) {
      if (day.session) assert.ok(scenario.profile.availableWeekdays.includes((i % 7) as (typeof scenario.profile.availableWeekdays)[number]), `${scenario.name}: entrena el ${day.dayKey}, que no está disponible`)
    }
  }
})

test('cuatro semanas: un menor de 16 no hace series de pocas repeticiones con carga (D-096)', () => {
  for (const { scenario, days } of RESULTS.filter((result) => result.scenario.profile.age < 16)) {
    for (const { session } of days) {
      for (const planned of (session?.exercises ?? []).filter(isMainExercise)) {
        if (planned.suggestedWeightKg !== null && !planned.isTimed) assert.ok(planned.reps >= 6, `${scenario.name}: ${planned.exerciseId} ${planned.reps} reps con carga`)
      }
    }
  }
})

test('cuatro semanas: desde los 65, cada sesión con calentamiento lleva equilibrio (D-106)', () => {
  for (const { scenario, days } of RESULTS.filter((result) => result.scenario.profile.age >= 65)) {
    for (const { dayKey, session } of days) {
      const warmup = (session?.exercises ?? []).filter((planned) => planned.phase === 'calentamiento')
      if (warmup.length > 0) assert.ok(warmup.some((planned) => planned.exerciseId === JUMP_SPORT_WARMUP), `${scenario.name}: ${dayKey} sin equilibrio`)
    }
  }
})

test('cuatro semanas: todas las semanas se entrena algo', () => {
  for (const { scenario, days } of RESULTS) {
    for (let week = 0; week < WEEKS; week += 1) {
      assert.ok(days.slice(week * 7, week * 7 + 7).some((day) => day.session), `${scenario.name}: semana ${week + 1} sin entreno`)
    }
  }
})

// Tanda 3 (D-108). Las reglas de menores de la tanda 2 (A1, A4) no se aprobaron.
const withLegSport = RESULTS.filter((result) => result.scenario.activities.length > 0)

test('cuatro semanas: con deporte de pierna, cada semana hay piernas y un ejercicio de isquios (D-108)', () => {
  for (const { scenario, days } of withLegSport) {
    for (let week = 0; week < WEEKS; week += 1) {
      const sessions = days.slice(week * 7, week * 7 + 7).flatMap((day) => (day.session ? [day.session] : []))
      assert.ok(sessions.some((session) => session.muscleGroups.includes('piernas')), `${scenario.name}: semana ${week + 1} sin piernas`)
      assert.ok(
        sessions.some((session) => session.exercises.some((item) => isMainExercise(item) && HAMSTRING_EXERCISES.includes(item.exerciseId))),
        `${scenario.name}: semana ${week + 1} sin isquios`,
      )
    }
  }
})

test('cuatro semanas: las piernas nunca van el día antes de un partido fuerte (D-050, D-108)', () => {
  for (const { scenario, days } of withLegSport) {
    for (const [i, day] of days.entries()) {
      const tomorrow = (i + 1) % 7
      const match = scenario.activities.some((activity) => activity.weekday === tomorrow && activity.intensity === 'alta')
      if (match && day.session) assert.ok(!day.session.muscleGroups.includes('piernas'), `${scenario.name}: piernas el ${day.dayKey}`)
    }
  }
})

test('cuatro semanas: en hipertrofia y fuerza, nunca más de 20 repeticiones (D-108)', () => {
  for (const { scenario, days } of RESULTS.filter((result) => result.scenario.profile.goals.some((goal) => goal === 'hipertrofia' || goal === 'fuerza'))) {
    for (const { dayKey, session } of days) {
      for (const item of (session?.exercises ?? []).filter(isMainExercise)) {
        if (!item.isTimed) assert.ok(item.reps <= 20, `${scenario.name} ${dayKey}: ${item.exerciseId} ${item.reps}`)
      }
    }
  }
})

test('cuatro semanas: no se elige una zona con un grupo pasado de tope si había otra sin pasar (D-108)', () => {
  const strength = ['tren_superior', 'tren_inferior', 'cuerpo_completo'] as const
  for (const { scenario, days } of RESULTS) {
    for (const [i, { dayKey, session }] of days.entries()) {
      if (!session || !(strength as readonly string[]).includes(session.focus)) continue
      const monday = i - (i % 7)
      const before = days.slice(monday, i).flatMap((day) => (day.session ? [asDone(day.session, day.dayKey)] : []))
      const share = new Map(weeklyVolume(before, dayKey, EXERCISE_CATALOG, scenario.profile.experience).map((v) => [v.group, v.sets / v.target]))
      const over = (focus: (typeof strength)[number]) => FOCUS_MUSCLE_GROUPS[focus].some((group) => (share.get(group) ?? 0) >= WEEKLY_GROUP_CAP)
      if (over(session.focus as (typeof strength)[number])) {
        assert.ok(strength.every(over), `${scenario.name} ${dayKey}: ${session.focus} pasado de tope`)
      }
    }
  }
})

