/**
 * «Esta semana no tengo baloncesto» (D-112).
 *
 * Una semana sin una actividad semanal: se lee qué deporte y qué semana, y la
 * respuesta propone quitarlo con su botón de confirmar. No cambia nada solo.
 * «Hoy no hay baloncesto» sigue siendo lo de siempre (D-022): solo cuenta hoy.
 */

import type { SkipWeek } from '../../profile/skips'
import type { AxisBriefing } from '../briefing'
import { normalizeQuestion } from './intents'
import type { AxisAnswer } from './types'

export type WeekSkipRequest = { name: string; week: SkipWeek }

const NEXT_WEEK = /\b(la semana que viene|semana que viene|la proxima semana|proxima semana|la siguiente semana|siguiente semana)\b/
const THIS_WEEK = /\besta semana\b/
const NOT_HAPPENING =
  /\b(no (hay|tengo|juego|voy|entreno|habra|tendre|jugare|ire)|se (cancela|cancelo|suspende|suspendio|cae|cayo|anula|anulo)|(cancelad|suspendid|anulad)\w*)\b/
const GENERIC_TERMS = /\b(partido|entreno|entrenamiento|deporte)\b/

/**
 * Qué deporte y qué semana, o `null`. Tiene que decir la semana y que no hay;
 * el deporte, por su nombre, o «partido»/«entreno» si solo practica uno.
 */
export function detectWeekSkip(message: string, sportNames: readonly string[]): WeekSkipRequest | null {
  const text = normalizeQuestion(message)
  const week: SkipWeek | null = NEXT_WEEK.test(text) ? 'next' : THIS_WEEK.test(text) ? 'this' : null
  if (!week || !NOT_HAPPENING.test(text)) return null
  const named = sportNames.filter((name) => text.includes(normalizeQuestion(name)))
  if (named.length === 1) return { name: named[0], week }
  if (named.length === 0 && sportNames.length === 1 && GENERIC_TERMS.test(text)) return { name: sportNames[0], week }
  return null
}

/** La respuesta: lo propone con su botón, o dice por qué no hay nada que quitar. */
export function answerWeekSkip(request: WeekSkipRequest, briefing: AxisBriefing): AxisAnswer {
  const sport = briefing.weeklySports?.find((item) => item.name === request.name)
  const state = sport ? (request.week === 'this' ? sport.thisWeek : sport.nextWeek) : 'none'
  const name = request.name.toLowerCase()
  const when = request.week === 'this' ? 'esta semana' : 'la semana que viene'
  const plain = (text: string): AxisAnswer => ({ text, intent: 'sport_today', unknown: false, proposedTarget: null })

  if (state === 'none') {
    return plain(
      request.week === 'this'
        ? `Esta semana ya no te queda ${name}, así que no hay nada que quitar.`
        : `La semana que viene no tienes ${name} en el calendario.`,
    )
  }
  if (state === 'skipped') return plain(`Ya lo tengo: ${when} no hay ${name}.`)

  const text = `Entendido: ${when} sin ${name}. Cuando lo confirmes, reorganizo la semana contando con ese día libre; las demás semanas sigue como siempre.`
  return {
    text,
    intent: 'sport_today',
    unknown: false,
    verdict: 'accept',
    proposedTarget: null,
    proposedReason: text,
    proposedEffect: { kind: 'skip_activity', activityName: request.name, week: request.week },
  }
}
