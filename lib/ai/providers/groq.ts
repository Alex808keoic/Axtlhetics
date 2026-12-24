/**
 * Groq: el proveedor de respaldo de AXIS (D-013, D-016).
 *
 * API compatible con OpenAI y plan gratuito. Se usa cuando Cloudflare falla o
 * no está configurado.
 */

import { buildChatMessages, readChatCompletion, temperatureFor } from '../provider-contract'
import type { LanguageProvider } from './types'

export const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'

/**
 * `openai/gpt-oss-120b`: modelo de producción incluido en el plan gratuito, con
 * buen español y respuesta rápida. `GROQ_MODEL` lo cambia desde el entorno si
 * un día se limita o se retira, sin desplegar código.
 */
export const GROQ_DEFAULT_MODEL = 'openai/gpt-oss-120b'

/**
 * Tokens de salida como máximo. Una respuesta larga son hasta siete frases
 * (D-030); el margen es para el JSON que las envuelve y el razonamiento breve
 * de los `gpt-oss`.
 */
export const GROQ_MAX_COMPLETION_TOKENS = 1000

export const GROQ_TEMPERATURE = 0.4

/**
 * La forma de la respuesta, en modo estricto (D-153). Con JSON «libre», gpt-oss lo entregaba a veces mal formado y Groq
 * lo rechazaba con un 400: 2 de 8 peticiones en la prueba real. Solo lo admiten los `gpt-oss`.
 */
const REPLY_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['message', 'followUps', 'action'],
  properties: {
    message: { type: 'string' },
    followUps: { type: 'array', items: { type: 'string' } },
    action: {
      anyOf: [
        { type: 'null' },
        {
          type: 'object',
          additionalProperties: false,
          required: ['type', 'target'],
          properties: {
            type: { type: 'string', enum: ['change_training'] },
            target: {
              type: 'object',
              additionalProperties: false,
              required: ['type', 'focus'],
              properties: { type: { type: 'string' }, focus: { type: ['string', 'null'] } },
            },
          },
        },
      ],
    },
  },
} as const

/** Este modelo tiende a sonar a manual: se le recuerda al final de las instrucciones, solo a él. */
export const GROQ_STYLE =
  'Tu voz: frases cortas y palabras de todos los días, como un amigo que entrena con él. Sin tecnicismos («hipertrofia», «glucógeno», «pliométricos», «óptimo») y sin recitar la lista de ejercicios si no te la pide. Si estas instrucciones traen lo que sabes del tema, di solo eso: no añadas ejercicios, series, descansos ni cifras por tu cuenta.'

export const groqProvider: LanguageProvider = {
  id: 'groq',
  model: (env) => env.GROQ_MODEL || GROQ_DEFAULT_MODEL,
  configured: (env) => Boolean(env.GROQ_API_KEY),
  /**
   * Se pide JSON (`response_format`) porque lo que se espera es
   * `{"message", "action"}`, y temperatura baja: se le pide redactar, no crear.
   * Los `gpt-oss` razonan antes de contestar; `reasoning_effort: low` mantiene
   * latencia y tokens al mínimo y solo se envía a ellos. La credencial va en la
   * cabecera, nunca en la URL.
   */
  request(request, env) {
    const model = groqProvider.model(env)
    const gptOss = model.startsWith('openai/gpt-oss')
    // Reescribir un mensaje (D-028) no lleva voz: se le pide solo el texto.
    const messages = buildChatMessages(request).map((m, i) => (i === 0 && request.domain.intent !== 'unknown' ? { ...m, content: `${m.content}\n${GROQ_STYLE}` } : m))
    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: temperatureFor(request, GROQ_TEMPERATURE),
      max_completion_tokens: GROQ_MAX_COMPLETION_TOKENS,
      response_format: gptOss ? { type: 'json_schema', json_schema: { name: 'axis_reply', strict: true, schema: REPLY_SCHEMA } } : { type: 'json_object' },
    }
    if (gptOss) body.reasoning_effort = 'low'
    return {
      url: GROQ_ENDPOINT,
      init: {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_API_KEY ?? ''}` },
        body: JSON.stringify(body),
      },
    }
  },
  read: readChatCompletion,
}
