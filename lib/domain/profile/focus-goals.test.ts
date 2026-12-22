/**
 * Tus enfoques (D-123): plazos, cuándo están en marcha, forma guardada y la
 * lectura de lo que escribe el usuario (modelo o, sin él, el dispositivo).
 */

import assert from 'node:assert/strict'
import test from 'node:test'

import { parseProxyRequest } from '../../ai/provider-contract'
import { MUSCLE_GROUP_LABELS } from '../workouts/types'
import {
  activeFocusGoals,
  canAddFocusGoal,
  clampDeadline,
  deadlineFor,
  FOCUS_GROUP_ORDER,
  focusDaysLeft,
  focusGroupsOf,
  isFocusGoal,
  nextSummer,
  normalizeFocusDraft,
  type FocusGoal,
} from './focus-goals'
import {
  aestheticNote,
  buildFocusReadingRequest,
  createFocusReader,
  describeFocusReading,
  detectFocusReading,
  readFocusReply,
} from './focus-reading'
import { isUserProfile, type UserProfile } from './types'

const TODAY = '2026-12-20'

function goal(patch: Partial<FocusGoal> = {}): FocusGoal {
  return {
    id: 'f1',
    text: 'Quiero un six pack para el verano',
    groups: ['core'],
    aesthetic: true,
    horizon: 'verano',
    startDate: TODAY,
    deadline: '2027-06-21',
    createdAt: '2026-12-20T10:00:00.000Z',
    ...patch,
  }
}

test('D-123: los siete grupos del enfoque son los del catálogo', () => {
  assert.deepEqual([...FOCUS_GROUP_ORDER].sort(), Object.keys(MUSCLE_GROUP_LABELS).sort())
})

test('D-123: cada plazo, en su fecha', () => {
  assert.equal(deadlineFor('1_mes', TODAY), '2027-01-20')
  assert.equal(deadlineFor('2_meses', TODAY), '2027-02-20')
  assert.equal(deadlineFor('3_meses', TODAY), '2027-03-20')
  assert.equal(deadlineFor('6_meses', TODAY), '2027-06-20')
  assert.equal(deadlineFor('1_ano', TODAY), '2027-12-20')
  assert.equal(deadlineFor('verano', TODAY), '2027-06-21')
  assert.equal(deadlineFor('fecha', TODAY, '2027-04-01'), '2027-04-01')
})

test('D-123: el verano es el próximo 21 de junio, y si falta menos de dos semanas, el del año siguiente', () => {
  assert.equal(nextSummer('2027-03-01'), '2027-06-21')
  assert.equal(nextSummer('2027-06-10'), '2028-06-21')
  assert.equal(nextSummer('2027-07-15'), '2028-06-21')
})

test('D-123: una fecha a mano queda entre dos semanas y dos años', () => {
  assert.equal(clampDeadline('2026-12-25', TODAY), '2027-01-03')
  assert.equal(clampDeadline('2030-01-01', TODAY), '2028-12-19')
  assert.equal(clampDeadline('2027-02-01', TODAY), '2027-02-01')
})

test('D-123: en marcha hasta el último día, incluido; después ya no cuenta', () => {
  const g = goal({ deadline: '2027-01-20' })
  assert.deepEqual(activeFocusGoals([g], '2027-01-20'), [g])
  assert.deepEqual(activeFocusGoals([g], '2027-01-21'), [])
  assert.equal(focusDaysLeft(g, '2027-01-20'), 1)
  assert.equal(focusDaysLeft(g, '2027-01-25'), 0)
})

test('D-123: las zonas de los enfoques en marcha, sin repetir; como mucho dos enfoques', () => {
  const a = goal({ id: 'a', groups: ['brazos', 'core'] })
  const b = goal({ id: 'b', groups: ['core', 'pecho'] })
  const ended = goal({ id: 'c', groups: ['piernas'], deadline: '2026-12-01', startDate: '2026-11-01' })
  assert.deepEqual(focusGroupsOf([a, b, ended], TODAY), ['pecho', 'brazos', 'core'])
  assert.equal(canAddFocusGoal([a], TODAY), true)
  assert.equal(canAddFocusGoal([a, b], TODAY), false)
  // Uno terminado deja hueco.
  assert.equal(canAddFocusGoal([a, ended], TODAY), true)
})

test('D-123: el borrador se normaliza: texto recortado, zonas conocidas en orden y como mucho tres', () => {
  const draft = normalizeFocusDraft(
    { text: '  brazos y más  ', groups: ['core', 'brazos', 'pecho', 'piernas'], aesthetic: false, horizon: '1_mes', deadline: '1999-01-01' },
    TODAY,
  )
  assert.equal(draft.text, 'brazos y más')
  assert.deepEqual(draft.groups, ['pecho', 'brazos', 'core'])
  // Con un plazo de los de un toque, la fecha la pone el plazo, no la que llegue.
  assert.equal(draft.deadline, '2027-01-20')
})

test('D-123: un perfil con enfoques se valida; con uno mal formado, no', () => {
  const profile: UserProfile = {
    id: 'primary',
    name: 'Prueba',
    age: 15,
    heightCm: 161,
    weightKg: 40,
    goals: ['hipertrofia'],
    experience: 'principiante',
    availableWeekdays: [1, 4, 5],
    typicalSessionMinutes: 45,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  }
  assert.ok(isUserProfile(profile), 'sin enfoques, como los perfiles anteriores')
  assert.ok(isUserProfile({ ...profile, focusGoals: [goal()] }))
  assert.ok(isFocusGoal(goal()))
  assert.equal(isFocusGoal(goal({ groups: [] })), false)
  assert.equal(isFocusGoal({ ...goal(), groups: ['abdominales'] }), false)
  assert.equal(isFocusGoal(goal({ deadline: '2026-01-01' })), false, 'acaba antes de empezar')
  assert.equal(isUserProfile({ ...profile, focusGoals: [{ ...goal(), horizon: 'siempre' }] }), false)
})

// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------

test('D-123: la petición cumple el contrato de la ruta y solo lleva el texto', () => {
  const request = buildFocusReadingRequest('  quiero un six pack para el verano  ')
  assert.ok(parseProxyRequest(request))
  assert.equal(request.question, 'quiero un six pack para el verano')
  assert.deepEqual(request.briefing, {})
  assert.equal(request.domain.intent, 'focus_goal')
})

test('D-123: de la respuesta del modelo solo se aceptan identificadores conocidos', () => {
  assert.deepEqual(readFocusReply({ action: { groups: ['abdominales', 'core', 'brazos'], aesthetic: true, horizon: 'verano' } }), {
    groups: ['brazos', 'core'],
    aesthetic: true,
    horizon: 'verano',
    source: 'model',
  })
  assert.equal(readFocusReply({ action: { groups: ['core'], horizon: null } })?.horizon, undefined, 'sin aesthetic no vale')
  assert.equal(readFocusReply({ action: { groups: ['core'], aesthetic: false, horizon: 'siempre' } })?.horizon, null)
  assert.equal(readFocusReply({ text: 'ok' }), null)
  assert.equal(
    readFocusReply({ action: { groups: ['pecho', 'espalda', 'hombros', 'brazos'], aesthetic: false, horizon: null } })?.groups.length,
    3,
  )
})

test('D-123: sin modelo, la lista de palabras entiende lo habitual', () => {
  assert.deepEqual(detectFocusReading('Quiero tener un six pack para el verano'), { groups: ['core'], aesthetic: true, horizon: 'verano', source: 'local' })
  assert.deepEqual(detectFocusReading('Este mes me quiero enfocar más en los brazos'), { groups: ['brazos'], aesthetic: false, horizon: '1_mes', source: 'local' })
  assert.deepEqual(detectFocusReading('quiero definir los abdominales en 3 meses').groups, ['core'])
  assert.equal(detectFocusReading('quiero definir los abdominales en 3 meses').horizon, '3_meses')
  assert.deepEqual(detectFocusReading('quiero parecer más fuerte').groups, ['pecho', 'espalda', 'hombros'])
  assert.equal(detectFocusReading('quiero parecer más fuerte').aesthetic, true)
  assert.deepEqual(detectFocusReading('ganar glúteo y pierna el año que viene').groups, ['piernas', 'gluteos'])
  assert.equal(detectFocusReading('ganar glúteo y pierna el año que viene').horizon, '1_ano')
  assert.deepEqual(detectFocusReading('saltar más alto').groups, ['piernas'])
  assert.deepEqual(detectFocusReading('estar bien').groups, [])
})

const reply = (body: unknown, status = 200) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

test('D-123: el lector usa el modelo y, si falla o no entiende nada, el dispositivo', async () => {
  const model = createFocusReader('/api', reply({ action: { groups: ['espalda'], aesthetic: false, horizon: null } }))
  assert.deepEqual(await model('quiero la espalda en V para el verano'), { groups: ['espalda'], aesthetic: false, horizon: 'verano', source: 'model' })

  const down = createFocusReader('/api', reply({ error: 'X' }, 502))
  assert.equal((await down('quiero brazos')).source, 'local')

  const offline = createFocusReader('/api', (async () => {
    throw new TypeError('sin red')
  }) as unknown as typeof fetch)
  assert.deepEqual((await offline('six pack')).groups, ['core'])

  // Un modelo que no ve zona donde la lista sí, no deja el texto sin leer.
  const blind = createFocusReader('/api', reply({ action: { groups: [], aesthetic: false, horizon: null } }))
  assert.deepEqual(await blind('quiero brazos'), { groups: ['brazos'], aesthetic: false, horizon: null, source: 'local' })
})

test('D-123: lo estético se dice con sinceridad y, a un menor, sin dietas', () => {
  const minor = aestheticNote(['core'], 15)
  assert.match(minor, /grasa/)
  assert.match(minor, /nada de dietas/)
  assert.doesNotMatch(minor, /d[eé]ficit|kcal|calor/i)
  const adult = aestheticNote(['brazos'], 30)
  assert.match(adult, /definido/)
  assert.doesNotMatch(adult, /dietas/)

  assert.equal(describeFocusReading({ groups: ['core'], aesthetic: false }, 15).length, 1)
  assert.equal(describeFocusReading({ groups: ['core'], aesthetic: true }, 15).length, 2)
  assert.match(describeFocusReading({ groups: [], aesthetic: true }, 15)[0], /Elige tú/)
})

test('D-123: renovar repite el plazo desde hoy; con fecha a mano, la misma duración', async () => {
  const { renewedFocusDraft } = await import('./focus-goals')
  assert.equal(renewedFocusDraft(goal({ horizon: '2_meses' }), '2027-03-01').deadline, '2027-05-01')
  assert.equal(renewedFocusDraft(goal({ horizon: 'verano' }), '2027-06-22').deadline, '2028-06-21')
  const custom = goal({ horizon: 'fecha', startDate: '2027-01-01', deadline: '2027-01-31' })
  assert.equal(renewedFocusDraft(custom, '2027-02-01').deadline, '2027-03-03')
})

// ---------------------------------------------------------------------------
// El plan (D-124)
// ---------------------------------------------------------------------------

test('D-124: brazos en 2 meses y abdominales para el verano: primero brazos, el core de base hasta que acaben', async () => {
  const { focusPlan, focusPriority } = await import('./focus-goals')
  const arms = goal({ id: 'arms', groups: ['brazos'], horizon: '2_meses', deadline: '2027-02-20', aesthetic: false })
  const abs = goal({ id: 'abs', groups: ['core'] })
  const now = focusPlan([abs, arms], TODAY)
  assert.deepEqual(now.map((item) => [item.goal.id, item.phase, item.priorityFrom]), [
    ['arms', 'principal', TODAY],
    ['abs', 'base', '2027-02-21'],
  ])
  assert.deepEqual(focusPriority([abs, arms], TODAY), { principal: ['brazos'], base: ['core'] })
  // Acabados los brazos, el core pasa a principal.
  assert.deepEqual(focusPriority([abs, arms], '2027-02-21'), { principal: ['core'], base: [] })
})

test('D-124: el lejano pasa a principal a 10 semanas de su fecha aunque el otro siga', async () => {
  const { focusPlan } = await import('./focus-goals')
  const arms = goal({ id: 'arms', groups: ['brazos'], horizon: '6_meses', deadline: '2027-06-20' })
  const abs = goal({ id: 'abs', groups: ['core'], deadline: '2027-08-10', horizon: 'fecha' })
  assert.equal(focusPlan([arms, abs], TODAY).find((item) => item.goal.id === 'abs')?.priorityFrom, '2027-06-01')
  // A 10 semanas, los dos a la vez.
  assert.deepEqual(focusPlan([arms, abs], '2027-06-01').map((item) => item.phase), ['principal', 'principal'])
  // Si el primero acaba antes de esas 10 semanas, el segundo sube al día siguiente.
  const far = goal({ id: 'far', groups: ['core'], deadline: '2027-08-31', horizon: 'fecha' })
  assert.equal(focusPlan([arms, far], TODAY).find((item) => item.goal.id === 'far')?.priorityFrom, '2027-06-21')
  // Con la misma fecha, los dos desde ya.
  const same = goal({ id: 'chest', groups: ['pecho'], deadline: '2027-06-20' })
  assert.deepEqual(focusPlan([arms, same], TODAY).map((item) => item.phase), ['principal', 'principal'])
})

test('D-127: con señal de crisis el enfoque no sale del dispositivo, se avisa y se lee aquí', async () => {
  let calls = 0
  const read = createFocusReader('/api', (async () => {
    calls += 1
    return new Response(JSON.stringify({ text: 'ok', action: { groups: ['espalda'], aesthetic: false, horizon: null } }))
  }) as unknown as typeof fetch)
  const reading = await read('quiero brazos más fuertes porque soy una carga para todos')
  assert.equal(calls, 0)
  assert.equal(reading.crisis, true)
  assert.equal(reading.source, 'local')
  const normal = await read('quiero una espalda más fuerte')
  assert.equal(calls, 1)
  assert.equal(normal.crisis, undefined)
})
