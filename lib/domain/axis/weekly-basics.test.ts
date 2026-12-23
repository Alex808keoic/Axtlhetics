/** El reparto de la semana (D-142): abdominales, gemelos y zancadas también para quien hace deporte. */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { ScheduledActivity } from '../profile/types'
import { findExercise } from '../workouts/catalog'
import { patternOf } from '../workouts/patterns'
import type { PlannedSession, WorkoutSession } from '../workouts/types'
import { buildBriefing } from './briefing'
import { buildAxisContext } from './context'
import { decide } from './engine'

const ISO = '2026-09-07T10:00:00.000Z'
const BASKET: ScheduledActivity[] = [
  [0, 60, 'baja'],
  [2, 135, 'alta'],
  [3, 90, 'moderada'],
].map(([weekday, minutes, intensity], index) => ({
  id: `b${index}`, name: 'Baloncesto', weekday, date: null, startMinute: 1140, endMinute: 1140 + Number(minutes), intensity,
  loadsMuscleGroups: ['piernas', 'gluteos'], createdAt: ISO, updatedAt: ISO,
})) as ScheduledActivity[]

/** Cuatro semanas haciendo lo que AXIS propone, con dos mancuernas de 4 kg. */
function month(activities: ScheduledActivity[]): PlannedSession[] {
  const planned: PlannedSession[] = []
  let history: WorkoutSession[] = []
  for (let day = 0; day < 28; day++) {
    const now = new Date(2026, 8, 7 + day, 17, 0)
    const dayKey = `2026-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` as WorkoutSession['dayKey']
    const at = now.toISOString()
    const context = buildAxisContext({
      profile: {
        id: 'primary', name: 'Pepe', age: 15, heightCm: 165, weightKg: 45, goals: ['hipertrofia'], experience: 'principiante',
        availableWeekdays: [0, 1, 2, 3, 4, 5, 6], typicalSessionMinutes: 60,
        equipment: { items: [], weights: [{ kind: 'mancuerna', kg: 4, pair: true }] }, createdAt: ISO, updatedAt: ISO,
      },
      recoveryInputs: { dayKey, sleepHours: 8.5, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 7, updatedAt: at },
      recentSessions: history,
      activities,
      now,
    })
    const session = decide(context).primary.session
    if (!session) continue
    planned.push(session)
    history = [
      {
        id: `s${day}`, dayKey, startedAt: at, completedAt: at, durationSeconds: session.estimatedMinutes * 60, focus: session.focus, title: session.title,
        intensity: session.intensity, muscleGroups: session.muscleGroups, totalVolumeKg: 0, status: 'completed', perceivedEffort: 3, proposal: null,
        modifications: [], notes: null,
        exercises: session.exercises.map((exercise) => ({
          exerciseId: exercise.exerciseId, name: exercise.name, targetSets: exercise.sets, targetReps: exercise.reps,
          sets: Array.from({ length: exercise.sets }, () => ({ reps: exercise.reps, weightKg: exercise.suggestedWeightKg, completed: true })),
          ...(exercise.phase ? { phase: exercise.phase } : {}),
        })),
      },
      ...history,
    ]
  }
  return planned
}

const mainOf = (session: PlannedSession) => session.exercises.filter((exercise) => !exercise.phase)
const sessionsWith = (sessions: PlannedSession[], pattern: string) =>
  sessions.filter((session) => mainOf(session).some((exercise) => patternOf({ id: exercise.exerciseId }) === pattern)).length

for (const [label, activities] of [['con baloncesto', BASKET], ['sin deporte', []]] as const) {
  test(`D-142: ${label}, en cuatro semanas hay abdominales, gemelos y zancadas, y la sesión cabe`, () => {
    const sessions = month([...activities])
    assert.ok(sessionsWith(sessions, 'core') >= 4, `abdominales ${sessionsWith(sessions, 'core')}`)
    assert.ok(sessionsWith(sessions, 'gemelos') >= 2, `gemelos ${sessionsWith(sessions, 'gemelos')}`)
    assert.ok(sessionsWith(sessions, 'zancada') >= 2, `zancadas ${sessionsWith(sessions, 'zancada')}`)
    assert.ok(sessionsWith(sessions, 'sentadilla') >= 2, 'la sentadilla no desaparece')
    for (const session of sessions) {
      assert.ok(session.estimatedMinutes <= 60, `${session.title}: ${session.estimatedMinutes} min`)
      assert.ok(mainOf(session).length <= 7)
      assert.ok(mainOf(session).every((exercise) => exercise.exerciseId !== 'superman'), 'con pesas se rema, no se hace el superman')
    }
  })
}

test('D-144: los fondos en paralelas ya no salen, y un entreno o un objetivo antiguo con ellos no rompe nada', () => {
  assert.equal(findExercise('fondos-paralelas'), null)
  const at = '2026-12-21T17:00:00.000Z'
  const old: WorkoutSession = {
    id: 'viejo', dayKey: '2026-12-21', startedAt: at, completedAt: at, durationSeconds: 1800, focus: 'tren_superior', title: 'Tren superior',
    intensity: 'moderada', muscleGroups: ['pecho', 'brazos'], totalVolumeKg: 0, status: 'completed', perceivedEffort: 3, proposal: null, modifications: [], notes: null,
    exercises: [{ exerciseId: 'fondos-paralelas', name: 'Fondos en paralelas', targetSets: 3, targetReps: 8, sets: [1, 2, 3].map(() => ({ reps: 8, weightKg: null, completed: true })) }],
  }
  const context = buildAxisContext({
    profile: {
      id: 'primary', name: 'Pepe', age: 15, heightCm: 165, weightKg: 45, goals: ['hipertrofia'], experience: 'intermedio',
      availableWeekdays: [0, 1, 2, 3, 4, 5, 6], typicalSessionMinutes: 60, equipment: { items: [], weights: [{ kind: 'mancuerna', kg: 4, pair: true }] },
      targets: [{ id: 't', exerciseId: 'fondos-paralelas', target: 12, deadline: '2027-02-01', startValue: 8, createdAt: at }], createdAt: ISO, updatedAt: ISO,
    } as Parameters<typeof buildAxisContext>[0]['profile'],
    recoveryInputs: { dayKey: '2026-12-23', sleepHours: 8.5, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 7, updatedAt: at },
    recentSessions: [old],
    activities: [],
    now: new Date(2026, 11, 23, 17, 0),
  })
  const decision = decide(context)
  assert.ok((decision.primary.session?.exercises.length ?? 0) >= 3)
  const briefing = JSON.stringify(buildBriefing(context, decision, [old]))
  assert.ok(!/fondos-paralelas/.test(briefing), 'el id interno no llega a la IA')
})
