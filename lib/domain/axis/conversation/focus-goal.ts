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

import { deadlineFor, focusPlan, MAX_FOCUS_GOALS, MAX_FOCUS_TEXT_LENGTH, type FocusGoal, type FocusHorizon } from '../../profile/focus-goals'
import { aestheticNote, describeFocusEffect, detectFocusReading } from '../../profile/focus-reading'
import { formatDayInSentence, type DayKey } from '../../shared/dates'
import { listNames } from '../../shared/text'
import { MUSCLE_GROUP_LABELS, type MuscleGroup } from '../../workouts/types'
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

/** Un enfoque del briefing como enfoque, solo para calcular el plan. */
function asGoal(id: string, groups: readonly MuscleGroup[], deadline: DayKey, today: DayKey): FocusGoal {
  return { id, text: '', groups: [...groups], aesthetic: false, horizon: 'fecha', startDate: today, deadline, createdAt: today }
}

function zones(groups: readonly MuscleGroup[]): string {
  return listNames(groups.map((group) => (group === 'core' ? 'el core' : MUSCLE_GROUP_LABELS[group].toLowerCase())))
}

/**
 * Qué hace con el nuevo junto a los que ya hay (D-124): primero lo que llega
 * antes; lo demás, de base hasta que le toque.
 */
function planSentences(
  groups: readonly MuscleGroup[],
  deadline: DayKey,
  current: readonly { zones: MuscleGroup[]; deadline: DayKey }[],
  today: DayKey,
): string[] {
  if (current.length === 0) return [describeFocusEffect(groups)]
  const goals = [...current.map((item, index) => asGoal(`current-${index}`, item.zones, item.deadline, today)), asGoal('new', groups, deadline, today)]
  const plan = focusPlan(goals, today)
  const mine = plan.find((item) => item.goal.id === 'new')!
  const others = plan.filter((item) => item.goal.id !== 'new')
  if (mine.phase === 'base') {
    const first = others.find((item) => item.phase === 'principal')
    return [
      `Como ${first ? zones(first.goal.groups) : 'el otro'} llega antes, primero priorizo eso${first ? ` hasta el ${formatDayInSentence(first.goal.deadline)}` : ''}.`,
      `${capitalize(zones(groups))} lo mantengo de base, con algo más de series, y desde el ${formatDayInSentence(mine.priorityFrom)} paso a priorizarlo: más series y ${groups.length === 1 ? 'un ejercicio de esa zona' : 'ejercicios de esas zonas'} en cada sesión donde encajen.`,
    ]
  }
  const toBase = others.filter((item) => item.phase === 'base')
  if (toBase.length > 0) {
    return [
      `Este llega antes, así que va primero. ${describeFocusEffect(groups)}`,
      `${capitalize(zones(toBase[0].goal.groups))} pasa a base hasta el ${formatDayInSentence(toBase[0].priorityFrom)}, y entonces vuelvo a priorizarlo.`,
    ]
  }
  return [describeFocusEffect(groups), 'Los dos llegan pronto, así que trabajo los dos a la vez.']
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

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
    ...planSentences(request.groups, deadline, profile.focusGoals, briefing.dayKey),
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
