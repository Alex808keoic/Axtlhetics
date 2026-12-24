/** Qué ejercicios te funcionan (D-150): repite lo que va bien y deja de proponer lo que siempre cambia. */

import assert from 'node:assert/strict'
import test from 'node:test'

import { addDays, type DayKey } from '../shared/dates'
import { EXERCISE_CATALOG } from './catalog'
import { describeFitting, fittingExercises, openingAnchors, repeatedlyChanged } from './exercise-fit'
import type { SessionModification, WorkoutSession } from './types'

const TODAY = '2027-03-10' as DayKey
type Done = { id: string; reps: number; target?: number; kg?: number }

function session(ago: number, done: readonly Done[], details: readonly string[] = [], over: Partial<WorkoutSession> = {}): WorkoutSession {
  const dayKey = addDays(TODAY, -ago)
  return {
    id: dayKey, dayKey, startedAt: `${dayKey}T17:00:00.000Z`, completedAt: `${dayKey}T18:00:00.000Z`, durationSeconds: 2400, focus: 'tren_superior', title: 'x', intensity: 'moderada',
    muscleGroups: ['pecho'], totalVolumeKg: 0, status: 'completed', perceivedEffort: null, proposal: null, notes: null,
    modifications: details.map((detail): SessionModification => ({ kind: 'exercise_changed', detail })),
    exercises: done.map(({ id, reps, target, kg }) => ({ exerciseId: id, name: EXERCISE_CATALOG.find((item) => item.id === id)!.name, targetSets: 3, targetReps: target ?? reps, sets: Array.from({ length: 3 }, () => ({ reps, weightKg: kg ?? null, completed: true })) })),
    ...over,
  }
}
const fit = (history: WorkoutSession[]) => fittingExercises(history, TODAY, EXERCISE_CATALOG).map((item) => item.id)
const avoid = (history: WorkoutSession[]) => repeatedlyChanged(history, TODAY, EXERCISE_CATALOG)
const CHANGED = 'Flexiones → Flexiones con rodillas (por molestias).'

test('funciona lo que mejora y sale: por repeticiones y también por peso', () => {
  const history = [21, 14, 7].map((ago, i) => session(ago, [{ id: 'flexiones', reps: 10 + i }, { id: 'remo-unilateral', reps: 10, kg: 8 + 2 * i }, { id: 'press-hombro-unilateral', reps: 10, kg: 8 }]))
  assert.deepEqual(fit(history), ['remo-unilateral', 'flexiones'])
  assert.match(describeFitting(fittingExercises(history, TODAY, EXERCISE_CATALOG))!, /^Lo que mejor te funciona ahora: remo unilateral con pesa y flexiones\./i)
})

test('no cuenta con dos veces, si no sale, si es de un día ligero o si hace meses', () => {
  assert.deepEqual(fit([14, 7].map((ago, i) => session(ago, [{ id: 'flexiones', reps: 10 + 3 * i }]))), [])
  assert.deepEqual(fit([21, 14, 7].map((ago, i) => session(ago, [{ id: 'flexiones', reps: 6 + i, target: 12 }]))), [])
  assert.deepEqual(fit([21, 14, 7].map((ago, i) => session(ago, [{ id: 'flexiones', reps: 10 + i }], [], { intensity: 'ligera' }))), [])
  assert.deepEqual(fit([91, 84, 77].map((ago, i) => session(ago, [{ id: 'flexiones', reps: 10 + i }]))), [])
  assert.equal(describeFitting([]), null)
})

test('al empezar un bloque repite uno de tren superior y dos de cuerpo completo, de patrones distintos', () => {
  const history = [21, 14, 7].map((ago, i) => session(ago, [{ id: 'flexiones', reps: 10 + 3 * i }, { id: 'remo-unilateral', reps: 10 + i, kg: 8 }, { id: 'sentadilla', reps: 12 + 2 * i }, { id: 'curl-mancuernas', reps: 8 + 4 * i, kg: 6 }]))
  const open = (focus: Parameters<typeof openingAnchors>[2]) => openingAnchors(history, TODAY, focus, EXERCISE_CATALOG)
  assert.deepEqual(open('tren_superior'), ['flexiones'])
  assert.deepEqual(open('cuerpo_completo'), ['sentadilla', 'flexiones'])
  assert.deepEqual(open('core_movilidad'), [])
  assert.deepEqual(openingAnchors([], TODAY, 'tren_superior', EXERCISE_CATALOG), [])
})

test('cambiado dos veces por algo suyo: deja de proponerse; una no basta', () => {
  assert.deepEqual(avoid([session(10, [], [CHANGED])]), [])
  assert.deepEqual(avoid([session(10, [], [CHANGED]), session(3, [], ['Flexiones → Fondos entre sillas tras 1 serie, no le gusta.'])]), ['flexiones'])
  assert.deepEqual(avoid([session(10, [], [CHANGED, CHANGED])]), [], 'dos toques el mismo día son uno')
})

test('el material y la dificultad no dicen nada del ejercicio, y lo viejo caduca', () => {
  for (const note of ['sin material', 'más fácil', 'más exigente']) {
    const detail = `Flexiones → Flexiones con rodillas (${note}).`
    assert.deepEqual(avoid([session(10, [], [detail]), session(3, [], [detail])]), [])
  }
  assert.deepEqual(avoid([session(10, [], ['Flexiones → Flexiones con rodillas.']), session(3, [], ['Flexiones → Flexiones con rodillas.'])]), [])
  assert.deepEqual(avoid([session(120, [], [CHANGED]), session(3, [], [CHANGED])]), [])
})

test('hacerlo entero después lo perdona', () => {
  const twice = [session(20, [], [CHANGED]), session(12, [], [CHANGED])]
  assert.deepEqual(avoid(twice), ['flexiones'])
  assert.deepEqual(avoid([...twice, session(4, [{ id: 'flexiones', reps: 10 }])]), [])
})
