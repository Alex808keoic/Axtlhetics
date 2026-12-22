/**
 * Leer un enfoque (D-123): de lo que el usuario escribe —«quiero un six pack
 * para el verano», «este mes me quiero centrar en los brazos»— a zonas, si es
 * estético y, si lo dice, el plazo.
 *
 * Como la nota de salud (D-064), el modelo de lenguaje no decide nada:
 * **clasifica** en identificadores conocidos. Lo que se hace con las zonas lo
 * deciden las reglas (más series, un ejercicio de la zona en cada sesión). Sale
 * solo el texto, por la ruta de siempre (`/api/axis-ai`), sin nombre ni
 * briefing, y no se guarda en ningún servidor. Sin red, con la ruta caída o con
 * una respuesta que no se entiende, se lee aquí con una lista de palabras.
 *
 * Lo leído nunca se guarda solo: el usuario lo ve («Lo he entendido así»), lo
 * corrige y lo confirma.
 */

import { detectCrisis } from '../axis/conversation/crisis'
import { listNames } from '../shared/text'
import { MUSCLE_GROUP_LABELS, type MuscleGroup } from '../workouts/types'
import {
  FOCUS_GROUP_ORDER,
  FOCUS_HORIZON_ORDER,
  MAX_FOCUS_GROUPS,
  MAX_FOCUS_TEXT_LENGTH,
  type FocusHorizon,
} from './focus-goals'

export type FocusReading = {
  groups: MuscleGroup[]
  aesthetic: boolean
  /** El plazo, si el texto lo dice («para el verano», «este mes»); si no, `null`. */
  horizon: Exclude<FocusHorizon, 'fecha'> | null
  /** `model`: lo leyó el modelo; `local`: la lista de palabras. */
  source: 'model' | 'local'
  /** Hay señal de riesgo para la vida (D-127): se avisa, se lee solo en el dispositivo y se guarda igual. */
  crisis?: boolean
}

/** La intención con la que viaja por la ruta: no es ninguna de la conversación. */
export const FOCUS_READING_INTENT = 'focus_goal'

/** Cuánto se espera al modelo antes de leerlo en el dispositivo. */
export const FOCUS_READING_TIMEOUT_MS = 8000

const HORIZONS = FOCUS_HORIZON_ORDER.filter((horizon): horizon is Exclude<FocusHorizon, 'fecha'> => horizon !== 'fecha')

export function focusReadingSystemPrompt(): string {
  return [
    'Eres el lector de objetivos de AXIS, el entrenador de AXTHLETICS. No aconsejas: clasificas.',
    'Recibes un JSON con `question`: lo que el usuario quiere conseguir con su cuerpo, con sus palabras.',
    `Zonas posibles: ${FOCUS_GROUP_ORDER.map((group) => `${group} (${MUSCLE_GROUP_LABELS[group].toLowerCase()})`).join(', ')}.`,
    `Elige las zonas que hay que entrenar más para conseguirlo, de 1 a ${MAX_FOCUS_GROUPS}. Abdominales, six pack, tableta, oblicuos o barriga son core. Bíceps, tríceps y antebrazos son brazos. Cuádriceps, isquios, gemelos y muslos son piernas. Trapecios son hombros. «Parecer más fuerte» o «más grande» sin zona: pecho, espalda y hombros. «Saltar más» o «correr más rápido»: piernas y gluteos.`,
    'aesthetic es true si habla de cómo se ve (six pack, definir, marcar, que se note, parecer, aspecto, perder barriga); false si habla de fuerza, músculo o rendimiento.',
    `horizon es el plazo solo si el texto lo dice: ${HORIZONS.join(', ')} («este mes» es 1_mes, «el año que viene» es 1_ano, «para la playa» es verano). Si no lo dice, null.`,
    'No supongas nada que no diga. Si no habla de ninguna zona ni de nada que se entrene, groups es [].',
    'Devuelve SOLO un objeto JSON con esta forma, usando solo los identificadores de las listas:',
    '{"message": "ok", "action": {"groups": ["core"], "aesthetic": true, "horizon": "verano"}}',
  ].join('\n')
}

export type FocusReadingRequest = {
  system: string
  question: string
  briefing: Record<string, never>
  domain: { text: string; intent: typeof FOCUS_READING_INTENT; proposedTarget: null }
}

/** La petición: el contrato de la ruta, con el texto como pregunta y nada más. */
export function buildFocusReadingRequest(text: string): FocusReadingRequest {
  return {
    system: focusReadingSystemPrompt(),
    question: text.trim().slice(0, MAX_FOCUS_TEXT_LENGTH),
    briefing: {},
    domain: { text: '', intent: FOCUS_READING_INTENT, proposedTarget: null },
  }
}

/**
 * Lo que devuelve la ruta, o `null` si no vale. Solo identificadores conocidos,
 * en el orden de siempre y como mucho `MAX_FOCUS_GROUPS`; un plazo desconocido es `null`.
 */
export function readFocusReply(payload: unknown): FocusReading | null {
  if (typeof payload !== 'object' || payload === null) return null
  const action = (payload as Record<string, unknown>).action
  if (typeof action !== 'object' || action === null) return null
  const { groups, aesthetic, horizon } = action as Record<string, unknown>
  if (!Array.isArray(groups) || typeof aesthetic !== 'boolean') return null
  return {
    groups: FOCUS_GROUP_ORDER.filter((group) => groups.includes(group)).slice(0, MAX_FOCUS_GROUPS),
    aesthetic,
    horizon: HORIZONS.find((item) => item === horizon) ?? null,
    source: 'model',
  }
}

// ---------------------------------------------------------------------------
// Sin modelo: una lista de palabras
// ---------------------------------------------------------------------------

const GROUP_TERMS: Record<MuscleGroup, RegExp> = {
  pecho: /\bpecho|pectoral/,
  espalda: /espalda|dorsal/,
  hombros: /hombro|deltoid|trapecio/,
  brazos: /brazo|bicep|tricep/,
  core: /abdom|\babs\b|six ?pack|sixpack|tableta|\bcore\b|oblicu|barriga|tripa|vientre/,
  piernas: /pierna|cuadricep|isquio|gemelo|muslo|pantorrilla|\bsalt/,
  gluteos: /gluteo|\bculo\b|trasero/,
}

/** «Tren superior», «parecer más fuerte»: varias zonas de una vez. */
const UPPER_BODY = /tren superior|parte de arriba/
const LOWER_BODY = /tren inferior|parte de abajo/
const BIGGER = /mas (fuerte|grande|ancho|mazado|musculoso|cuadrado)|mazarme|ponerme (fuerte|grande|cuadrado|mazado)/

const AESTHETIC = /six ?pack|sixpack|tableta|defini|marca|que se (me )?(vea|note)|parecer|aspecto|estetic|lucir|perder (grasa|barriga|tripa)|cuerpo de playa/

const HORIZON_TERMS: readonly [Exclude<FocusHorizon, 'fecha'>, RegExp][] = [
  ['verano', /verano|playa/],
  ['6_meses', /(seis|6) meses|medio ano/],
  ['3_meses', /(tres|3) meses|trimestre/],
  ['2_meses', /(dos|2) meses/],
  ['1_ano', /(un|1) ano\b|este ano|proximo ano|ano que viene/],
  ['1_mes', /este mes|(un|1) mes\b|proximo mes|mes que viene/],
]

function normalize(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/** El plazo que dice el texto, o `null`. */
export function detectFocusHorizon(text: string): Exclude<FocusHorizon, 'fecha'> | null {
  const normalized = normalize(text)
  return HORIZON_TERMS.find(([, pattern]) => pattern.test(normalized))?.[0] ?? null
}

/** Las zonas que nombra el texto, sin modelo. */
export function detectFocusGroups(text: string): MuscleGroup[] {
  const normalized = normalize(text)
  const named = new Set(FOCUS_GROUP_ORDER.filter((group) => GROUP_TERMS[group].test(normalized)))
  if (UPPER_BODY.test(normalized)) for (const group of ['pecho', 'espalda', 'hombros'] as const) named.add(group)
  if (LOWER_BODY.test(normalized)) for (const group of ['piernas', 'gluteos'] as const) named.add(group)
  if (named.size === 0 && BIGGER.test(normalized)) for (const group of ['pecho', 'espalda', 'hombros'] as const) named.add(group)
  return FOCUS_GROUP_ORDER.filter((group) => named.has(group)).slice(0, MAX_FOCUS_GROUPS)
}

/** La lectura del dispositivo: sencilla, pero nunca deja el texto sin leer. */
export function detectFocusReading(text: string): FocusReading {
  return {
    groups: detectFocusGroups(text),
    aesthetic: AESTHETIC.test(normalize(text)),
    horizon: detectFocusHorizon(text),
    source: 'local',
  }
}

// ---------------------------------------------------------------------------
// Transporte
// ---------------------------------------------------------------------------

/** Lee un enfoque contra la ruta del mismo origen; ante cualquier fallo, en el dispositivo. Nunca lanza. */
export function createFocusReader(
  endpoint: string,
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): (text: string) => Promise<FocusReading> {
  return async (text) => {
    const local = detectFocusReading(text)
    // Con señal de crisis (D-127) el texto no sale del dispositivo esa vez: se lee aquí y se avisa.
    if (detectCrisis(text)) return { ...local, crisis: true }
    const timeout = new AbortController()
    const timer = setTimeout(() => timeout.abort(), FOCUS_READING_TIMEOUT_MS)
    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildFocusReadingRequest(text)),
        signal: timeout.signal,
      })
      if (response.ok) {
        const reading = readFocusReply(await response.json())
        // Un modelo que no encuentra zona donde la lista sí la ve no deja el texto sin leer.
        if (reading && reading.groups.length > 0) return { ...reading, horizon: reading.horizon ?? local.horizon }
        if (reading && local.groups.length === 0) return reading
      }
    } catch {
      // Sin red, ruta caída o tiempo agotado: se lee aquí.
    } finally {
      clearTimeout(timer)
    }
    return local
  }
}

// ---------------------------------------------------------------------------
// Lo que AXIS dice de lo leído
// ---------------------------------------------------------------------------

function groupNames(groups: readonly MuscleGroup[]): string {
  return listNames(groups.map((group) => (group === 'core' ? 'el core' : MUSCLE_GROUP_LABELS[group].toLowerCase())))
}

/** Qué cambia en los entrenos, en una frase. */
export function describeFocusEffect(groups: readonly MuscleGroup[]): string {
  if (groups.length === 0) return ''
  return `Priorizo ${groupNames(groups)}: más series a la semana y ${groups.length === 1 ? 'un ejercicio de esa zona' : 'ejercicios de esas zonas'} en cada sesión donde encajen.`
}

/**
 * Lo que se ve depende también de la grasa (D-123): se dice una vez, con
 * sinceridad. Nunca dietas ni déficit; a un menor, comer suficiente (D-066).
 */
export function aestheticNote(groups: readonly MuscleGroup[], age: number | null): string {
  const minor = age !== null && age < 18
  const what = groups.includes('core')
    ? 'Que se marquen los abdominales depende sobre todo de la grasa que los cubre, no solo del músculo.'
    : 'Que se vea más definido depende también de la grasa que cubre el músculo, no solo de entrenarlo.'
  const mine = 'Yo me encargo de que el músculo crezca y esté fuerte;'
  const rest = minor
    ? 'lo demás lo hacen dormir bien, comer suficiente y crecer. A tu edad, nada de dietas.'
    : 'lo demás depende sobre todo de cómo comes y duermes.'
  return `${what} ${mine} ${rest}`
}

/** Lo que AXIS ha entendido, en frases cortas para enseñar antes de guardar. */
export function describeFocusReading(reading: Pick<FocusReading, 'groups' | 'aesthetic'>, age: number | null): string[] {
  if (reading.groups.length === 0) {
    return ['No he encontrado una zona que entrenar. Elige tú cuál, o cuéntamelo con otras palabras.']
  }
  return [describeFocusEffect(reading.groups), ...(reading.aesthetic ? [aestheticNote(reading.groups, age)] : [])]
}
