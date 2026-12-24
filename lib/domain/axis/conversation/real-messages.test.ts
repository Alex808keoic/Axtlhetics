/** Mensajes escritos con prisa que el motor leía como otra cosa (fase 6, D-153). */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { detectGeneral } from './general'
import { detectIntent } from './intents'
import { understandMessage } from './understand'

const intentOf = (message: string) => {
  const question = understandMessage(message)
  const intent = detectIntent(question)
  return intent !== 'medical' && intent !== 'out_of_scope' && detectGeneral(question) ? 'general' : intent
}

const EXPECTED: Record<string, readonly string[]> = {
  medical: ['estoy resfriado entreno?', 'toy malo', 'tengo fiebre q hago', 'me encuentro mal hoy', 'he vomitado, entreno?'],
  general: ['no me crecen los brazos q hago', 'no subo de peso q hago', 'no mejoro en flexiones q hago hoy', 'me aburre el entreno', 'estoy nervioso por el partido'],
  tired: ['toy muerto hoy', 'estoy fundido', 'dormi fatal', 'he dormido poco hoy'],
  can_train: ['tengo agujetas entreno igual?', 'me salto hoy?'],
  recovery: ['como estoy de recu', 'cuanto he dormido'],
  open: ['cuanto es el 15% de 80', 'cuanto es 7x8'],
  today: ['q hago hoy', 'que toca hoy', 'hoy entreno?'],
}

test('D-153: cada mensaje va a su tema', () => {
  for (const [intent, messages] of Object.entries(EXPECTED)) for (const message of messages) assert.equal(intentOf(message), intent, message)
})

test('D-153: «muerto de hambre» no es estar cansado, y «soy malo» no es estar enfermo', () => {
  assert.notEqual(intentOf('estoy muerto de hambre'), 'tired')
  assert.notEqual(intentOf('soy malo en las flexiones'), 'medical')
})
