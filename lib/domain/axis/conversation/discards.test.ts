/** El registro de respuestas descartadas (D-128): ninguno se pierde, ninguno se cuenta dos veces y nunca viaja texto. */

import assert from 'node:assert/strict'
import test from 'node:test'

import { buildUserPayload, buildChatMessages, parseProxyRequest } from '../../../ai/provider-contract'
import { buildBriefing } from '../briefing'
import { buildAxisContext } from '../context'
import { decide } from '../engine'
import type { AxisAiTransport, AxisAiTransportRequest } from './ai'
import { discardMarkOf, MAX_DISCARDS, pendingDiscards, readDiscards } from './discards'
import { createAxisConversation } from './index'
import type { AxisMessage } from './types'

const NOW = new Date(2026, 8, 7, 10, 0)
const context = buildAxisContext({
  profile: {
    id: 'primary',
    name: 'Prueba',
    age: 15,
    heightCm: 175,
    weightKg: 68,
    goals: ['fuerza'],
    experience: 'intermedio',
    availableWeekdays: [0, 1, 2, 3, 4, 5, 6],
    typicalSessionMinutes: 60,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-01T10:00:00.000Z',
  },
  recoveryInputs: null,
  recentSessions: [],
  activities: [],
  now: NOW,
})
const briefing = buildBriefing(context, decide(context), [])

type Reply = string | Error

/** Una conversación con las respuestas de la IA en orden, que guarda los mensajes como el store. */
function chat(replies: Reply[]) {
  const requests: AxisAiTransportRequest[] = []
  const transport: AxisAiTransport = {
    isConfigured: () => true,
    async send(request) {
      requests.push(request)
      const reply = replies.shift() ?? new Error('sin respuesta preparada')
      if (reply instanceof Error) throw reply
      return { text: reply }
    },
  }
  const conversation = createAxisConversation({ transport })
  const messages: AxisMessage[] = []
  return {
    requests,
    messages,
    async ask(question: string) {
      const result = await conversation.ask(question, briefing, { lastIntent: null, discarded: pendingDiscards(messages) })
      messages.push({ id: `m${messages.length}`, role: 'axis', text: result.text, createdAt: NOW.toISOString(), ...discardMarkOf(result) })
      return result
    },
  }
}

const WHY = '¿Por qué me recomiendas este entrenamiento?'
const INVENTED = 'Hoy toca esto porque ayer hiciste 987 repeticiones.'

test('D-128: el código queda en el mensaje y viaja una sola vez, con la siguiente petición', async () => {
  // Dos veces: desde D-140 hay un segundo intento.
  const c = chat([INVENTED, INVENTED, 'Hola, dime.', 'Hola otra vez.'])

  const first = await c.ask(WHY)
  assert.equal(first.usedFallback, true)
  assert.equal(c.messages[0].discarded, 'invented_number')
  assert.equal('discarded' in c.requests[0], false, 'aún no hay nada que contar')

  await c.ask('hola')
  assert.deepEqual(c.requests[2].discarded, ['invented_number'])

  await c.ask('hola')
  assert.equal('discarded' in c.requests[3], false, 'ya se contó')
})

test('D-128: si la petición falla, el código espera a la siguiente que llegue', async () => {
  const c = chat([INVENTED, INVENTED, new Error('sin red'), 'Hola, dime.', 'Hola otra vez.'])
  await c.ask(WHY)
  await c.ask('hola')
  assert.equal('discarded' in c.messages[1], false, 'un fallo de red no es un descarte')

  await c.ask('hola')
  assert.deepEqual(c.requests[3].discarded, ['invented_number'])
  await c.ask('hola')
  assert.equal('discarded' in c.requests[4], false)
})

test('D-128: con dos peticiones en un mensaje, solo la primera lleva los códigos', async () => {
  // Lo que no se entiende se reescribe y, si la reescritura no vale, se charla.
  const c = chat([INVENTED, INVENTED, 'x'.repeat(500), 'Cuéntame más.'])
  await c.ask(WHY)
  await c.ask('blablabla plof')
  assert.equal(c.requests.length, 4)
  assert.deepEqual(c.requests[2].discarded, ['invented_number'])
  assert.equal('discarded' in c.requests[3], false)
})

test('D-128: un descarte tras reescribir el mensaje también se apunta', async () => {
  const c = chat(['¿Por qué me recomiendas este entrenamiento?', INVENTED])
  const result = await c.ask('blablabla plof')
  assert.ok(result.reinterpretedAs)
  assert.equal(c.messages[0].discarded, 'invented_number')
  assert.equal(c.messages[0].reachedAi, true)
})

test('D-128: solo pasan códigos de la lista cerrada, y con un tope', () => {
  assert.deepEqual(readDiscards(['emoji', 'transport_error', 'estoy triste', 'toString', 3, null]), ['emoji'])
  assert.deepEqual(readDiscards('emoji'), [])
  assert.equal(readDiscards(Array(50).fill('emoji')).length, MAX_DISCARDS)
})

test('D-128: el servidor ignora lo que no reconoce y el modelo no ve los códigos', () => {
  const body = { system: 'Eres AXIS.', question: '¿Por qué?', briefing: {}, domain: { text: 'Porque sí.', intent: 'why', proposedTarget: null } }
  const parsed = parseProxyRequest({ ...body, discarded: ['too_long', 'me duele la rodilla'] })
  assert.deepEqual(parsed?.discarded, ['too_long'])
  assert.doesNotMatch(buildUserPayload(parsed!) + JSON.stringify(buildChatMessages(parsed!)), /too_long|discarded/)

  // Un registro raro no puede dejar al usuario sin respuesta.
  const odd = parseProxyRequest({ ...body, discarded: 'roto' })
  assert.ok(odd)
  assert.equal('discarded' in odd, false)
})
