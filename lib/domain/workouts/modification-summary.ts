/**
 * Los cambios de una sesión, contados sin ruido (auditoría CH3).
 *
 * Cambiar el nivel de un ejercicio varias veces antes de empezarlo (A → B,
 * B → A, A → B…) deja un registro por cada toque. Para contarlo basta lo que
 * quedó: «A → B», y nada si volvió al de partida. Los cambios hechos tras
 * alguna serie y el resto de modificaciones se cuentan tal cual, sin repetir.
 */

import type { SessionModification } from './types'

/** Cuántos cambios se cuentan como mucho; del resto, solo cuántos son. */
export const MAX_LISTED_MODIFICATIONS = 4

const LEVEL_CHANGE = /^(.+?) → (.+?)( \(.*\))?\.$/

export function summarizeModifications(modifications: readonly SessionModification[]): string[] {
  // Cada ejercicio actual, con el que había al principio y su nota.
  const chains = new Map<string, { from: string; note: string }>()
  const order: string[] = []
  const lines: string[] = []

  for (const modification of modifications) {
    const level = modification.kind === 'exercise_changed' && !modification.detail.includes(' tras ')
      ? LEVEL_CHANGE.exec(modification.detail)
      : null
    if (!level) {
      if (!lines.includes(modification.detail)) lines.push(modification.detail)
      continue
    }
    const [, from, to, note = ''] = level
    const origin = chains.get(from)?.from ?? from
    chains.delete(from)
    chains.set(to, { from: origin, note })
    if (!order.includes(origin)) order.push(origin)
  }

  const changes = order.flatMap((origin) => {
    const entry = [...chains.entries()].find(([, chain]) => chain.from === origin)
    if (!entry || entry[0] === origin) return []
    return [`${origin} → ${entry[0]}${entry[1].note}.`]
  })

  const all = [...changes, ...lines]
  if (all.length <= MAX_LISTED_MODIFICATIONS) return all
  const rest = all.length - MAX_LISTED_MODIFICATIONS
  return [...all.slice(0, MAX_LISTED_MODIFICATIONS), `Y ${rest} ${rest === 1 ? 'cambio' : 'cambios'} más.`]
}
