/**
 * El registro de respuestas descartadas (D-128).
 *
 * Cuando la puerta descarta lo que escribió el modelo, el usuario ve la
 * respuesta del motor y nadie sabía por qué. El motivo se conoce en el
 * dispositivo, así que queda en el mensaje y viaja, solo el código, con la
 * siguiente petición a la IA; la ruta lo escribe en su log.
 *
 * Nunca viaja texto: ni lo que escribió el usuario ni lo que dijo el modelo.
 */

import type { AiRejectionReason } from './ai'
import type { AxisMessage } from './types'

/** Que no hubiera red o que fallaran los proveedores no es un descarte: eso ya lo registra la cadena. */
export type AiDiscardCode = Exclude<AiRejectionReason, 'transport_error'>

/** La lista cerrada. Es un `Record` para que un motivo nuevo sin apuntar aquí no compile. */
const DISCARD_CODES: Record<AiDiscardCode, true> = {
  empty: true,
  too_long: true,
  emoji: true,
  exclamation: true,
  medical_language: true,
  forbidden_opener: true,
  contradicts_verdict: true,
  contradicts_proposal: true,
  invented_number: true,
  unsupported_claim: true,
  omitted_number: true,
  model_disagreed: true,
  invalid_reinterpretation: true,
}

/** Cuántos viajan como mucho en una petición. */
export const MAX_DISCARDS = 10

/** Lee una lista de códigos que llega de fuera: lo que no está en la lista cerrada se ignora. */
export function readDiscards(value: unknown): AiDiscardCode[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is AiDiscardCode => typeof item === 'string' && Object.hasOwn(DISCARD_CODES, item))
    .slice(0, MAX_DISCARDS)
}

/**
 * Los descartes que el servidor aún no conoce, del más antiguo al más reciente.
 *
 * Se recorre hacia atrás hasta el último mensaje cuya petición llegó
 * (`reachedAi`): esa petición ya llevó los anteriores, pero no el suyo, que se
 * supo después. Así ninguno se pierde sin red ni se cuenta dos veces.
 */
export function pendingDiscards(messages: readonly Pick<AxisMessage, 'discarded' | 'reachedAi'>[]): AiDiscardCode[] {
  const pending: unknown[] = []
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    if (message.discarded) pending.unshift(message.discarded)
    if (message.reachedAi) break
  }
  return readDiscards(pending.slice(-MAX_DISCARDS))
}

/** Lo que se apunta en el mensaje de una respuesta. */
export function discardMarkOf(result: {
  rejectedReason: AiRejectionReason | null
  reachedAi?: boolean
}): Pick<AxisMessage, 'discarded' | 'reachedAi'> {
  const [discarded] = readDiscards([result.rejectedReason])
  return {
    ...(discarded ? { discarded } : {}),
    ...(result.reachedAi ? { reachedAi: true } : {}),
  }
}
