/** Un solo plazo para todo el mensaje (D-133): pasado, contesta el motor. */

import assert from 'node:assert/strict'
import test from 'node:test'

import { CHAIN_DEADLINE_MS } from '../../../ai/provider-chain'
import type { AxisBriefing } from '../briefing'
import { AI_TIMEOUT_MS, type AxisAiTransport } from './ai'
import { createAxisConversation, MESSAGE_DEADLINE_MS, MIN_SECOND_CALL_MS } from './index'

const briefing = {
  dayKey: '2026-09-07',
  profile: null,
  proposal: null,
  recovery: { known: false },
  activitiesToday: [],
  activitiesTomorrow: [],
  upcomingDatedActivities: [],
  equipment: [],
} as unknown as AxisBriefing

/** Cada llamada tarda lo que se le diga; `null`, no contesta nunca. */
function slowTransport(delays: (number | null)[], replies: string[]) {
  const signals: (AbortSignal | undefined)[] = []
  const transport: AxisAiTransport = {
    isConfigured: () => true,
    send(_request, signal) {
      const call = signals.push(signal) - 1
      return new Promise((resolve) => {
        const delay = delays[call]
        if (delay !== null) setTimeout(() => resolve({ text: replies[call] }), delay)
      })
    },
  }
  return { transport, signals }
}

test('D-133: el plazo es de 10 s por mensaje, y el servidor acaba antes que el móvil', () => {
  assert.equal(MESSAGE_DEADLINE_MS, 10_000)
  assert.ok(AI_TIMEOUT_MS <= MESSAGE_DEADLINE_MS)
  assert.ok(CHAIN_DEADLINE_MS < MESSAGE_DEADLINE_MS)
})

test('D-133: si la IA no contesta a tiempo, contesta el motor y se corta la petición', async () => {
  const { transport, signals } = slowTransport([null], [])
  const started = Date.now()
  const result = await createAxisConversation({ transport, deadlineMs: 40 }).ask('hola', briefing)
  assert.ok(Date.now() - started < 1000)
  assert.equal(result.usedFallback, true)
  assert.equal(result.rejectedReason, 'transport_error')
  assert.ok(result.text.length > 0)
  assert.equal(signals[0]?.aborted, true)
})

test('D-133: la segunda petición solo sale si queda tiempo', async () => {
  // La primera reescribe (sin éxito) y la segunda charlaría.
  const replies = ['NO_ENTIENDO', 'Cuéntame más.']
  const tight = slowTransport([30, 0], replies)
  const late = await createAxisConversation({ transport: tight.transport, deadlineMs: MIN_SECOND_CALL_MS + 10 }).ask('blablabla plof', briefing)
  assert.equal(tight.signals.length, 1)
  assert.equal(late.usedFallback, true)

  const roomy = slowTransport([0, 0], replies)
  const onTime = await createAxisConversation({ transport: roomy.transport }).ask('blablabla plof', briefing)
  assert.equal(roomy.signals.length, 2)
  assert.equal(onTime.text, 'Cuéntame más.')
})
