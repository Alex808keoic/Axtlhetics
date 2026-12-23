/**
 * Cómo se recorta un mensaje anterior antes de mandárselo a la IA (D-130).
 *
 * Por frases enteras: cortado a mitad de una, el modelo perdía lo que acababa
 * de decir y se repetía.
 */

/** Hasta dónde llega cada mensaje. El servidor rechaza la petición entera por encima (`MAX_HISTORY_CHARACTERS`). */
export const HISTORY_MESSAGE_CHARACTERS = 600

export function cutAtSentence(text: string, max: number = HISTORY_MESSAGE_CHARACTERS): string {
  const whole = text.trim()
  if (whole.length <= max) return whole

  // Un final de frase es un signo seguido de espacio: «2.5 kg» no lo es.
  let end = 0
  for (const match of whole.matchAll(/[.!?…]+(?=\s)/g)) {
    const at = match.index + match[0].length
    if (at > max) break
    end = at
  }
  if (end > 0) return whole.slice(0, end)

  // Una sola frase larguísima: por la última palabra que quepa.
  const space = whole.lastIndexOf(' ', max - 1)
  return `${whole.slice(0, space > 0 ? space : max - 1)}…`
}
