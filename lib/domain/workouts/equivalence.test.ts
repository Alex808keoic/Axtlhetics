/**
 * Cuánto pedir de un ejercicio según lo que sale en otro parecido (D-137).
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { suggestWorkFor } from '../axis/session-builder'
import type { AxisProposal } from '../axis/types'
import { completeSet, evidenceOf, startWorkout } from './active-workout'
import { EXERCISE_CATALOG, findExercise } from './catalog'
import { adjustToEvidence, expectedReps, relatedEvidence, type Evidence } from './equivalence'
import { patternOf } from './patterns'
import { swapOptions } from './swap'
import { usesLoad, type Equipment, type Exercise, type WorkoutSession } from './types'

const exercise = (id: string) => findExercise(id) as Exercise
const ALL: Equipment[] = [...new Set(EXERCISE_CATALOG.flatMap((item) => item.equipment))]
const doing = (id: string, reps: number, weightKg: number | null = null, proven = true): Evidence => ({
  exercise: exercise(id), reps, weightKg, proven,
})
const base = { intensity: 'moderada', goal: 'hipertrofia', experience: 'intermedio' } as const
const session = (id: string, reps: number, target = reps): WorkoutSession =>
  ({
    id: 's1', dayKey: '2026-12-20', status: 'completed', intensity: 'moderada', focus: 'tren_superior',
    exercises: [{
      exerciseId: id, name: id, targetSets: 3, targetReps: target,
      sets: [1, 2, 3].map((index) => ({ index, reps, weightKg: null, completed: true })),
    }],
  }) as unknown as WorkoutSession

test('el caso de Alex: de 5 flexiones a diamante son 3, no 8', () => {
  assert.equal(suggestWorkFor(exercise('flexiones-diamante'), { ...base, evidence: doing('flexiones', 5) }).reps, 3)
  assert.equal(suggestWorkFor(exercise('flexiones-diamante'), { ...base, evidence: doing('flexiones', 15) }).reps, 8)
  // También si diamante ya se intentó y no salió.
  const failed = [session('flexiones-diamante', 6, 8)]
  assert.equal(suggestWorkFor(exercise('flexiones-diamante'), { ...base, history: failed, evidence: doing('flexiones', 5) }).reps, 3)
})

test('en todo el catálogo, lo más exigente nunca pide más de lo que sale ahora', () => {
  let checked = 0
  for (const from of EXERCISE_CATALOG.filter((item) => !item.warmupOnly && !usesLoad(item) && item.category !== 'cardio')) {
    for (const share of [0.3, 0.5, 0.8, 1, 1.5, 2]) {
      const reps = Math.max(1, Math.round(from.work.reps * share))
      const evidence: Evidence = { exercise: from, reps, weightKg: null, proven: true }
      for (const to of swapOptions(from, 'muy_facil', { equipment: ALL, evidence })) {
        // Entre patrones la dificultad no se compara: un remo con los pies apoyados cuesta menos que una dominada negativa.
        if (patternOf(to) !== patternOf(from) || usesLoad(to) || to.work.isTimed !== from.work.isTimed) continue
        checked++
        const asked = suggestWorkFor(to, { ...base, evidence }).reps
        assert.ok(asked <= reps, `${from.id} ${reps} → ${to.id} ${asked}`)
      }
    }
  }
  assert.ok(checked > 60, String(checked))
})

test('todo ejercicio sin peso que se puede ofrecer en un cambio tiene con qué compararse', () => {
  for (const from of EXERCISE_CATALOG.filter((item) => !item.warmupOnly && !usesLoad(item))) {
    for (const to of swapOptions(from, 'muy_facil', { equipment: ALL })) {
      if (usesLoad(to) || from.category === 'cardio') continue
      assert.notEqual(expectedReps(to, { exercise: from, reps: 10, weightKg: null, proven: true }), null, `${from.id} → ${to.id}`)
    }
  }
})

test('lo que aún no toca no se ofrece como más exigente', () => {
  const ids = (reps: number) =>
    swapOptions(exercise('flexiones'), 'muy_facil', { equipment: ['ninguno'], evidence: doing('flexiones', reps) }).map((item) => item.id)
  assert.deepEqual(ids(5), ['flexiones-diamante'])
  assert.deepEqual(ids(2), [])
  assert.ok(ids(15).includes('flexiones-arquero'))

  // Ni se añade peso a lo que sin peso todavía cuesta.
  const lunges = (reps: number) =>
    swapOptions(exercise('zancadas'), 'muy_facil', { equipment: ALL, evidence: doing('zancadas', reps) }).map((item) => item.id)
  assert.deepEqual(lunges(5), ['zancada-bulgara'])
  assert.ok(lunges(10).includes('zancadas-mancuernas'))
})

test('al más fácil: sube si lo anterior salió entero, y no si no salía', () => {
  const knees = exercise('flexiones-rodillas')
  assert.equal(suggestWorkFor(knees, { ...base, evidence: doing('flexiones', 9) }).reps, 13)
  assert.equal(suggestWorkFor(knees, { ...base, evidence: doing('flexiones', 9, null, false) }).reps, 10)
  assert.equal(suggestWorkFor(knees, { ...base, evidence: doing('flexiones', 4, null, false) }).reps, 6)
})

test('con pesas: ni 6 kg a quien levanta 14, ni más peso del que sale', () => {
  const bench = exercise('press-banca-mancuernas')
  const loads = [2, 4, 6, 8, 10, 12, 14, 16]
  const first = { reps: 10, weightKg: 6 }
  assert.deepEqual(adjustToEvidence(bench, first, doing('press-suelo-mancuernas', 10, 14), { cap: 15, loads }), { reps: 10, weightKg: 12 })
  assert.deepEqual(adjustToEvidence(bench, first, doing('press-suelo-mancuernas', 10, 4), { cap: 15, loads }), { reps: 10, weightKg: 4 })
  // Sin que conste que salía, más margen.
  assert.deepEqual(adjustToEvidence(bench, first, doing('press-suelo-mancuernas', 10, 14, false), { cap: 15, loads }), { reps: 10, weightKg: 10 })
  // Con una sola pesa, menos repeticiones, pero nunca series máximas.
  assert.deepEqual(adjustToEvidence(bench, first, doing('press-suelo-mancuernas', 10, 4), { cap: 15, loads: [5] }), { reps: 6, weightKg: 5 })
})

test('con pesas: el peso que ya se maneja no baja a la mitad, y añadirlo no pide más repeticiones', () => {
  const loads = [2, 4, 6, 8]
  assert.deepEqual(
    adjustToEvidence(exercise('curl-biceps-unilateral'), { reps: 12, weightKg: 2 }, doing('curl-martillo-unilateral', 18, 4), { cap: 18, loads }),
    { reps: 8, weightKg: 4 },
  )
  assert.deepEqual(
    adjustToEvidence(exercise('sentadilla-con-pesa'), { reps: 12, weightKg: 4 }, doing('sentadilla', 8), { cap: 18, loads }),
    { reps: 8, weightKg: 4 },
  )
})

test('de repeticiones a segundos apenas se baja: quien hace 3 dominadas aguanta colgado', () => {
  assert.equal(suggestWorkFor(exercise('colgarse-barra'), { ...base, evidence: doing('dominadas-asistidas-goma', 3) }).reps, 10)
})

test('lo que da para una o dos no se ofrece por ningún motivo, aunque no haya otra cosa', () => {
  const pushups = EXERCISE_CATALOG.filter((item) => item.family === 'flexion').map((item) => item.id)
  const left = swapOptions(exercise('flexiones-rodillas'), 'no_me_gusta', { equipment: ['ninguno'], evidence: doing('flexiones-rodillas', 5), inSession: pushups })
  assert.deepEqual(left, [])
  for (const reason of ['sin_material', 'no_me_gusta', 'otro'] as const) {
    const options = swapOptions(exercise('flexiones'), reason, { equipment: ['ninguno'], evidence: doing('flexiones', 5) })
    assert.ok(!options.some((item) => item.id === 'flexiones-arquero'), reason)
  }
  const heavy = swapOptions(exercise('ytw-boca-abajo'), 'otro', { equipment: ALL, tooHeavy: (item) => item.id === 'elevaciones-laterales' })
  assert.ok(!heavy.some((item) => item.id === 'elevaciones-laterales'))
})

test('sesión a sesión se llega a lo que sale, sin pedir siempre lo mismo (D-138)', () => {
  const gear = { items: [], weights: [{ kind: 'mancuerna' as const, kg: 4, pair: true }] }
  /** Lo que se pide durante `count` sesiones a quien solo puede hacer `able`. */
  const run = (id: string, able: number, count = 6) => {
    let history: WorkoutSession[] = []
    const asked: number[] = []
    for (let i = 0; i < count; i++) {
      const work = suggestWorkFor(exercise(id), { ...base, experience: 'principiante', gear, history })
      asked.push(work.reps)
      const next = session(id, Math.min(work.reps, able), work.reps)
      for (const performed of next.exercises) for (const set of performed.sets) set.weightKg = work.weightKg
      history = [{ ...next, dayKey: `2026-12-${10 + i}` } as WorkoutSession, ...history]
    }
    return asked
  }
  // Antes: 30, 30, 30… y 12, 12, 12…
  assert.deepEqual(run('plancha', 15, 3), [30, 15, 20])
  assert.deepEqual(run('press-hombro-unilateral', 7, 3), [12, 7, 9])
  // Con pocas, de una en una: antes 3, 5, 3, 5…
  assert.deepEqual(run('flexiones-arquero', 3, 4), [6, 3, 4, 4])
})

test('en una sesión nueva, la primera vez se parte de lo que sale en el parecido', () => {
  const history = [session('flexiones', 5, 10)]
  assert.equal(relatedEvidence(exercise('flexiones-diamante'), history)?.exercise.id, 'flexiones')
  assert.equal(suggestWorkFor(exercise('flexiones-diamante'), { ...base, history }).reps, 3)
  assert.equal(relatedEvidence(exercise('sentadilla'), history), null)
  assert.equal(suggestWorkFor(exercise('sentadilla'), { ...base, history }).reps, 15)
})

test('lo que sale hoy: la mejor serie hecha o, sin ninguna, lo que se pedía', () => {
  const proposal = {
    id: 'p', kind: 'TRAINING',
    session: {
      focus: 'tren_superior', title: 'Prueba', intensity: 'moderada', estimatedMinutes: 20, muscleGroups: ['pecho'],
      exercises: [{ exerciseId: 'flexiones', name: 'Flexiones', sets: 3, reps: 5, isTimed: false, suggestedWeightKg: null, restSeconds: 60, unilateral: false, tempo: null, imageUrl: null }],
    },
  } as unknown as AxisProposal
  const start = new Date(2026, 11, 23, 17, 0)
  const workout = startWorkout(proposal, start)!
  assert.deepEqual({ ...evidenceOf(workout), exercise: null }, { exercise: null, reps: 5, weightKg: null, proven: false })
  assert.equal(evidenceOf(workout, { reason: 'muy_facil' })?.proven, true)
  const done = completeSet(workout, start)
  assert.equal(evidenceOf(done)?.proven, true)
  assert.equal(evidenceOf(done, { reason: 'muy_dificil' })?.proven, false)
})
