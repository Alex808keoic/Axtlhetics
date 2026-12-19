import assert from 'node:assert/strict'
import test from 'node:test'

import { CARDIO_MAX_MINUTES, CARDIO_MIN_MINUTES, cardioMinutesFor, lastCardio } from './cardio'
import { resistanceFocusFor } from './weekly-plan'
import type { WorkoutSession } from './types'

function cardioSession(partial: { dayKey: string; planned: number; done: number; effort?: number | null; status?: 'completed' | 'abandoned' }): WorkoutSession {
  return {
    id: `cardio-${partial.dayKey}`,
    dayKey: partial.dayKey,
    startedAt: `${partial.dayKey}T18:00:00.000Z`,
    completedAt: `${partial.dayKey}T18:40:00.000Z`,
    durationSeconds: partial.done,
    focus: 'cardio_suave',
    title: 'Resistencia · Cardio suave',
    intensity: 'moderada',
    muscleGroups: [],
    exercises: [
      {
        exerciseId: 'caminar-rapido',
        name: 'Caminar rápido',
        sets: [{ reps: partial.done, weightKg: null, completed: true }],
        targetSets: 1,
        targetReps: partial.planned,
      },
    ],
    totalVolumeKg: 0,
    status: partial.status ?? 'completed',
    perceivedEffort: null,
    effort: partial.effort ?? 3,
    proposal: null,
    modifications: [],
    notes: null,
    goal: 'resistencia',
  }
}

const base = { experience: 'principiante' as const, intensity: 'moderada' as const, availableMinutes: 60 }

test('la primera vez, los minutos de partida según la experiencia (D-120)', () => {
  assert.equal(cardioMinutesFor({ ...base, history: [] }), 20)
  assert.equal(cardioMinutesFor({ ...base, experience: 'intermedio', history: [] }), 30)
  assert.equal(cardioMinutesFor({ ...base, experience: 'avanzado', history: [] }), 40)
})

test('completado en un día normal: 5 minutos más la próxima vez, hasta una hora', () => {
  assert.equal(cardioMinutesFor({ ...base, history: [cardioSession({ dayKey: '2026-12-14', planned: 1200, done: 1200 })] }), 25)
  // Cortar a menos de un minuto del final cuenta como completado.
  assert.equal(cardioMinutesFor({ ...base, history: [cardioSession({ dayKey: '2026-12-14', planned: 1200, done: 1170 })] }), 25)
  assert.equal(cardioMinutesFor({ ...base, history: [cardioSession({ dayKey: '2026-12-14', planned: 3600, done: 3600 })] }), CARDIO_MAX_MINUTES)
})

test('cortado antes: lo que salió, redondeado a 5 hacia abajo y nunca por debajo de 15', () => {
  assert.equal(cardioMinutesFor({ ...base, history: [cardioSession({ dayKey: '2026-12-14', planned: 1800, done: 1380 })] }), 20)
  assert.equal(cardioMinutesFor({ ...base, history: [cardioSession({ dayKey: '2026-12-14', planned: 1800, done: 300 })] }), CARDIO_MIN_MINUTES)
})

test('un día ligero, una descarga o una sesión «al límite» repiten los minutos', () => {
  const history = [cardioSession({ dayKey: '2026-12-14', planned: 1800, done: 1800 })]
  assert.equal(cardioMinutesFor({ ...base, history, intensity: 'ligera' }), 30)
  assert.equal(cardioMinutesFor({ ...base, history, deload: true }), 30)
  assert.equal(cardioMinutesFor({ ...base, history: [cardioSession({ dayKey: '2026-12-14', planned: 1800, done: 1800, effort: 5 })] }), 30)
})

test('nunca pasa del tiempo disponible del día', () => {
  assert.equal(cardioMinutesFor({ ...base, experience: 'avanzado', history: [], availableMinutes: 25 }), 25)
  assert.equal(cardioMinutesFor({ ...base, history: [], availableMinutes: 10 }), 10)
})

test('cuenta el último bloque completado, no uno interrumpido ni el más antiguo', () => {
  const older = cardioSession({ dayKey: '2026-12-10', planned: 1200, done: 1200 })
  const newer = cardioSession({ dayKey: '2026-12-14', planned: 2400, done: 2400 })
  const abandoned = cardioSession({ dayKey: '2026-12-16', planned: 3000, done: 600, status: 'abandoned' })
  assert.deepEqual(lastCardio([older, abandoned, newer]), { plannedSeconds: 2400, doneSeconds: 2400, effort: 3 })
})

// ---------------------------------------------------------------------------
// Cardio suave o intervalos (D-120)
// ---------------------------------------------------------------------------

const intervals = (dayKey: string): WorkoutSession => ({
  ...cardioSession({ dayKey, planned: 30, done: 30 }),
  id: `intervals-${dayKey}`,
  focus: 'acondicionamiento',
  title: 'Intervalos · Acondicionamiento',
})

const open = { light: false, intervalsBlocked: false, cardioBlocked: false }

test('la resistencia empieza por la base y alterna cardio suave e intervalos', () => {
  assert.equal(resistanceFocusFor([], open), 'cardio_suave')
  assert.equal(resistanceFocusFor([cardioSession({ dayKey: '2026-12-14', planned: 1200, done: 1200 })], open), 'acondicionamiento')
  assert.equal(resistanceFocusFor([intervals('2026-12-15'), cardioSession({ dayKey: '2026-12-14', planned: 1200, done: 1200 })], open), 'cardio_suave')
})

test('un día suave o sin intervalos posibles es cardio suave; sin cardio posible, intervalos', () => {
  const afterCardio = [cardioSession({ dayKey: '2026-12-14', planned: 1200, done: 1200 })]
  assert.equal(resistanceFocusFor(afterCardio, { ...open, light: true }), 'cardio_suave')
  assert.equal(resistanceFocusFor(afterCardio, { ...open, intervalsBlocked: true }), 'cardio_suave')
  assert.equal(resistanceFocusFor([], { ...open, cardioBlocked: true }), 'acondicionamiento')
})
