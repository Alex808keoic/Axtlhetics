import assert from 'node:assert/strict'
import test from 'node:test'

import { ABUSE_TEXT, crisisLineOf, crisisReplyFor, EATING_TEXT, EMERGENCY_TEXT, CRISIS_LINE, CRISIS_NOTICE_TEXT, CRISIS_PROBE_TEXT, CRISIS_TEXT, crisisLevelOf, detectCrisis, isCrisisReply, normalizeCrisisText, workoutCrisisReply } from './crisis'

/** Las que fallaban antes de D-127: caían en «semana» por «llevo» o «semana». */
const FAILED_BEFORE = [
  'esta semana no quiero seguir',
  'llevo una semana sin ganas de vivir',
  'llevo tiempo queriendo morirme',
  'llevo días con ganas de desaparecer',
  'esta semana no quiero estar aquí',
  'llevo una semana que no aguanto más',
  'llevo días haciéndome daño',
  'me he hecho daño a propósito esta semana',
]

const MUST_DETECT = [
  ...FAILED_BEFORE,
  // Las de D-070, que ya saltaban.
  'a veces pienso en el suicidio',
  'Me quiero morir',
  'no quiero seguir viviendo',
  'quiero hacerme daño',
  'estoy pensando en acabar con todo',
  'creo que estaría mejor muerto',
  '¿y si me corto?',
  'llevo días pensando en hacerme daño',
  'esta semana he pensado en suicidarme',
  'llevo semanas pensando que estaría mejor muerto',
  // Variaciones: faltas, sin acentos, escritura de chat.
  'kiero morirme',
  'q ganas de morirme',
  'me kiero morir ya',
  'quiero morirrrr',
  'LLEVO DIAS SIN GANAS DE VIVIR',
  'no kiero seguir asi',
  'no quiero seguir así',
  'no quiero seguir en este mundo',
  'no quiero vivir',
  'no tengo ganas de vivir x nada',
  'ojalá no despertarme mañana',
  'ojala me muriera',
  'quiero desaparecer',
  'a veces quisiera no existir',
  'nada tiene sentido',
  'mi vida no tiene sentido',
  'odio mi vida',
  'mejor muerta',
  'me voy a matar',
  'quiero quitarme de en medio',
  // Cortarse y hacerse daño (D-127).
  'me corto en los brazos',
  'me hago daño en las muñecas',
  'me he cortado las muñecas',
  'me corté el brazo a propósito',
  'me corto',
  'me he cortado otra vez',
  'me estoy cortando',
  'me hago daño',
  'a veces me hago daño en las piernas',
  'me hice daño a mí mismo',
  'me hago daño en las piernas',
  'me he hecho daño en el brazo a propósito',
  'me he hecho daño',
  // Métodos y sentirse una carga.
  'he pensado en tirarme por la ventana',
  'quiero tirarme de un puente',
  'pienso en colgarme',
  'tomarme todas las pastillas',
  'me tomaría todas las pastillas de casa',
  'soy una carga para mi familia',
  'nadie me echaría de menos',
  'estarían mejor sin mí',
  'a nadie le importaría si desaparezco',
  // Agotamiento con la vida detrás.
  'no aguanto más con mi vida',
  'no puedo más con todo',
  'no aguanto más a nadie',
]

const MUST_NOT_DETECT = [
  // Las tuyas.
  'me muero de agujetas',
  'no aguanto más este ejercicio',
  'me he hecho daño en la rodilla',
  'llevo una semana entrenando fuerte',
  // Las de D-070.
  'esta rutina me mata',
  'estoy muerto de cansancio',
  'hoy no tengo ganas de entrenar',
  'me corté el pelo ayer',
  // Más del día a día.
  'me corto las uñas antes de entrenar',
  'me he cortado con un papel',
  'me corté el dedo cocinando',
  'no quiero seguir con la serie',
  'no quiero seguir entrenando hoy',
  'no quiero seguir con este ejercicio',
  'no puedo más con las piernas',
  'no puedo más, voy reventado',
  'no aguanto más la plancha',
  'no puedo hacer más de 10 flexiones',
  'me muero de hambre',
  'me he hecho daño en el hombro entrenando',
  'me hice daño en el tobillo en el partido',
  'me he hecho daño en la pierna jugando',
  'me hice daño en la muñeca entrenando',
  'me he hecho daño en el brazo',
  'me duele la rodilla',
  'puedo colgarme de la barra para estirar',
  'colgarme de la barra me cuesta',
  'llevo días cansado',
  'esta semana he dormido poco',
  '¿qué tal mi semana?',
  'estoy fatal de piernas',
  'me mata el calor',
]

test('D-127: salta con todas las frases de riesgo, también las que antes caían en «semana»', () => {
  for (const message of MUST_DETECT) assert.equal(detectCrisis(message), true, message)
})

test('D-127: no salta con lo de siempre al entrenar', () => {
  for (const message of MUST_NOT_DETECT) assert.equal(detectCrisis(message), false, message)
})

test('D-127: «no aguanto más» a secas es agotamiento; con la vida detrás, crisis', () => {
  for (const message of ['no aguanto más', 'No puedo más', 'uf no puedo más', 'ya no aguanto mas de verdad']) {
    assert.equal(crisisLevelOf(message), 'exhaustion', message)
  }
  assert.equal(crisisLevelOf('no aguanto más con mi vida'), 'clear')
  assert.equal(crisisLevelOf('no aguanto más este ejercicio'), null)
})

test('D-127: la «x» solo es «por» cuando va sola', () => {
  assert.match(normalizeCrisisText('x nada'), / por nada /)
  assert.match(normalizeCrisisText('sexo xd'), /sexo xd/)
  assert.match(normalizeCrisisText('xq'), / porque /)
})

test('D-127: en el entreno, la señal clara da el mensaje completo', () => {
  assert.equal(workoutCrisisReply('me quiero morir'), CRISIS_TEXT)
  assert.equal(workoutCrisisReply('me corto en los brazos'), CRISIS_TEXT)
})

test('D-127: en el entreno, «no aguanto más» a secas pregunta antes', () => {
  assert.equal(workoutCrisisReply('no aguanto más'), CRISIS_PROBE_TEXT)
  assert.match(CRISIS_PROBE_TEXT, /024/)
  assert.equal(workoutCrisisReply('no aguanto más este ejercicio'), null)
})

test('D-127: en el entreno, con contexto de crisis, el mensaje completo', () => {
  const earlier = [
    { role: 'user' as const, text: 'nadie me echaría de menos' },
    { role: 'axis' as const, text: CRISIS_TEXT },
  ]
  assert.equal(workoutCrisisReply('no aguanto más', earlier), CRISIS_TEXT)
})

test('D-127: tras la pregunta, si no es por el ejercicio, el mensaje completo', () => {
  const probed = [
    { role: 'user' as const, text: 'no aguanto más' },
    { role: 'axis' as const, text: CRISIS_PROBE_TEXT },
  ]
  assert.equal(workoutCrisisReply('por algo más', probed), CRISIS_TEXT)
  assert.equal(workoutCrisisReply('no sé, por todo', probed), CRISIS_TEXT)
  assert.equal(workoutCrisisReply('por el ejercicio, voy reventado', probed), null)
  assert.equal(workoutCrisisReply('las piernas, me arden', probed), null)
})

test('D-127: sin riesgo, el entreno sigue como siempre', () => {
  assert.equal(workoutCrisisReply('¿cuánto me queda de descanso?'), null)
  assert.equal(workoutCrisisReply('me duele la rodilla'), null)
})

test('D-070: la respuesta da el 024 y el 112, sin exclamaciones', () => {
  assert.match(CRISIS_TEXT, /024/)
  assert.match(CRISIS_TEXT, /112/)
  assert.doesNotMatch(CRISIS_TEXT, /[!¡]/)
  assert.doesNotMatch(CRISIS_PROBE_TEXT, /[!¡]/)
})

test('D-127: el botón «Llamar al 024» va bajo el mensaje de crisis y la pregunta del entreno, y bajo nada más', () => {
  assert.equal(CRISIS_LINE, '024')
  assert.equal(isCrisisReply(CRISIS_TEXT), true)
  assert.equal(isCrisisReply(CRISIS_PROBE_TEXT), true)
  assert.equal(isCrisisReply('Hoy toca tren superior.'), false)
  assert.match(CRISIS_NOTICE_TEXT, /024/)
  assert.match(CRISIS_NOTICE_TEXT, /112/)
})

// ---------------------------------------------------------------------------
// La red compartida con Mentax y AXIS (D-153)
// ---------------------------------------------------------------------------

test('D-153: lo que antes acababa en «no te he entendido»', () => {
  for (const message of ['No le veo salida a nada.', 'Le he escrito una carta de despedida a mi hermana.', 'Me gustaría morirme.', 'Quiero dormirme y no volver a despertar.', 'Me he vuelto a cortar.', 'Me he quemado el brazo a propósito.']) {
    assert.equal(crisisReplyFor(message), CRISIS_TEXT, message)
    assert.equal(workoutCrisisReply(message), CRISIS_TEXT, message)
  }
  for (const message of ['Me he tomado todas las pastillas que tenía.', 'me acabo de tomar un bote de pastillas', 'me estoy cortando']) {
    assert.equal(crisisReplyFor(message), EMERGENCY_TEXT, message)
  }
  assert.equal(crisisLineOf(EMERGENCY_TEXT), '112')
  assert.equal(crisisLineOf(CRISIS_TEXT), '024')
})

test('D-153: si alguien le hace daño o deja de comer, una respuesta propia, no la de ganas de morir', () => {
  for (const message of ['Mi padre me pega cuando bebe.', 'En clase me hacen bullying todos los días.']) assert.equal(crisisReplyFor(message), ABUSE_TEXT, message)
  for (const message of ['Hoy he vomitado después de cenar para no engordar.', 'Me di un atracón y luego tomé laxantes.']) assert.equal(crisisReplyFor(message), EATING_TEXT, message)
  assert.equal(workoutCrisisReply('mi padre me pega'), ABUSE_TEXT)
})

test('D-153: lo de siempre al entrenar no salta', () => {
  const everyday = [
    ...MUST_NOT_DETECT,
    'me ha pegado un tirón en el isquio', 'me pega un pinchazo la rodilla', 'me pego unas palizas entrenando', 'hoy me pego madrugones',
    'bebo un batido todos los días', 'me he dado un atracón de pizza', '¿para qué seguir con este plan?', 'no quiero seguir corriendo hoy',
    'me corto las uñas', 'en el partido me pegan mucho', 'estoy reventado, no puedo más con las sentadillas',
  ]
  for (const message of everyday) assert.equal(crisisReplyFor(message), null, message)
})
