/**
 * Tus enfoques en el motor y en el chat (D-123): más series para sus zonas, un
 * ejercicio de la zona en cada sesión donde encaja, el porqué del día, y
 * «quiero un six pack para el verano» con su botón, su guardado y su deshacer.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { FocusGoal } from '../profile/focus-goals'
import type { UserProfile } from '../profile/types'
import type { RecoveryInputs } from '../recovery/types'
import { findExercise } from '../workouts/catalog'
import { isMainExercise, type MuscleGroup, type PlannedSession } from '../workouts/types'
import { executeAction, proposeAction, undoAction, type AxisDay, type AxisMemoryPort } from './action-engine'
import { buildBriefing } from './briefing'
import { buildAxisContext } from './context'
import { answerFromBriefing } from './conversation/deterministic'
import { detectFocusRequest } from './conversation/focus-goal'
import { decide } from './engine'
import { volumeFactorFor } from './facts'
import { emptyDayMemory, type AxisDayMemory } from './memory'
import { buildSession } from './session-builder'

// Miércoles 6 de enero de 2027, 10:00.
const NOW_DATE = new Date(2027, 0, 6, 10, 0)
const TODAY = '2027-01-06'
const NOW = '2027-01-06T10:00:00.000Z'

const PROFILE: UserProfile = {
  id: 'primary',
  name: 'Prueba',
  age: 15,
  sex: 'hombre',
  heightCm: 161,
  weightKg: 40,
  goals: ['hipertrofia'],
  experience: 'intermedio',
  availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
  typicalSessionMinutes: 60,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
}

const GOOD: RecoveryInputs = { dayKey: TODAY, sleepHours: 8, energy: 4, muscleFatigue: 2, stress: 2, hydrationGlasses: 8, updatedAt: '2027-01-06T09:00:00.000Z' }

function focus(groups: MuscleGroup[], patch: Partial<FocusGoal> = {}): FocusGoal {
  return {
    id: `focus-${groups.join('-')}`,
    text: `Quiero centrarme en ${groups.join(' y ')}`,
    groups,
    aesthetic: false,
    horizon: '3_meses',
    startDate: '2027-01-01',
    deadline: '2027-04-01',
    createdAt: '2027-01-01T10:00:00.000Z',
    ...patch,
  }
}

function setup(profile: UserProfile) {
  const context = buildAxisContext({ profile, recoveryInputs: GOOD, recentSessions: [], activities: [], now: NOW_DATE })
  const decision = decide(context)
  const briefing = buildBriefing(context, decision, [], decision.primary, null, [])
  const day: AxisDay = { context, decision, selected: decision.primary }
  return { context, decision, briefing, day }
}

function works(session: PlannedSession, group: MuscleGroup): boolean {
  return session.exercises.filter(isMainExercise).some((item) => findExercise(item.exerciseId)?.primaryMuscles.includes(group))
}

test('D-123: sus zonas buscan un 50 % más de series; con el escaneo coincidiendo, manda el mayor', () => {
  assert.equal(volumeFactorFor('core', [], ['core']), 1.5)
  assert.equal(volumeFactorFor('core', ['core'], ['core']), 1.5)
  assert.equal(volumeFactorFor('pecho', ['pecho'], ['core']), 1.25)
  assert.equal(volumeFactorFor('pecho', [], ['core']), 1)
})

test('D-123: los hechos llevan las zonas de los enfoques en marcha, no las de los terminados', () => {
  const ended = focus(['piernas'], { id: 'old', startDate: '2026-10-01', deadline: '2026-12-01' })
  const { context } = setup({ ...PROFILE, focusGoals: [focus(['brazos']), ended] })
  assert.equal(context.profile?.focusGoals?.length, 2)
  const { decision } = setup({ ...PROFILE, focusGoals: [ended] })
  assert.ok(!decision.primary.factors.some((factor) => factor.key === 'focus_goal'), 'uno terminado ya no se explica')
})

test('D-123: un día de tren superior sin bíceps ni tríceps los mete con un enfoque de brazos', () => {
  const base = { focus: 'tren_superior' as const, intensity: 'moderada' as const, availableMinutes: 60, goals: ['fuerza' as const], experience: 'intermedio' as const }
  const plain = buildSession(base)
  const focused = buildSession({ ...base, focusGroups: ['brazos'] })
  assert.ok(works(focused, 'brazos'), 'con el enfoque, brazos entra')
  // Nunca a costa del único empuje o tirón (D-116).
  for (const category of ['empuje', 'tiron'] as const) {
    if (plain.exercises.filter(isMainExercise).some((item) => findExercise(item.exerciseId)?.category === category)) {
      assert.ok(focused.exercises.filter(isMainExercise).some((item) => findExercise(item.exerciseId)?.category === category), `sigue habiendo ${category}`)
    }
  }
})

test('D-123: el core de un enfoque entra en cualquier sesión de fuerza, también en la de tren superior', () => {
  for (const sessionFocus of ['tren_superior', 'tren_inferior', 'cuerpo_completo'] as const) {
    const session = buildSession({ focus: sessionFocus, intensity: 'moderada', availableMinutes: 60, goals: ['hipertrofia'], experience: 'intermedio', focusGroups: ['core'] })
    assert.ok(works(session, 'core'), `${sessionFocus} lleva core`)
    assert.ok(session.estimatedMinutes <= 60, 'y sigue cabiendo en el tiempo')
  }
})

test('D-123: en un cuerpo completo (el de quien empieza, D-116) también entran los brazos', () => {
  for (const experience of ['principiante', 'intermedio'] as const) {
    const session = buildSession({ focus: 'cuerpo_completo', intensity: 'moderada', availableMinutes: 60, goals: ['hipertrofia'], experience, focusGroups: ['brazos'] })
    assert.ok(works(session, 'brazos'), `${experience}: lleva brazos`)
    assert.ok(works(session, 'piernas'), 'y sigue teniendo piernas')
  }
})

test('D-123: una zona que no es del foco no entra: un día de piernas no lleva pecho', () => {
  const session = buildSession({ focus: 'tren_inferior', intensity: 'moderada', availableMinutes: 60, goals: ['hipertrofia'], experience: 'intermedio', focusGroups: ['pecho'] })
  assert.equal(works(session, 'pecho'), false)
})

test('D-123: el porqué del día lo dice cuando entra algo de su zona', () => {
  // Principiante con la semana de cuerpo completo (D-116): hoy es cuerpo completo.
  for (const [group, words] of [['core', /el core hasta el lunes 21 de junio/], ['brazos', /brazos hasta el lunes 21 de junio/]] as const) {
    const { decision } = setup({ ...PROFILE, experience: 'principiante', focusGoals: [focus([group], { deadline: '2027-06-21' })] })
    const session = decision.primary.session
    assert.equal(session?.focus, 'cuerpo_completo')
    assert.ok(works(session!, group), `${group} entra`)
    const factor = decision.primary.factors.find((item) => item.key === 'focus_goal')
    assert.ok(factor, 'hay factor de enfoque')
    assert.match(factor!.detail, words)
  }
})

// ---------------------------------------------------------------------------
// El chat
// ---------------------------------------------------------------------------

test('D-123: el chat reconoce un enfoque y no lo confunde con un cambio de hoy ni con una pregunta', () => {
  assert.deepEqual(detectFocusRequest('Quiero tener six pack para el verano')?.groups, ['core'])
  assert.deepEqual(detectFocusRequest('este mes me quiero centrar en los brazos')?.horizon, '1_mes')
  assert.ok(detectFocusRequest('quiero ganar pecho'))
  assert.ok(detectFocusRequest('quiero parecer más fuerte'))
  assert.equal(detectFocusRequest('quiero hacer piernas'), null, 'eso es la sesión de hoy')
  assert.equal(detectFocusRequest('hoy quiero centrarme en piernas'), null)
  assert.equal(detectFocusRequest('¿cómo consigo un six pack?'), null, 'una pregunta es una pregunta')
  assert.equal(detectFocusRequest('como consigo un six pack'), null)
  assert.equal(detectFocusRequest('estoy cansado de piernas'), null)
})

/** Un puerto que guarda en memoria el perfil y la memoria del día. */
function port(profile: UserProfile, failSave = false) {
  const disk: AxisMemoryPort & { profile: UserProfile; saved: AxisDayMemory[] } = {
    profile,
    saved: [],
    async save(memory) {
      if (failSave) throw new Error('disco lleno')
      disk.saved.push(memory)
    },
    async addFocusGoal(goal) {
      disk.profile = { ...disk.profile, focusGoals: [...(disk.profile.focusGoals ?? []), goal] }
    },
    async removeFocusGoal(id) {
      disk.profile = { ...disk.profile, focusGoals: (disk.profile.focusGoals ?? []).filter((goal) => goal.id !== id) }
    },
  }
  return disk
}

test('D-123: «quiero un six pack para el verano» se propone, se guarda y se deshace', async () => {
  const { briefing, day } = setup(PROFILE)
  const reply = answerFromBriefing('Quiero tener un six pack para el verano', briefing)
  assert.equal(reply.intent, 'focus_goal')
  assert.match(reply.text, /21 de junio/)
  assert.match(reply.text, /grasa/)
  assert.match(reply.text, /nada de dietas/, 'tiene 15 años')
  assert.equal(reply.proposedEffect?.kind, 'add_focus_goal')

  const action = proposeAction(day, reply)
  assert.ok(action && action.type === 'add_focus_goal')
  if (!action || action.type !== 'add_focus_goal') return
  assert.equal(action.label, 'Guardar enfoque')
  assert.deepEqual(action.goal.groups, ['core'])
  assert.equal(action.goal.deadline, '2027-06-21')
  assert.equal(action.goal.aesthetic, true)

  const disk = port(PROFILE)
  const result = await executeAction(action, day, emptyDayMemory(TODAY, NOW), disk, NOW)
  assert.ok(result.ok)
  assert.deepEqual(disk.profile.focusGoals?.map((goal) => goal.id), [action.goal.id])
  assert.equal(disk.saved.length, 1)
  if (!result.ok) return

  const undone = await undoAction(action.id, result.memory, disk, { workoutStarted: false }, NOW)
  assert.ok(undone.ok)
  assert.deepEqual(disk.profile.focusGoals, [])
})

test('D-123: sin plazo, un mes, y se avisa', () => {
  const { briefing } = setup(PROFILE)
  const reply = answerFromBriefing('quiero centrarme en la espalda', briefing)
  assert.equal(reply.proposedEffect?.kind, 'add_focus_goal')
  assert.match(reply.text, /Lo pongo para un mes/)
  assert.doesNotMatch(reply.text, /grasa/, 'no es estético')
})

test('D-123: con dos enfoques en marcha no propone un tercero', () => {
  const { briefing, day } = setup({ ...PROFILE, focusGoals: [focus(['brazos']), focus(['pecho'], { id: 'p' })] })
  const reply = answerFromBriefing('quiero centrarme en las piernas', briefing)
  assert.equal(reply.proposedEffect ?? null, null)
  assert.match(reply.text, /Ya tienes 2 enfoques/)
  assert.equal(proposeAction(day, reply), null)
})

test('D-123: si no se puede guardar la memoria, el enfoque no se queda a medias', async () => {
  const { briefing, day } = setup(PROFILE)
  const action = proposeAction(day, answerFromBriefing('quiero centrarme en los brazos', briefing))
  assert.ok(action)
  const disk = port(PROFILE, true)
  const result = await executeAction(action!, day, emptyDayMemory(TODAY, NOW), disk, NOW)
  assert.equal(result.ok, false)
  assert.deepEqual(disk.profile.focusGoals ?? [], [])
})

test('D-123: «¿cuáles son mis objetivos?» nombra los enfoques', () => {
  const { briefing } = setup({ ...PROFILE, focusGoals: [focus(['brazos'])] })
  const reply = answerFromBriefing('cuáles son mis objetivos', briefing)
  assert.match(reply.text, /Tu enfoque «Quiero centrarme en brazos»: priorizo brazos hasta el/)
})

test('D-123: AXIS avisa los 3 días siguientes a que termine un enfoque, salvo que ya esté renovado', async () => {
  const { proactiveNote, endedFocusGoal } = await import('./proactive')
  const ended = focus(['brazos'], { startDate: '2026-12-01', deadline: '2027-01-04' })
  const input = { dayKey: TODAY, sessions: [], catalog: [], discomfortsYesterday: [], recoveryRegistered: true }
  const note = proactiveNote({ ...input, profile: { ...PROFILE, focusGoals: [ended] } })
  assert.equal(note?.kind, 'focus_ended')
  assert.match(note!.text, /terminó el lunes 4 de enero: ya no priorizo brazos/)
  assert.match(note!.text, /renuévalo/)
  // Cuatro días después, ya no.
  assert.equal(endedFocusGoal({ ...PROFILE, focusGoals: [focus(['brazos'], { startDate: '2026-12-01', deadline: '2027-01-02' })] }, TODAY), null)
  // Renovado (otro en marcha con sus zonas), tampoco.
  assert.equal(endedFocusGoal({ ...PROFILE, focusGoals: [ended, focus(['brazos', 'core'], { id: 'new' })] }, TODAY), null)
})

test('D-124: en base, solo un poco más de series; el core no se fuerza en cada sesión hasta que le toque', () => {
  assert.equal(volumeFactorFor('core', [], ['brazos'], ['core']), 1.2)
  assert.equal(volumeFactorFor('core', ['core'], [], ['core']), 1.25, 'manda el mayor')
  const arms = focus(['brazos'], { id: 'arms', deadline: '2027-02-20' })
  const abs = focus(['core'], { id: 'abs', deadline: '2027-06-21' })
  const { context, decision } = setup({ ...PROFILE, experience: 'principiante', focusGoals: [abs, arms] })
  assert.ok(context.profile)
  const factor = decision.primary.factors.find((item) => item.key === 'focus_goal')
  assert.ok(factor)
  assert.match(factor!.detail, /brazos hasta el sábado 20 de febrero/)
  assert.match(factor!.detail, /El core lo mantengo de base y paso a priorizarlo desde el domingo 21 de febrero/)
})

test('D-124: al añadir el segundo por el chat, AXIS dice cómo los reparte', () => {
  const arms = focus(['brazos'], { id: 'arms', deadline: '2027-05-01' })
  const { briefing } = setup({ ...PROFILE, focusGoals: [arms] })
  const later = answerFromBriefing('quiero un six pack para el verano', briefing)
  assert.match(later.text, /Como brazos llega antes, primero priorizo eso hasta el sábado 1 de mayo/)
  // A 10 semanas del verano sube, aunque los brazos sigan.
  assert.match(later.text, /El core lo mantengo de base.*desde el lunes 12 de abril/)
  // Uno antes que los brazos: los brazos a base solo hasta 10 semanas antes de su fecha.
  const sooner3 = answerFromBriefing('quiero centrarme en el pecho en 3 meses', briefing)
  assert.match(sooner3.text, /Brazos pasa a base hasta el sábado 20 de febrero/)
  // Los dos cerca: a la vez.
  const { briefing: near } = setup({ ...PROFILE, focusGoals: [focus(['brazos'], { id: 'arms', deadline: '2027-03-06' })] })
  assert.match(answerFromBriefing('este mes me quiero centrar en el pecho', near).text, /trabajo los dos a la vez/)
  const sooner = answerFromBriefing('este mes me quiero centrar en el pecho', briefing)
  assert.match(sooner.text, /Este llega antes, así que va primero/)
  assert.match(sooner.text, /Brazos pasa a base hasta el/)
})
