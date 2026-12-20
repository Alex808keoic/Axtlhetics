/**
 * «Este mes me quiero centrar en los brazos», «quiero un six pack para el
 * verano» (D-123): un enfoque dicho en la conversación.
 *
 * Se lee qué zonas, si es estético y el plazo (si no lo dice, un mes, y se
 * avisa), y la respuesta propone guardarlo con su botón de confirmar. No cambia
 * nada solo. «Quiero hacer piernas» sigue siendo un cambio de la sesión de hoy:
 * un enfoque tiene que decir que es a la larga (centrarse, un plazo, algo de
 * cómo se ve o de crecer) y nunca habla de hoy.
 *
 * La respuesta es determinista (intención `focus_goal`, fuera de la IA): lo que
 * dice de la grasa y de las dietas no se deja redactar a otro.
 */

import { deadlineFor, MAX_FOCUS_GOALS, MAX_FOCUS_TEXT_LENGTH, type FocusHorizon } from '../../profile/focus-goals'
import { aestheticNote, describeFocusEffect, detectFocusReading } from '../../profile/focus-reading'
import { formatDayInSentence } from '../../shared/dates'
import type { MuscleGroup } from '../../workouts/types'
import type { AxisBriefing } from '../briefing'
import { normalizeQuestion } from './intents'
import type { AxisAnswer } from './types'

export type FocusRequest = {
  /** Lo que escribió, tal cual: es lo que se guarda y se enseña. */
  text: string
  groups: MuscleGroup[]
  aesthetic: boolean
  /** `null`: no dijo plazo; se propone un mes. */
  horizon: Exclude<FocusHorizon, 'fecha'> | null
}

/** Pedir algo a la larga, no preguntar. */
const WANTS = /\b(quiero|quisiera|me gustaria|mi objetivo|mi meta|necesito|me propongo|voy a)\b/
/** Decir que es un enfoque. */
const FOCUS_VERBS = /\b(centrarme|enfocarme|centrar|enfocar|priorizar|prioriza|focalizarme|dedicarme mas)\b/
/** Crecer una zona, que también es a la larga. */
const GROWTH = /\b(ganar|crecer|aumentar|desarrollar|tener mas|tener unos|tener un|ponerme)\b/
/** Lo de hoy es un cambio de sesión, no un enfoque. */
const TODAY = /\b(hoy|ahora|esta sesion|este entreno|manana|ayer)\b/
const QUESTION = /^(como|que|cual|cuales|por que|cuanto|cuantos|cuando|deberia|puedo|es bueno|es malo|sirve)\b/

/** El enfoque que pide el mensaje, o `null`. Lee el mensaje con las faltas corregidas; guarda el original. */
export function detectFocusRequest(question: string, original: string = question): FocusRequest | null {
  if (question.includes('?') || original.includes('?')) return null
  const text = normalizeQuestion(question)
  if (QUESTION.test(text)) return null
  const reading = detectFocusReading(text)
  if (reading.groups.length === 0) return null
  const focused = FOCUS_VERBS.test(text)
  const longTerm = focused || reading.horizon !== null || reading.aesthetic || GROWTH.test(text)
  if (!longTerm) return null
  if (!focused && !WANTS.test(text)) return null
  // «Hoy quiero centrarme en piernas» es la sesión de hoy, salvo que diga un plazo.
  if (TODAY.test(text) && reading.horizon === null) return null
  return {
    text: original.trim().slice(0, MAX_FOCUS_TEXT_LENGTH),
    groups: reading.groups,
    aesthetic: reading.aesthetic,
    horizon: reading.horizon,
  }
}

/** El plazo cuando no se dice: un mes, el más corto, y se avisa. */
export const DEFAULT_CHAT_HORIZON = '1_mes' as const

/** La respuesta: lo propone con su botón, o dice por qué no se puede apuntar. */
export function answerFocusRequest(request: FocusRequest, briefing: AxisBriefing): AxisAnswer {
  const plain = (text: string): AxisAnswer => ({ text, intent: 'focus_goal', unknown: false, proposedTarget: null })
  const profile = briefing.profile
  if (!profile) return plain('Primero necesito tu perfil. Cuando lo tengas, dime en qué te quieres enfocar y lo apunto.')
  if (profile.focusGoals.length >= MAX_FOCUS_GOALS) {
    return plain(
      `Ya tienes ${MAX_FOCUS_GOALS} enfoques en marcha y con más ninguno se notaría. Quita uno en Entrenamiento, en «Tus enfoques», y me lo vuelves a decir.`,
    )
  }

  const horizon = request.horizon ?? DEFAULT_CHAT_HORIZON
  const deadline = deadlineFor(horizon, briefing.dayKey)
  const parts = [
    `Entendido: hasta el ${formatDayInSentence(deadline)}.`,
    describeFocusEffect(request.groups),
    ...(request.aesthetic ? [aestheticNote(request.groups, profile.age)] : []),
    ...(request.horizon === null ? ['Lo pongo para un mes; si lo quieres para más, dime el plazo («para el verano», «3 meses»).'] : []),
    'Confírmalo y lo tengo en cuenta desde hoy.',
  ]
  const text = parts.join(' ')
  return {
    text,
    intent: 'focus_goal',
    unknown: false,
    verdict: 'accept',
    proposedTarget: null,
    proposedReason: `Enfoque: ${request.text}`,
    proposedEffect: {
      kind: 'add_focus_goal',
      draft: { text: request.text, groups: request.groups, aesthetic: request.aesthetic, horizon, deadline },
    },
  }
}
