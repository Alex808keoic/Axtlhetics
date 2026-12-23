import assert from 'node:assert/strict'
import test from 'node:test'

import { buildChatMessages, MAX_HISTORY_CHARACTERS, parseProxyRequest } from '../../../ai/provider-contract'
import { chatHistory } from './ai'
import { cutAtSentence, HISTORY_MESSAGE_CHARACTERS } from './history'

test('D-130: un mensaje anterior se corta por frases enteras', () => {
  assert.equal(cutAtSentence('Corto.', 40), 'Corto.')
  assert.equal(cutAtSentence('Primera frase. Segunda frase que ya no cabe aquí.', 30), 'Primera frase.')
  assert.equal(cutAtSentence('Sube 2.5 kg en el remo la próxima vez. Y descansa bien.', 40), 'Sube 2.5 kg en el remo la próxima vez.')
  assert.equal(cutAtSentence('¿Te apetece? Dímelo cuando quieras y lo cambiamos.', 20), '¿Te apetece?')
})

test('D-130: una sola frase larguísima se corta por palabras, sin pasar del límite', () => {
  const cut = cutAtSentence('palabra '.repeat(40), 50)
  assert.ok(cut.length <= 50)
  assert.match(cut, /palabra…$/)
  assert.ok(cutAtSentence('x'.repeat(5000), 50).length <= 50)
})

test('D-130: una respuesta larga llega entera hasta el límite y el servidor la acepta', () => {
  assert.ok(HISTORY_MESSAGE_CHARACTERS <= MAX_HISTORY_CHARACTERS)
  const long = 'Pepe, esta frase tiene su punto. '.repeat(45)
  const history = chatHistory([{ role: 'user', text: 'cuéntame' }, { role: 'axis', text: long }], '¿y mañana?', 'Pepe')
  assert.match(history[1].text, /punto\.$/)
  assert.ok(history[1].text.length > 400)
  assert.doesNotMatch(history[1].text, /Pepe/)

  const parsed = parseProxyRequest({ system: 's', question: '¿y mañana?', briefing: {}, domain: { text: '', intent: 'social' }, history })
  assert.ok(parsed)
  // Sin `followUps: []`: era un ejemplo que enseñaba a no proponer preguntas.
  const assistant = buildChatMessages(parsed).find((message) => message.role === 'assistant')
  assert.deepEqual(JSON.parse(assistant!.content), { message: history[1].text, action: null })
})
