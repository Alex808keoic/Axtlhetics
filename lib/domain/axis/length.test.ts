/** El largo de las respuestas de la IA (D-134): se recorta por longitud, después de comprobar el contenido. */

import assert from 'node:assert/strict'
import test from 'node:test'

import type { AxisBriefing } from './briefing'
import { aiSystemPrompt, chatSystemPrompt, generalSystemPrompt, openSystemPrompt } from './conversation/ai'
import { createAxisConversation } from './conversation'
import { AXIS_PERSONALITY } from './personality'
import { lengthLimitsFor, trimToLength } from './safety'

const phrases = (count: number) => Array.from({ length: count }, (_, i) => `Consejo ${String.fromCharCode(97 + i)}.`)

test('D-134: lo simple, corto; una explicación, algo más; el plan de la semana, un día por frase', () => {
  assert.equal(lengthLimitsFor('today').maxSentences, 4)
  assert.equal(lengthLimitsFor('general').maxSentences, 6)
  assert.ok(lengthLimitsFor('week_plan').maxSentences >= 7)
  assert.equal(trimToLength(phrases(9).join(' '), 'today'), phrases(4).join(' '))
})

test('D-134: el recorte no se come a quién acudir', () => {
  const text = `${phrases(6).join(' ')} Háblalo con un adulto de confianza. Llama al 024.`
  const trimmed = trimToLength(text, 'social')
  assert.match(trimmed, /^Consejo a\./)
  assert.match(trimmed, /adulto de confianza\. Llama al 024\.$/)
  assert.equal(trimmed.split('. ').length, 4)
  assert.match(trimToLength(`${phrases(8).join(' ')} Eso que lo vea un médico o un fisio.`, 'general'), /fisio\.$/)
})

test('D-134: en una respuesta de datos no se recorta ninguna cifra', () => {
  const text = 'Estás en 66. Has dormido 7 h. Vas bien. Sigue así. Llevas 5 vasos. La fatiga pesa 3 de 5.'
  assert.equal(trimToLength(text, 'recovery'), 'Estás en 66. Has dormido 7 h. Llevas 5 vasos. La fatiga pesa 3 de 5.')
})

test('D-134: lo que incumple una regla se descarta aunque estuviera en la parte que sobra', async () => {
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
  const ask = (text: string) =>
    createAxisConversation({ transport: { isConfigured: () => true, send: async () => ({ text }) } }).ask('¿Cómo gano más fuerza?', briefing)

  const long = await ask(phrases(9).join(' '))
  assert.equal(long.rejectedReason, null)
  assert.equal(long.text, phrases(6).join(' '))

  const wrong = await ask(`${phrases(9).join(' ')} Toma ibuprofeno.`)
  assert.equal(wrong.rejectedReason, 'medical_language')
})

test('D-134: las instrucciones se quedan cortas, para un modelo pequeño', () => {
  // Antes pasaban de 8.000 caracteres. Si crecen, que sea a propósito: los ejemplos de tono (D-139) sumaron unos 600.
  for (const prompt of [aiSystemPrompt('why'), aiSystemPrompt('recovery'), chatSystemPrompt(15), generalSystemPrompt(15), openSystemPrompt()]) {
    assert.ok(prompt.length < 6100, `${prompt.length} caracteres`)
    assert.match(prompt, /frases cortas/)
  }
  assert.equal(AXIS_PERSONALITY.longLimits.maxSentences, 6)
})
