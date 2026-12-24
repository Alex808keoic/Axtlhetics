/** Las fichas (D-152): salen las del tema, caben y ninguna haría descartar la respuesta. */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { AxisBriefing } from '../briefing'
import { createAxisConversation } from '../conversation'
import { detectGeneral } from '../conversation/general'
import { normalizeQuestion } from '../conversation/intents'
import type { AxisAiRequest } from '../conversation/ai'
import { AXIS_PERSONALITY } from '../personality'
import { cardsFor, describeCards, KNOWLEDGE_CARDS, MAX_CARDS } from './cards'

const ids = (question: string, age = 15) => cardsFor(normalizeQuestion(question), age).map((card) => card.id)
const briefing = {
  profile: { name: 'Marta', age: 15, goals: ['hipertrofia'], experience: 'principiante', availableWeekdays: [0, 2, 4] },
  proposal: null, recovery: { known: false }, activitiesToday: [], activitiesTomorrow: [], upcomingDatedActivities: [], equipment: [],
} as unknown as AxisBriefing

/** Una pregunta de cada tema, como la escribiría una persona. */
const QUESTIONS: Record<string, string> = {
  crecimiento: '¿Las pesas frenan el crecimiento?', 'creatina-menor': '¿Me conviene la creatina?', 'creatina-adulto': '¿Me conviene la creatina?', cafeina: '¿Es malo tomar una bebida energética?',
  'proteina-polvo': '¿Sirven los batidos?', 'comer-antes': '¿Qué como antes de un partido?', 'comer-despues': '¿Qué como después de entrenar?', 'zona-que-no-crece': 'No me crecen los brazos, ¿qué hago?', 'ganar-musculo': '¿Cómo gano músculo?',
  estancado: '¿Por qué no progreso?', 'al-fallo': '¿Es bueno llegar al fallo?', fuerza: '¿Cómo gano fuerza?', 'series-descanso': '¿Cuánto debo descansar entre series?', saltar: '¿Cómo salto más?',
  velocidad: '¿Cómo mejoro mi velocidad?', aguante: '¿Cómo mejoro mi resistencia?', 'dia-partido': '¿Es malo estar nervioso en un partido?', 'tecnica-dominada': '¿Cómo consigo mi primera dominada?',
  'tecnica-flexion': '¿Cómo mejoro las flexiones?', 'tecnica-sentadilla': '¿Es malo levantar los talones en la sentadilla?', 'tecnica-bisagra': '¿Cómo mejoro el peso muerto?', 'tecnica-remo': '¿Cómo mejoro el remo?',
  abdominales: '¿Es bueno hacer abdominales cada día?', respirar: '¿Cómo respiro al hacer fuerza?', calentar: '¿Cómo caliento bien?', estirar: '¿Estirar sirve de algo?', agujetas: '¿Es malo entrenar con agujetas?',
  dormir: '¿Es bueno entrenar con sueño?', 'cuando-entrenar': '¿Es mejor entrenar por la mañana?', constancia: '¿Cómo consigo ser constante?',
}

test('cada tema tiene su ficha, y nunca van más de dos', () => {
  assert.deepEqual(Object.keys(QUESTIONS).sort(), KNOWLEDGE_CARDS.map((card) => card.id).sort())
  for (const [id, question] of Object.entries(QUESTIONS)) {
    const found = ids(question, id === 'creatina-adulto' ? 30 : 15)
    assert.ok(found.includes(id), `${question} → ${found}`)
    assert.ok(found.length <= MAX_CARDS)
  }
})

test('lo que no es del tema no lleva ficha', () => {
  for (const question of ['¿Quién ganó la liga?', 'hola', 'gracias', '¿Cuál es la capital de Francia?']) assert.deepEqual(ids(question), [], question)
  assert.equal(describeCards('hola', 15), '')
})

test('la creatina, según la edad; sin edad, como un menor', () => {
  assert.deepEqual(ids('¿tomo creatina?', 15), ['creatina-menor'])
  assert.deepEqual(ids('¿tomo creatina?', 25), ['creatina-adulto'])
  assert.deepEqual(cardsFor('tomo creatina', null).map((card) => card.id), ['creatina-menor'])
})

test('sin cifras, sin palabras vetadas y cortas', () => {
  for (const { id, text } of KNOWLEDGE_CARDS) {
    const plain = text.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
    assert.doesNotMatch(text, /\d/, id)
    assert.doesNotMatch(text, /[!¡]/, id)
    for (const term of [...AXIS_PERSONALITY.forbiddenMedicalTerms, 'dolor']) assert.ok(!plain.includes(term), `${id}: ${term}`)
    assert.ok(text.length <= 420, `${id}: ${text.length}`)
  }
})

test('una respuesta copiada de la ficha pasa la puerta, y la ficha llega al modelo', async () => {
  for (const { id, text } of KNOWLEDGE_CARDS) {
    const question = QUESTIONS[id]
    const age = id === 'creatina-adulto' ? 30 : 15
    const sent: AxisAiRequest[] = []
    const conversation = createAxisConversation({
      transport: { isConfigured: () => true, send: async (request) => { sent.push(request as AxisAiRequest); return { text, action: null, followUps: [] } } },
    })
    const result = await conversation.ask(question, { ...briefing, profile: { ...briefing.profile!, age } })
    assert.equal(result.rejectedReason ?? null, null, `${id}: ${result.rejectedReason}`)
    assert.ok(sent.some((request) => request.system.includes(text)), `${id} (${result.intent}): la ficha no viajó`)
    assert.ok(sent.every((request) => request.system.length < 7000), `${id}: ${Math.max(...sent.map((request) => request.system.length))}`)
  }
})

test('preguntas de entrenamiento que antes no entendía van a la IA; las del plan de hoy, no', () => {
  for (const question of ['¿Cómo salto más?', '¿Las pesas frenan el crecimiento?', '¿Cómo respiro al hacer fuerza?', '¿Cómo caliento bien?', '¿Por qué no progreso?', '¿Por qué me has puesto más series de pecho?', '¿Qué has aprendido de mí?']) {
    assert.equal(detectGeneral(question), 'knowledge', question)
  }
  for (const question of ['¿Qué toca hoy?', '¿Por qué hoy no toca pierna?', 'cambia la sesión de hoy']) assert.equal(detectGeneral(question), null, question)
})
