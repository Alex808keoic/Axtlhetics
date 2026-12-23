/**
 * Cómo se siente, fuera del entreno (D-131): «llevo unos días muy triste»,
 * «estoy agobiado con los exámenes».
 *
 * El motor leía «llevo» o «semana» y contestaba con el resumen de la semana.
 * Esto no es una pregunta de datos: es charla, y la contesta la IA con cuidado
 * (`SERIOUS_RULE`). Sin ella, una respuesta fija y cálida.
 *
 * El riesgo para la vida no pasa por aquí: se mira antes (`crisis.ts`). Tampoco
 * el cansancio físico, que sí cambia el entreno (intención `tired`).
 */

import type { AxisAnswer } from './types'
import { normalizeQuestion, TRAINING_WORDS } from './intents'

/** Palabras que ya son un sentimiento. */
const FEELING =
  /\b(triste|tristeza|deprimid|depresion|ansiedad|ansios|angusti|agobi|desanimad|desmotivad|llorar|llorando|lloro|preocupad|me siento (muy |tan |super )?(sol[oa]|mal|vaci[oa]|fatal|inutil)|sin ganas de nada|sin animo|paso mal|pasando(lo)? (muy |fatal|mal)|bajon|baj[oa] de animo|hundid|rayad[oa])/

/** «Fatal» solo es un sentimiento dicho de uno mismo y sin hablar del entreno: «voy fatal en la plancha» no lo es. */
const AWFUL = /\b(llevo|estoy|ando|he estado|estuve)\b[^.,;]*\b(fatal|horrible|de pena)\b/

/** El estrés es un dato de Recuperación, salvo que diga de dónde viene. */
const LIFE_STRESS = /\bestres[^.;]*\b(examen|examenes|insti|instituto|cole|colegio|clase|clases|deberes|casa|padres|familia|amig[oa]s?|novi[oa]|trabajo|curro|uni|universidad)\b/

export function detectFeeling(message: string): boolean {
  const text = normalizeQuestion(message)
  if (FEELING.test(text) || LIFE_STRESS.test(text)) return true
  return AWFUL.test(text) && !TRAINING_WORDS.test(text)
}

export const FEELING_TEXT =
  'Siento que estés pasando por eso, y gracias por contármelo. Si dura o te pesa mucho, háblalo con un adulto de confianza o con un profesional: no tienes que llevarlo solo. El entreno puede esperar; cuando te apetezca, aquí sigo.'

export function answerFeeling(): AxisAnswer {
  return { text: FEELING_TEXT, intent: 'social', unknown: false }
}
