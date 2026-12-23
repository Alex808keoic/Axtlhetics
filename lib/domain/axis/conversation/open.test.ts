/** Lo que el motor no sabe lo contesta la IA (D-140). */

import assert from 'node:assert/strict'
import test from 'node:test'

import { buildBriefing } from '../briefing'
import { buildAxisContext } from '../context'
import { decide } from '../engine'
import { aiSystemPrompt, type AxisAiTransportRequest } from './ai'
import { answerFromBriefing } from './deterministic'
import { createAxisConversation } from './index'

const NOW = new Date(2026, 11, 22, 17, 0)
const ISO = NOW.toISOString()
const context = buildAxisContext({
  profile: {
    id: 'primary', name: 'Pepe', age: 15, heightCm: 172, weightKg: 62, goals: ['hipertrofia'], experience: 'intermedio',
    availableWeekdays: [1, 2, 4, 5, 6], typicalSessionMinutes: 60, createdAt: ISO, updatedAt: ISO,
  },
  recoveryInputs: { dayKey: '2026-12-22', sleepHours: 7, energy: 3, muscleFatigue: 3, stress: 2, hydrationGlasses: 5, updatedAt: ISO },
  recentSessions: [],
  activities: [],
  now: NOW,
})
const briefing = buildBriefing(context, decide(context), [])

function ai(replies: string[]) {
  const sent: AxisAiTransportRequest[] = []
  const conversation = createAxisConversation({
    transport: {
      isConfigured: () => true,
      async send(request) {
        sent.push(request)
        const text = replies.shift()
        if (text === undefined) throw new Error('sin respuesta preparada')
        return { text }
      },
    },
  })
  return { sent, conversation }
}

const OPEN = [
  '¿Cuál es la capital de Francia?', '¿Quién ganó el partido de ayer?', '¿Qué tiempo hace hoy?', '¿Cuánto es 15 por 3?',
  'cuéntame un chiste', '¿qué película me recomiendas para hoy?', '¿qué significa carpe diem?', 'ayúdame con los deberes de matemáticas',
]

test('lo que no es de entrenar va a la IA, sin reescribirlo antes', async () => {
  for (const question of OPEN) {
    const { sent, conversation } = ai(['Te cuento.'])
    const result = await conversation.ask(question, briefing)
    assert.equal(result.text, 'Te cuento.', question)
    assert.equal(sent.length, 1, question)
    assert.match(sent[0].system, /AHORA TE PREGUNTA OTRA COSA/, question)
    assert.equal(sent[0].domain.text, '', question)
  }
})

test('lo de entrenar sigue siendo del motor aunque toque un tema de fuera', () => {
  for (const [question, intent] of [
    ['¿qué toca hoy?', 'today'], ['¿qué significa mi recuperación?', 'recovery'], ['¿cómo va mi carga?', 'load'],
    ['me duele la rodilla, ¿quién es bueno para eso?', 'medical'], ['¿qué opinas de la política?', 'out_of_scope'],
  ] as const) assert.equal(answerFromBriefing(question, briefing).intent, intent, question)
})

test('una opinión de deporte, una receta o un ejercicio fuera del catálogo los contesta la IA', async () => {
  for (const question of ['¿qué te parece el fútbol?', 'dime una receta con huevo', '¿cómo hago el press banca?']) {
    const { sent, conversation } = ai(['Te cuento.'])
    assert.equal((await conversation.ask(question, briefing)).text, 'Te cuento.', question)
    assert.match(sent[0].system, /AHORA TE HACE UNA PREGUNTA GENERAL/, question)
  }
})

test('«¿y por qué?» sigue el tema de la IA, no el de su sesión', () => {
  for (const question of ['¿y por qué?', '¿y eso?', '¿por qué?']) {
    assert.equal(answerFromBriefing(question, briefing, { lastIntent: 'open' }).intent, 'open', question)
    assert.equal(answerFromBriefing(question, briefing, { lastIntent: 'general' }).intent, 'general', question)
  }
  assert.equal(answerFromBriefing('¿y por qué?', briefing, { lastIntent: 'today' }).intent, 'why')
})

test('una pregunta que nadie entiende se contesta como pregunta', async () => {
  const { sent, conversation } = ai(['NO_ENTIENDO', 'No lo sé seguro, ¿a qué te refieres?'])
  const result = await conversation.ask('¿blablabla plof?', briefing)
  assert.equal(result.text, 'No lo sé seguro, ¿a qué te refieres?')
  assert.match(sent[1].system, /AHORA TE PREGUNTA OTRA COSA/)
})

test('las cifras de fuera valen; las suyas y las de salud, no', async () => {
  const ask = async (reply: string) => (await ai([reply, reply]).conversation.ask('cuéntame un dato curioso', briefing)).rejectedReason
  for (const reply of ['La torre Eiffel es de 1889 y mide 330 metros.', 'Son 45.', 'La Tierra tiene 4500 millones de años.']) assert.equal(await ask(reply), null, reply)
  for (const reply of ['Llegas con 82 de recuperación.', 'Come 1200 kcal al día.', 'Toma 500 mg.', 'Tu récord es 47.', 'Haz 200 repeticiones.', 'Lo normal son 95g de proteína.']) {
    assert.equal(await ask(reply), 'invented_number', reply)
  }
})

test('si la puerta descarta la respuesta, un segundo intento que dice qué fallaba', async () => {
  const { sent, conversation } = ai(['Come 1200 kcal.', 'Come variado y sin saltarte comidas.'])
  const result = await conversation.ask('¿Qué como antes de entrenar?', briefing)
  assert.equal(result.text, 'Come variado y sin saltarte comidas.')
  assert.equal(result.usedFallback, false)
  assert.equal(result.rejectedReason, 'invented_number', 'el descarte se apunta')
  assert.match(sent[1].system, /CORRECCIÓN\. .*sin esa cifra/)

  // Dos como mucho, y el segundo pasa por la misma puerta.
  const stubborn = ai(['Come 1200 kcal.', 'Come 1300 kcal.', 'No debería pedirse.'])
  const failed = await stubborn.conversation.ask('¿Qué como antes de entrenar?', briefing)
  assert.equal(stubborn.sent.length, 2)
  assert.equal(failed.usedFallback, true)
})

test('si el motor ha leído otra cosa, la IA puede dejar su respuesta; en datos y cambios, nunca', () => {
  for (const intent of ['today', 'exercise', 'why'] as const) assert.match(aiSystemPrompt(intent), /Única excepción/, intent)
  for (const intent of ['recovery', 'week', 'load', 'last_session', 'change'] as const) assert.doesNotMatch(aiSystemPrompt(intent), /Única excepción/, intent)
})

test('sin IA, se dice; no se contesta otra cosa', async () => {
  const result = await createAxisConversation({ aiEndpoint: null }).ask('¿Qué tiempo hace hoy?', briefing)
  assert.match(result.text, /^Eso ahora mismo no te lo sé decir/)
})
