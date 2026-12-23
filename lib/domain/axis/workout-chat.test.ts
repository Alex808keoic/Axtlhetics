/**
 * D-104: AXIS en mitad del entreno. Qué entiende, qué contesta con el entreno a
 * la vista, qué apunta y qué deja pasar de la IA.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { AxisProposal } from './types'
import {
  addWorkoutNote,
  appendWorkoutChat,
  completeSet,
  forgetWorkoutChatNote,
  isActiveWorkout,
  resolveWorkoutChatSwap,
  sessionNotesOf,
  startWorkout,
  toWorkoutSession,
  MAX_WORKOUT_CHAT_MESSAGES,
  type WorkoutChatMessage,
} from '../workouts/active-workout'
import type { PlannedSession } from '../workouts/types'
import {
  answerInWorkout,
  buildWorkoutAiRequest,
  checkWorkoutAiText,
  understandInWorkout,
  workoutAiWorthy,
  workoutSituationOf,
  type WorkoutChatOptions,
} from './workout-chat'

const plan: PlannedSession = {
  focus: 'cuerpo_completo',
  title: 'Fuerza · Cuerpo completo',
  intensity: 'moderada',
  estimatedMinutes: 30,
  muscleGroups: ['espalda'],
  exercises: [
    { exerciseId: 'plancha', name: 'Plancha', sets: 2, reps: 40, isTimed: true, suggestedWeightKg: null, restSeconds: 60, unilateral: false, tempo: null, imageUrl: null },
    { exerciseId: 'remo-unilateral', name: 'Remo unilateral', sets: 3, reps: 10, isTimed: false, suggestedWeightKg: 5, restSeconds: 75, unilateral: true, tempo: null, imageUrl: null },
  ],
}

const proposal: AxisProposal = {
  id: 'p',
  dayKey: '2026-12-07',
  createdAt: '2026-12-07T10:00:00.000Z',
  type: 'TRAINING',
  headline: '',
  reason: '',
  session: plan,
  factors: [],
  label: 'Recomendada',
  rule: 'good_recovery',
}

const START = new Date(2026, 11, 7, 18, 0, 0)
const options: WorkoutChatOptions = { canSwap: true, swapOptions: () => 2 }

test('entiende lo que se dice entre series', () => {
  assert.deepEqual(understandInWorkout('Cámbiame este ejercicio'), { kind: 'swap', reason: 'otro' })
  assert.deepEqual(understandInWorkout('no tengo la pesa aquí'), { kind: 'swap', reason: 'sin_material' })
  assert.deepEqual(understandInWorkout('es demasiado difícil'), { kind: 'swap', reason: 'muy_dificil' })
  assert.deepEqual(understandInWorkout('esto es muy fácil'), { kind: 'swap', reason: 'muy_facil' })
  assert.deepEqual(understandInWorkout('me molesta la rodilla'), { kind: 'pain', zone: 'rodilla' })
  assert.deepEqual(understandInWorkout('me duele la zona lumbar'), { kind: 'pain', zone: 'espalda_baja' })
  assert.deepEqual(understandInWorkout('me duele el pecho'), { kind: 'stop' })
  assert.deepEqual(understandInWorkout('estoy mareado'), { kind: 'stop' })
  assert.deepEqual(understandInWorkout('¿cómo se hace?'), { kind: 'how' })
  assert.deepEqual(understandInWorkout('¿Cuánto me queda?'), { kind: 'left' })
  assert.deepEqual(understandInWorkout('cuanto descanso'), { kind: 'rest' })
  assert.deepEqual(understandInWorkout('¿qué peso uso?'), { kind: 'work' })
  assert.deepEqual(understandInWorkout('hoy estoy reventado'), { kind: 'note' })
  assert.deepEqual(understandInWorkout('me noto los hombros cargados'), { kind: 'note' })
  assert.deepEqual(understandInWorkout('¿qué opinas del fútbol?'), { kind: 'other' })
})

test('sabe por qué ejercicio, serie y descanso se va', () => {
  let workout = startWorkout(proposal, START)!
  let situation = workoutSituationOf(workout, START)!
  assert.equal(situation.exercise, 'Plancha')
  assert.equal(situation.setNumber, 1)
  assert.equal(situation.restSeconds, null)
  assert.equal(situation.work, '40 s')
  assert.equal(situation.setsLeft, 5)

  workout = completeSet(workout, START)
  situation = workoutSituationOf(workout, new Date(START.getTime() + 15000))!
  assert.equal(situation.setNumber, 2)
  assert.equal(situation.restSeconds, 45)
  assert.deepEqual(situation.noteAt, { exercise: 'Plancha', setNumber: 1 }, 'lo que se cuente al descansar va con la serie hecha')

  // Tras la última serie de la plancha, ya toca el remo, pero la nota va con la plancha.
  workout = completeSet(workout, START)
  situation = workoutSituationOf(workout, START)!
  assert.equal(situation.exercise, 'Remo unilateral')
  assert.equal(situation.work, '10 reps por brazo · 5 kg')
  assert.deepEqual(situation.noteAt, { exercise: 'Plancha', setNumber: 2 })
  assert.equal(situation.next, null)
})

test('contesta con el entreno: lo que queda, el descanso, la serie y cómo se hace', () => {
  const workout = completeSet(startWorkout(proposal, START)!, START)
  const situation = workoutSituationOf(workout, new Date(START.getTime() + 15000))!
  const say = (text: string) => answerInWorkout(text, understandInWorkout(text), situation, options).text
  assert.equal(say('¿cuánto me queda?'), 'Te quedan 2 ejercicios y 4 series. Ahora Plancha, luego Remo unilateral.')
  assert.equal(say('cuanto descanso'), 'Te quedan 0:45 de descanso. Luego, serie 2 de 2 de Plancha: 40 s.')
  assert.equal(say('¿qué toca?'), 'Serie 2 de 2 de Plancha: 40 s.')
  assert.match(say('¿cómo se hace?'), /antebrazos/)
})

test('una sensación se apunta en la serie; una molestia se apunta y ofrece cambiar', () => {
  const workout = completeSet(startWorkout(proposal, START)!, START)
  const situation = workoutSituationOf(workout, START)!

  const tired = answerInWorkout('hoy estoy reventado', { kind: 'note' }, situation, options)
  assert.equal(tired.note, 'hoy estoy reventado')
  assert.equal(tired.swap, null)
  assert.match(tired.text, /^Apuntado en Plancha, serie 1/)
  assert.match(tired.text, /quita una serie/)

  const pain = answerInWorkout('me molesta el hombro', { kind: 'pain', zone: 'hombro' }, situation, options)
  assert.equal(pain.note, 'me molesta el hombro')
  assert.deepEqual(pain.swap, { reason: 'molestia', zone: 'hombro' })
  assert.match(pain.text, /molestia en hombro/)

  const stop = answerInWorkout('me duele el pecho', { kind: 'stop' }, situation, options)
  assert.match(stop.text, /^Para ahora/)
  assert.equal(stop.swap, null)
})

test('el cambio de ejercicio solo se ofrece si se puede y si hay alternativas', () => {
  const situation = workoutSituationOf(startWorkout(proposal, START)!, START)!
  const intent = { kind: 'swap', reason: 'otro' } as const
  assert.deepEqual(answerInWorkout('cambia', intent, situation, options).swap, { reason: 'otro', zone: null })
  const running = answerInWorkout('cambia', intent, situation, { ...options, canSwap: false })
  assert.equal(running.swap, null)
  assert.match(running.text, /cronómetro/)
  const none = answerInWorkout('cambia', intent, situation, { ...options, swapOptions: () => 0 })
  assert.equal(none.swap, null)
  assert.match(none.text, /sáltalo/)
})

test('las notas pasan a la sesión guardada y se pueden quitar', () => {
  let workout = startWorkout(proposal, START)!
  workout = addWorkoutNote(workout, { id: 'n1', at: START.toISOString(), exerciseName: 'Plancha', setNumber: 1, text: 'hombros cargados' })
  const reply: WorkoutChatMessage = { id: 'm1', role: 'axis', text: 'Apuntado', at: START.toISOString(), noteId: 'n1' }
  workout = appendWorkoutChat(workout, [reply])
  assert.ok(isActiveWorkout(workout))
  assert.equal(sessionNotesOf(workout), 'Plancha, serie 1: hombros cargados')
  workout = completeSet(workout, START)
  assert.equal(toWorkoutSession(workout, { status: 'abandoned', completedAt: START }).notes, 'Plancha, serie 1: hombros cargados')

  workout = forgetWorkoutChatNote(workout, 'n1')
  assert.equal(sessionNotesOf(workout), null)
  assert.equal(workout.chat?.[0].noteId, undefined)
})

test('la oferta de cambio queda resuelta y el chat no crece sin fin', () => {
  let workout = startWorkout(proposal, START)!
  const offer: WorkoutChatMessage = {
    id: 'm1', role: 'axis', text: 'Vale', at: START.toISOString(),
    swap: { reason: 'otro', zone: null, options: [{ id: 'flexiones', name: 'Flexiones' }] },
  }
  workout = resolveWorkoutChatSwap(appendWorkoutChat(workout, [offer]), 'm1', 'flexiones')
  assert.equal(workout.chat?.[0].swap?.chosen, 'flexiones')
  assert.ok(isActiveWorkout(workout))

  const many = Array.from({ length: MAX_WORKOUT_CHAT_MESSAGES + 5 }, (_, i): WorkoutChatMessage => ({ id: `x${i}`, role: 'user', text: 'hola', at: START.toISOString() }))
  assert.equal(appendWorkoutChat(workout, many).chat?.length, MAX_WORKOUT_CHAT_MESSAGES)
  assert.ok(!isActiveWorkout({ ...workout, chat: [{ role: 'nadie' }] }))
})

test('a la IA solo va lo que el motor no entiende, sin nombre y con el entreno; y no se le aceptan cifras inventadas', () => {
  assert.ok(workoutAiWorthy({ kind: 'other' }))
  assert.ok(!workoutAiWorthy({ kind: 'note' }))
  assert.ok(!workoutAiWorthy({ kind: 'swap', reason: 'otro' }))

  const situation = workoutSituationOf(startWorkout(proposal, START)!, START)!
  const local = answerInWorkout('¿y el fútbol?', { kind: 'other' }, situation, options)
  const request = buildWorkoutAiRequest('¿y el fútbol?', situation, local, [{ role: 'user', text: 'hola' }])
  assert.equal(request.briefing.exercise, 'Plancha')
  assert.ok(!('noteAt' in request.briefing))
  assert.equal(request.domain.proposedTarget, null)
  assert.equal(request.history?.length, 1)

  const ok = (text: string) => ({ ok: true, text })
  const no = (reason: string) => ({ ok: false, reason })
  assert.deepEqual(checkWorkoutAiText('Eso luego. Ahora, 40 s de plancha.', '¿y el fútbol?', situation), ok('Eso luego. Ahora, 40 s de plancha.'))
  assert.deepEqual(checkWorkoutAiText('Haz 60 s de plancha.', '¿y el fútbol?', situation), no('invented_number'))
  assert.deepEqual(checkWorkoutAiText('', 'x', situation), no('empty'))
})

test('D-135: el chat del entreno pasa por la misma puerta que el chat', () => {
  const situation = workoutSituationOf(startWorkout(proposal, START)!, START)!
  const check = (text: string, question = '¿y el fútbol?', recent: { role: 'user' | 'axis'; text: string }[] = []) =>
    checkWorkoutAiText(text, question, situation, recent)
  const shown = (text: string) => {
    const result = check(text)
    return result.ok ? result.text : result.reason
  }

  // La forma se arregla y el largo se recorta; antes, una respuesta larga se perdía entera.
  assert.equal(shown('¡Vamos! Aprieta el abdomen 💪'), 'Vamos. Aprieta el abdomen')
  assert.equal(shown('Aprieta el abdomen. '.repeat(30)), 'Aprieta el abdomen. '.repeat(4).trim())

  // Antes pasaban: palabras médicas, una cifra que solo «contenía» otra (4 en 40) y afirmaciones sin respaldo.
  assert.equal(shown('Será una tendinitis.'), 'medical_language')
  assert.equal(shown('Haz 4 s más.'), 'invented_number')
  assert.equal(shown('Te noto flojo porque ayer entrenaste.'), 'unsupported_claim')

  // Lo que ha dicho él en el chat del entreno lo respalda.
  assert.ok(check('Si ayer jugaste, ve con calma.', '¿sigo?', [{ role: 'user', text: 'ayer jugué un partido' }]).ok)
})

test('D-127: en el entreno, el riesgo para la vida va antes que la nota, la molestia o la IA', async () => {
  const { CRISIS_PROBE_TEXT: probe, workoutCrisisReply: reply } = await import('./workout-chat')
  const { CRISIS_TEXT } = await import('./conversation/crisis')
  // Antes: «nota» (se apuntaba en el ejercicio), «molestia» u «otro» (iba a la IA libre).
  for (const message of ['llevo semanas pensando que estaría mejor muerto', 'me he hecho daño a propósito esta semana', 'esta semana no quiero seguir', 'me hago daño en las muñecas']) {
    assert.equal(reply(message), CRISIS_TEXT, message)
  }
  assert.equal(reply('no aguanto más'), probe)
  // Lo del entreno sigue siendo del entreno.
  for (const message of ['no aguanto más este ejercicio', 'me he hecho daño en la rodilla', 'apunta que voy reventado', '¿cuánto me queda?']) {
    assert.equal(reply(message), null, message)
  }
})
