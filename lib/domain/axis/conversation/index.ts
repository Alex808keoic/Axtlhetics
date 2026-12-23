/**
 * Selección del motor conversacional.
 *
 * El reparto es fijo y no depende de si hay IA conectada:
 *
 *   El motor determinista **decide**. El modelo, cuando lo hay, **redacta**.
 *
 * De ahí salen las dos reglas de este módulo:
 *
 * 1. **La conversación nunca se queda muerta.** Si no hay IA configurada, o falla,
 *    o tarda demasiado, responde el determinista. Nunca se le enseña un error al
 *    usuario como respuesta.
 * 2. **La IA es la voz de AXIS** (D-070): contesta casi todo, en
 *    `AI_WORTHY_INTENTS`, con el fondo que fija el motor. Lo médico y lo ajeno
 *    se quedan siempre en el determinista.
 *    Y, desde D-028, en lo que el determinista no entiende: ahí el modelo no
 *    redacta, reescribe el mensaje para que el determinista lo responda.
 */

import type { AxisBriefing } from '../briefing'
import {
  AxisAiRejection,
  benefitsFromAi,
  createAiConversation,
  createHttpTransport,
  type AiRejectionReason,
  type AxisAiTransport,
} from './ai'
import type { AiDiscardCode } from './discards'
import { answerFromBriefing, createDeterministicConversation } from './deterministic'
import { looksLikeQuestion, matchIntent } from './intents'
import {
  buildReinterpretRequest,
  presentReinterpreted,
  readReinterpretation,
  REINTERPRET_NONE,
} from './reinterpret'
import { understandMessage } from './understand'
import type { AxisAnswer, AxisConversationEngine, AxisConversationMemory } from './types'

export type AxisConversationOptions = {
  /**
   * Endpoint propio que habla con el proveedor.
   *
   * En producción es la ruta `/api/axis-ai` de la propia app. `null` desactiva la IA por completo.
   */
  aiEndpoint?: string | null
  /** Transporte alternativo. Se usa en los tests para no tocar la red. */
  transport?: AxisAiTransport
  /** Plazo de todo el mensaje. Se cambia en los tests. */
  deadlineMs?: number
}

/**
 * Lo que puede tardar un mensaje entero, con todas sus peticiones (D-133).
 * Pasado, contesta el motor. Antes el límite era de cada petición, y con dos
 * seguidas la espera llegaba a unos 26 s.
 */
export const MESSAGE_DEADLINE_MS = 10_000

/** Con menos tiempo que esto, una segunda petición no llegaría: no se gasta. */
export const MIN_SECOND_CALL_MS = 3_000

export type AxisConversationResult = AxisAnswer & {
  /** Motor que acabó respondiendo. La interfaz lo usa para avisar del modo. */
  engineId: string
  /** `true` si se pidió IA pero respondió el determinista. */
  usedFallback: boolean
  /**
   * `true` si el modelo propuso un destino distinto del que el dominio aprobó.
   *
   * Se registra siempre que ocurre: un modelo que discrepa del motor es un
   * problema que hay que poder ver, no algo que tapar.
   */
  modelDisagreed: boolean
  /** Por qué se descartó la respuesta del modelo, si se descartó. */
  rejectedReason: AiRejectionReason | null
  /** Cómo reescribió el modelo un mensaje que el determinista no entendía (D-028). */
  reinterpretedAs?: string
  /** `true` si alguna petición de este mensaje obtuvo respuesta del servidor (D-128). */
  reachedAi?: boolean
}

/**
 * Qué aviso merece una respuesta, si merece alguno.
 *
 * `offline` solo cuando la IA no se alcanzó y el navegador dice que no hay red;
 * cualquier otro motivo —la ruta la rechaza, los proveedores fallan, el filtro
 * descarta el texto— es `local`: hay conexión, pero la respuesta es la del motor.
 */
export type AxisFallbackNotice = 'offline' | 'local'

export function fallbackNoticeOf(
  result: Pick<AxisConversationResult, 'usedFallback' | 'rejectedReason'>,
  online: boolean,
): AxisFallbackNotice | null {
  if (!result.usedFallback) return null
  return result.rejectedReason === 'transport_error' && !online ? 'offline' : 'local'
}

/**
 * Un motor compuesto: el determinista siempre está detrás.
 */
export function createAxisConversation(
  options: AxisConversationOptions = {},
): {
  engine: AxisConversationEngine
  ask(
    question: string,
    briefing: AxisBriefing,
    memory?: AxisConversationMemory,
    /** Si se corta, no se pide nada más y contesta el motor (D-136). */
    signal?: AbortSignal,
  ): Promise<AxisConversationResult>
} {
  const transport = options.transport ?? createHttpTransport(options.aiEndpoint ?? null)
  return {
    engine: createDeterministicConversation(),
    async ask(question, briefing, memory, signal) {
      const own = messageTransport(transport, memory?.discarded ?? [], options.deadlineMs ?? MESSAGE_DEADLINE_MS, signal)
      const result = await createAsk(own.transport)(question, briefing, memory)
      return own.reached() ? { ...result, reachedAi: true } : result
    },
  }
}

/**
 * El transporte de un solo mensaje, que puede hacer dos peticiones.
 *
 * - Los descartes pendientes (D-128) los lleva la primera que llegue, y solo esa.
 * - El plazo (D-133) es de las dos juntas, y la segunda solo sale si queda tiempo.
 * - La segunda dice que lo es: el límite de uso cuenta mensajes, no peticiones (D-136).
 * - Si el usuario sale del chat, se corta la que esté en marcha y no sale otra (D-136).
 */
function messageTransport(transport: AxisAiTransport, discarded: readonly AiDiscardCode[], deadlineMs: number, left?: AbortSignal) {
  const deadline = Date.now() + deadlineMs
  let calls = 0
  let reached = false
  return {
    reached: () => reached,
    transport: {
      isConfigured: () => transport.isConfigured(),
      async send(request) {
        if (left?.aborted) throw new Error('El usuario ha salido del chat.')
        const remaining = deadline - Date.now()
        if (calls > 0 && remaining < MIN_SECOND_CALL_MS) throw new Error('No queda tiempo para otra petición.')
        const continuation = calls > 0
        calls += 1

        const cut = new AbortController()
        let timer: ReturnType<typeof setTimeout> | undefined
        let stop = () => {}
        // No basta con la señal: antes de la petición se renueva la sesión, y eso no la mira.
        const expired = new Promise<never>((_, reject) => {
          stop = () => {
            cut.abort()
            reject(new Error('La petición se ha cortado: fuera de plazo o fuera del chat.'))
          }
          timer = setTimeout(stop, remaining)
          left?.addEventListener('abort', stop, { once: true })
        })
        try {
          const response = await Promise.race([
            transport.send(
              {
                ...request,
                ...(!reached && discarded.length > 0 ? { discarded } : {}),
                ...(continuation ? { continuation: true } : {}),
              },
              cut.signal,
            ),
            expired,
          ])
          reached = true
          return response
        } finally {
          clearTimeout(timer)
          left?.removeEventListener('abort', stop)
        }
      },
    } satisfies AxisAiTransport,
  }
}

function createAsk(transport: AxisAiTransport) {
  const deterministic = createDeterministicConversation()
  const ai = createAiConversation(transport, answerFromBriefing)
  // Lo que no se entiende ni reescrito se contesta como charla (D-042), no con «no he entendido».
  const chat = createAiConversation(transport, (question, briefing, memory) => ({
    ...answerFromBriefing(question, briefing, memory),
    // Una pregunta se contesta (D-140); lo demás se charla.
    intent: looksLikeQuestion(question) ? 'open' : 'social',
  }))

  /*
   * El modelo solo traduce el mensaje; quien responde es el determinista. Si no
   * vuelve una frase que valga, o el determinista sigue sin entenderla, se queda
   * el «no he entendido» de siempre.
   */
  async function reinterpret(
    question: string,
    briefing: AxisBriefing,
    memory: AxisConversationMemory | undefined,
    local: AxisAnswer,
  ): Promise<AxisConversationResult> {
    const fallback = (usedFallback: boolean, rejectedReason: AiRejectionReason | null) => ({
      ...local,
      engineId: deterministic.id,
      usedFallback,
      modelDisagreed: false,
      rejectedReason,
    })

    let text: string
    try {
      text = (await transport.send(buildReinterpretRequest(question, local))).text
    } catch {
      return fallback(true, 'transport_error')
    }

    // El modelo dice que no lo entiende: no va de entrenamiento, así que se charla (D-042).
    if (text.trim() === REINTERPRET_NONE) return chatInstead(question, briefing, memory, fallback)

    const rewritten = readReinterpretation(question, text)
    // Una reescritura que no vale tampoco acaba en «no he entendido»: se charla (D-070).
    if (rewritten === null) return chatInstead(question, briefing, memory, fallback)

    const answer = answerFromBriefing(rewritten, briefing, memory)
    if (answer.intent === 'unknown') return chatInstead(question, briefing, memory, fallback)

    const presented = presentReinterpreted(answer, rewritten)
    const reinterpreted = { engineId: ai.id, usedFallback: false, modelDisagreed: false, rejectedReason: null, reinterpretedAs: rewritten }

    /*
     * Desde D-070 la voz de AXIS contesta al mensaje original con el fondo de la
     * frase reescrita: el usuario lee una respuesta a lo que escribió, no a la
     * traducción. De una reinterpretación no se aprende nada (D-028), así que el
     * dominio va sin actividades canceladas ni cargas contadas. Lo médico y lo
     * ajeno se quedan en el determinista.
     */
    if (benefitsFromAi(answer.intent)) {
      const { cancelledActivities: _cancelled, reportedLoad: _load, ...domain } = answer
      try {
        const voiced = await createAiConversation(transport, () => domain).answer(question, briefing, memory)
        return { ...voiced, ...reinterpreted }
      } catch (cause) {
        // Si la voz falla, la respuesta del motor a la frase reescrita, diciendo cómo se entendió.
        return { ...presented, ...reinterpreted, engineId: deterministic.id, rejectedReason: cause instanceof AxisAiRejection ? cause.reason : 'transport_error' }
      }
    }
    // Lo escribe el motor, aunque la IA reescribiera la pregunta: la etiqueta es «Directa» (D-136).
    return { ...presented, ...reinterpreted, engineId: deterministic.id }
  }

  async function chatInstead(
    question: string,
    briefing: AxisBriefing,
    memory: AxisConversationMemory | undefined,
    fallback: (usedFallback: boolean, rejectedReason: AiRejectionReason | null) => AxisConversationResult,
  ): Promise<AxisConversationResult> {
    try {
      const answer = await chat.answer(question, briefing, memory)
      // El «no entiendo» del intérprete no es una respuesta que enseñar.
      if (answer.text.includes(REINTERPRET_NONE)) return fallback(true, 'invalid_reinterpretation')
      return { ...answer, engineId: chat.id, usedFallback: false, modelDisagreed: false, rejectedReason: null }
    } catch (cause) {
      return fallback(true, cause instanceof AxisAiRejection ? cause.reason : 'transport_error')
    }
  }

  /**
   * Si la puerta descarta la respuesta, un segundo intento diciendo qué fallaba
   * (D-140), si queda tiempo. Pasa por la misma puerta. Si tampoco vale, cuenta
   * el motivo del primero.
   */
  async function answerOrRetry(
    question: string,
    briefing: AxisBriefing,
    memory: AxisConversationMemory | undefined,
    resolve: Parameters<typeof createAiConversation>[1],
  ): Promise<{ answer: AxisAnswer; firstRejection: AiRejectionReason | null }> {
    try {
      return { answer: await createAiConversation(transport, resolve).answer(question, briefing, memory), firstRejection: null }
    } catch (cause) {
      if (!(cause instanceof AxisAiRejection)) throw cause
      try {
        const answer = await createAiConversation(transport, resolve, cause.reason).answer(question, briefing, memory)
        return { answer, firstRejection: cause.reason }
      } catch {
        throw cause
      }
    }
  }

  async function ask(
    question: string,
    briefing: AxisBriefing,
    memory?: AxisConversationMemory,
  ): Promise<AxisConversationResult> {
    const local = answerFromBriefing(question, briefing, memory)

    /*
     * Se mira la intención antes de gastar una llamada: solo las de
     * `AI_WORTHY_INTENTS` pasan por el modelo.
     *
     * Las respuestas de ámbito médico o fuera de AXTHLETICS se quedan siempre en
     * el determinista: ahí la redacción no aporta y el riesgo sí. Una
     * respuesta de datos sin datos sí va desde D-140, con la instrucción de
     * decir que falta; la puerta impide que la ausencia se cuente como un hecho.
     */
    const match = matchIntent(understandMessage(question, briefing), memory?.lastIntent ?? null, briefing.equipment)
    const intent = match.intent

    // Lo que ni corregido se entiende lo reescribe el modelo y lo responde el determinista (D-028).
    if (intent === 'unknown' && local.intent === 'unknown' && (await ai.isAvailable())) {
      return reinterpret(question, briefing, memory, local)
    }

    // Un ejercicio que no está en el catálogo (D-140): el motor no lo conoce, la IA lo explica.
    const uncatalogued = local.intent === 'unknown' && match.exercise?.kind === 'not_found'
    const resolve = uncatalogued ? () => ({ ...local, intent: 'general' as const }) : answerFromBriefing
    // «Quiero algo más intenso» solo no dice nada; en una negociación es un cambio, y se redacta (D-030).
    const negotiated = local.intent === 'change' && intent === 'unknown'
    // La charla se reconoce antes que cualquier intención (D-042): `intent` no la ve.
    const social = local.intent === 'social'
    // Las preferencias (D-037), como la charla, se reconocen antes que `intent`.
    const preference = local.intent === 'preference'
    // El escáner se reconoce antes que `intent` (D-023); desde D-070 va a la IA con su resumen.
    const scan = local.intent === 'scan'
    // Lo general (D-097) se reconoce antes que `intent`, que lo leería como otra cosa: solo lo contesta la IA.
    const general = local.intent === 'general'
    const worthIt = uncatalogued || (benefitsFromAi(local.intent) && (benefitsFromAi(intent) || negotiated || social || preference || scan || general))

    if (!worthIt || !(await ai.isAvailable())) {
      return {
        ...local,
        engineId: deterministic.id,
        usedFallback: false,
        modelDisagreed: false,
        rejectedReason: null,
      }
    }

    try {
      const { answer, firstRejection } = await answerOrRetry(question, briefing, memory, resolve)
      return {
        ...answer,
        engineId: ai.id,
        usedFallback: false,
        modelDisagreed: firstRejection === 'model_disagreed',
        // Aunque el segundo intento valga, el primer descarte se apunta (D-128).
        rejectedReason: firstRejection,
      }
    } catch (cause) {
      /*
       * El proveedor ha fallado, ha tardado, ha devuelto algo ininteligible, o
       * ha dicho algo que el dominio no admite. No se propaga: AXIS sigue
       * sabiendo responder por su cuenta. Lo único que sale es el motivo.
       */
      const rejection = cause instanceof AxisAiRejection ? cause : null
      return {
        ...local,
        engineId: deterministic.id,
        usedFallback: true,
        modelDisagreed: rejection?.modelDisagreed ?? false,
        rejectedReason: rejection?.reason ?? 'transport_error',
      }
    }
  }

  return ask
}

export { answerFromBriefing, createDeterministicConversation, suggestionsFor } from './deterministic'
export {
  AI_TIMEOUT_MS,
  AI_WORTHY_INTENTS,
  AXIS_SYSTEM_PROMPT,
  AxisAiRejection,
  aiSystemPrompt,
  benefitsFromAi,
  createAiConversation,
  createHttpTransport,
  parseAiAction,
  parseAiResponse,
  reconcileTarget,
  toAiBriefing,
} from './ai'
export type {
  AiRejectionReason,
  AxisAiAction,
  AxisAiBriefing,
  AxisAiRequest,
  AxisAiResponse,
  AxisAiTransport,
} from './ai'
export { discardMarkOf, pendingDiscards } from './discards'
export { detectIntent } from './intents'
export type {
  AxisAnswer,
  AxisConversationEngine,
  AxisConversationMemory,
  AxisIntent,
  AxisMessage,
  AxisSuggestion,
} from './types'
