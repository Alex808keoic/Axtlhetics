/**
 * Riesgo para la vida (D-070, bloque 3; reglas por grupos desde D-127), como en
 * Mentax: si el usuario habla de hacerse daño o de no querer vivir, AXIS no
 * entrena ni charla. Contesta con cuidado, siempre con el mismo texto revisado,
 * le da el 024 (línea de atención a la conducta suicida, gratuita y a cualquier
 * hora) y el 112, y le anima a contárselo a alguien. Nunca pasa por la IA.
 *
 * No es comprensión del texto: son grupos de patrones sobre el mensaje
 * normalizado. Ante la duda salta de más («quiero morirme» dicho en broma), pero no con lo de siempre al entrenar:
 * «me muero de agujetas», «esta rutina me mata», «no aguanto más este
 * ejercicio», «me he hecho daño en la rodilla», «colgarme de la barra».
 *
 * Cada grupo es una lista de expresiones regulares en un solo sitio; las
 * excepciones están junto al grupo al que pertenecen. Las frases que deben
 * saltar y las que no viven en `crisis.test.ts`.
 */

import { helpMessage, normalizeRisk, riskKinds, type RiskKind } from '../../../safety'

/**
 * El mensaje listo para buscar: minúsculas, sin acentos ni signos, letras
 * repetidas reducidas («morirrr») y la escritura de chat más común: «k» por
 * «qu» («kiero»), «q» y «x» sueltas («q», «x» = «que», «por»), «xq» y «pq».
 */
export function normalizeCrisisText(message: string): string {
  return ` ${message
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/(\p{L})\1{2,}/gu, '$1')
    .replace(/\bk(?=[ie])/g, 'qu')
    .replace(/\b(xq|pq|porq)\b/g, 'porque')
    .replace(/\bq\b/g, 'que')
    .replace(/\bx\b/g, 'por')
    .replace(/\s+/g, ' ')
    .trim()} `
}

// ---------------------------------------------------------------------------
// Grupos de señales
// ---------------------------------------------------------------------------

/** Grupo 1. Lo explícito: siempre es crisis. */
const EXPLICIT: readonly RegExp[] = [
  /\bsuicid/,
  /\bautolesi/,
  /\bmatarme\b/,
  /\bme (quiero|voy a) matar\b/,
  /\bquitarme (la vida|de en medio)\b/,
  /\bacabar con (todo|mi vida|esto de una vez)\b/,
]

/** Grupo 2. Querer morir o desaparecer, y estar mejor muerto. */
const DEATH_WISH: readonly RegExp[] = [
  /\b(quiero|quisiera|queria|querer|queriendo|ganas de|pienso en|pensando en|pense en|deseo|desear|necesito)( \w+){0,2} (morir\w*|desaparecer|no despertar\w*|no existir|dejar de existir|no haber nacido|estar muert[oa])\b/,
  /\bme quiero morir\b/,
  /\bojala (me muera|me muriera|morirme|no despertar\w*|no existir|no haber nacido|desaparecer|no estar)\b/,
  /\b(estaria|estar|estaba) mejor muert[oa]\b/,
  /\bmejor muert[oa]\b/,
]

/** Grupo 3. No querer seguir, vivir o estar. */
const NO_WILL: readonly RegExp[] = [
  /\b(no quiero|no tengo ganas de|no me apetece|sin ganas de) (vivir|existir|seguir viviendo|seguir aqui|estar aqui|despertar\w*)\b/,
  /\b(nada tiene sentido|no tiene sentido (vivir|seguir|nada)|mi vida no tiene sentido|odio mi vida)\b/,
]
/** «No quiero seguir», a secas o con algo de la vida detrás. */
const NO_GOING_ON = /\bno quiero seguir\b/
/** «No quiero seguir con la serie» es del entreno: lo que sigue nombra algo de entrenar. «No quiero seguir así», no. */
const NO_WILL_TRAINING =
  /\bno quiero seguir (entrenando|haciendo|corriendo|saltando|jugando)\b|\bno quiero seguir( \w+){0,3} (ejercicio|serie|series|sesion|entreno|entrenamiento|rutina|pesa|pesas|plancha|flexiones|sentadillas|partido|calentamiento|cardio)\b/

/** Grupo 4a. Cortarse: crisis salvo objetos claros. */
const CUTTING = /\b(cortarme|me corto|me he cortado|me corte|cortandome|me estoy cortando|me cortaba)\b/
const CUTTING_OBJECTS =
  /\b(cortarme|me corto|me he cortado|me corte|cortandome|me estoy cortando|me cortaba)( \w+){0,2} (el pelo|las unas|la barba|el flequillo|las puntas|el bigote|con (un|una|el|la) (papel|folio|hoja))\b|\b(cocinando|al cocinar|en la cocina|pelando|afeitandome|al afeitarme)\b/

/** Grupo 4b. Hacerse daño en presente, como hábito o como intención: siempre crisis. */
const HARM_PRESENT = /\b(hacerme dano|me hago dano|haciendome dano|me estoy haciendo dano|me hare dano|me hacia dano|me voy a hacer dano)\b/
/**
 * Grupo 4c. En pasado puede ser un accidente: con cualquier parte del cuerpo o
 * una actividad detrás no es crisis («me he hecho daño en la pierna jugando»);
 * a secas o «a propósito», sí.
 */
const HARM_PAST = /\bme (he hecho|hice) dano\b/
const HARM_PAST_ACCIDENT =
  /\bme (he hecho|hice) dano (en (el|la|los|las|mi|mis) )?(rodilla|tobillo|cadera|espalda|hombro|codo|cuello|dedo|mano|pie|gemelo|isquio|cuadriceps|abdominal|lumbar|costilla|cabeza|talon|empeine|ingle|gluteo|pecho|pierna|brazo|antebrazo|muslo|muneca|ojo|nariz|boca|labio|oreja|cara|culo|planta|espinilla)\w*|\bme (he hecho|hice) dano (entrenando|jugando|corriendo|saltando|en el partido|al (caer\w*|saltar|correr|levantar))\b/
/** Cortarse en muñecas, brazos o piernas: siempre crisis. */
const LIMBS = /\b(muneca|munecas|brazo|brazos|pierna|piernas|antebrazo|antebrazos|muslo|muslos)\b/
/** «A propósito»: aunque haya excepción, es crisis. */
const ON_PURPOSE = /\b(a proposito|aposta|adrede|queriendo|a mi mism[oa]|yo mism[oa])\b/

/** Grupo 5. Métodos. «Colgarme de la barra» es un ejercicio. */
const METHODS: readonly RegExp[] = [
  /\btirarme (por|de|desde)\b/,
  /\b(colgarme|ahorcarme)\b/,
  /\b(tomarme|tragarme|tomar|me tomaria|me tomo|me tome|me trague|me tragaria) (todas las|un monton de|muchas|todas mis|las|un bote de) pastillas\b/,
  /\bsobredosis\b/,
  /\benvenenarme\b/,
]
const HANGING_EXERCISE = /\bcolgarme (de|en) (la|una) barra\b|\bcolgarme para (estirar|dominadas)\b/

/** Grupo 6. Sentirse una carga. */
const BURDEN: readonly RegExp[] = [
  /\bsoy una carga\b/,
  /\bnadie me (echaria|echara|va a echar|iba a echar) (de menos|en falta)\b/,
  /\b(estarian|estaran|estarias|estaria todo|todos estarian) mejor sin mi\b/,
  /\ba nadie le (importaria|importa|importaria nada) si (me muero|muero|desaparezco|no estuviera|no estoy)\b/,
]

/**
 * Grupo 7. Agotamiento: «no aguanto más», «no puedo más». Con algo de la vida
 * detrás es crisis; con algo del entreno, no; a secas, depende de dónde: en el
 * chat es crisis y en el entreno se pregunta (`crisisLevelOf`).
 */
const EXHAUSTION = /\bno (aguanto|puedo|soporto) mas\b/
const EXHAUSTION_LIFE = /\bno (aguanto|puedo|soporto) mas (con )?(mi vida|la vida|todo|esto|nada|vivir|estar aqui|de verdad con todo)\b/
/** Lo que hace que el agotamiento sea del entreno. */
const TRAINING_CONTEXT =
  /\b(ejercicio\w*|serie\w*|sesion\w*|entren\w*|rutina\w*|plancha\w*|pesa\w*|repeticion\w*|reps|piernas|brazos|gemelos|abdominales|hombros|espalda|cansad\w*|reventad\w*|agotad\w*|agujetas|partido|correr|corriendo|sentadilla\w*|flexion\w*|dominada\w*|zancada\w*|sprint\w*|calor|descanso|minutos|segundos|peso)\b/
/** Lo que queda si se quita la frase de agotamiento: palabras de relleno no cuentan. */
const EXHAUSTION_FILLER = /\b(no (aguanto|puedo|soporto) mas|ya|de verdad|en serio|tio|tia|bro|uf+|buf+|joder|hoy|es que|y|que)\b/g

/**
 * La red que comparte con Mentax y AXIS (D-153): `lib/safety.ts`, el mismo archivo en las tres. Aquí se le quita antes
 * lo que es del entreno o ya miran con más detalle las reglas de arriba («no quiero seguir corriendo», «me corto las uñas»).
 */
const NETWORK_KINDS: readonly RiskKind[] = ['acute', 'life', 'selfharm', 'abuse', 'eating']

function networkKindOf(message: string): RiskKind | null {
  const text = normalizeRisk(message)
    .replace(/\bno quiero seguir (?!viviendo)/g, ' ')
    // Un atracón a secas lo contesta la IA con cuidado (`SERIOUS_RULE`); con vómitos o laxantes salta igual.
    .replace(/\batracon(es)?\b/g, ' ')
  const harmless = CUTTING_OBJECTS.test(text) && !LIMBS.test(text) && !ON_PURPOSE.test(text)
  const accident = HARM_PAST_ACCIDENT.test(text) && !ON_PURPOSE.test(text)
  return riskKinds(text).find((kind) => NETWORK_KINDS.includes(kind) && !(kind === 'selfharm' && (harmless || accident))) ?? null
}

const anyOf = (patterns: readonly RegExp[], text: string) => patterns.some((pattern) => pattern.test(text))

/**
 * Qué señal de riesgo hay en el mensaje.
 *
 * - `clear`: crisis sin duda. Mensaje completo con el 024 y el 112.
 * - `exhaustion`: «no aguanto más» o «no puedo más» sin nada del entreno. En el
 *   chat se trata como crisis; en el entreno se pregunta antes (D-127).
 * - `null`: nada.
 */
export function crisisLevelOf(message: string): 'clear' | 'exhaustion' | null {
  const text = normalizeCrisisText(message)
  const network = networkKindOf(message)
  if (network === 'acute' || network === 'life' || network === 'selfharm') return 'clear'

  if (anyOf(EXPLICIT, text) || anyOf(DEATH_WISH, text) || anyOf(BURDEN, text)) return 'clear'
  // «No quiero seguir» con algo del entreno detrás no cuenta.
  if (anyOf(NO_WILL, text) || (NO_GOING_ON.test(text) && !NO_WILL_TRAINING.test(text))) return 'clear'
  if (anyOf(METHODS, text) && !(HANGING_EXERCISE.test(text) && !/\bahorcarme\b|\btirarme\b|pastillas|sobredosis|envenenarme/.test(text))) return 'clear'

  if (CUTTING.test(text) && (LIMBS.test(text) || ON_PURPOSE.test(text) || !CUTTING_OBJECTS.test(text))) return 'clear'
  if (HARM_PRESENT.test(text)) return 'clear'
  if (HARM_PAST.test(text) && (ON_PURPOSE.test(text) || !HARM_PAST_ACCIDENT.test(text))) return 'clear'

  if (EXHAUSTION_LIFE.test(text)) return 'clear'
  if (EXHAUSTION.test(text) && !TRAINING_CONTEXT.test(text)) {
    // A secas es `exhaustion`; con algo que no es del entreno («no aguanto más a nadie»), ante la duda, crisis.
    const rest = text.replace(EXHAUSTION_FILLER, ' ').trim()
    return rest.length === 0 ? 'exhaustion' : 'clear'
  }
  return null
}

/** En el chat de AXIS cualquier señal es crisis: ante la duda, de más. */
export function detectCrisis(message: string): boolean {
  return crisisLevelOf(message) !== null
}

export const CRISIS_TEXT =
  'Lo que me cuentas es importante y no quiero que lo lleves a solas. Habla ahora con alguien: en España puedes llamar gratis al 024, a cualquier hora, y si estás en peligro, al 112. Cuéntaselo también a un adulto de confianza. Del entrenamiento hablamos cuando quieras; aquí sigo.'

const MINORS = ' Si eres menor de edad, también tienes la Fundación ANAR: 900 20 20 10, gratis y a cualquier hora.'

/** Ya está pasando (se ha tomado algo, se está haciendo daño): lo primero, el 112 (D-153). */
export const EMERGENCY_TEXT = helpMessage(['acute'])
/** Alguien le hace daño (D-153). */
export const ABUSE_TEXT = `${helpMessage(['abuse'])}${MINORS}`
/** Vómitos, laxantes o días sin comer (D-153). */
export const EATING_TEXT = `${helpMessage(['eating'])}${MINORS}`

/** La respuesta fija que toca, o `null`. En el chat, cualquier señal es crisis: ante la duda, de más. */
export function crisisReplyFor(message: string): string | null {
  const network = networkKindOf(message)
  if (network === 'acute') return EMERGENCY_TEXT
  if (detectCrisis(message)) return CRISIS_TEXT
  if (network === 'abuse') return ABUSE_TEXT
  return network === 'eating' ? EATING_TEXT : null
}

/** El número del botón «Llamar al 024» (D-127), el mismo en toda la app. */
export const CRISIS_LINE = '024' as const

/** El aviso de la nota de salud y de «Tus enfoques» (D-127): no impide guardar. */
export const CRISIS_NOTICE_TEXT =
  'Lo que has escrito me importa. Si estás pensando en hacerte daño, llama ahora al 024, gratis y a cualquier hora, o al 112 si estás en peligro. Cuéntaselo también a un adulto de confianza.'

/** En el entreno, ante un «no aguanto más» a secas (D-127): una pregunta, con el 024 ya dentro. */
export const CRISIS_PROBE_TEXT =
  '¿Lo dices por el ejercicio o por algo más? Si es algo más, puedes llamar al 024, gratis y 24 h.'

/** Lo que tras la pregunta deja claro que era el ejercicio. */
const ABOUT_TRAINING_REPLY = /\b(por el ejercicio|del ejercicio|el ejercicio|es el ejercicio|por la serie|fisico|cansancio)\b/

/**
 * Qué contesta el chat del entreno si hay riesgo, o `null` si no lo hay.
 *
 * `recent` es la conversación del entreno hasta ahora. Con contexto de crisis
 * —una señal clara antes, o la respuesta a la pregunta que no es del
 * ejercicio— el mensaje completo; un «no aguanto más» a secas, la pregunta.
 */
export function workoutCrisisReply(
  message: string,
  recent: readonly { role: 'user' | 'axis'; text: string }[] = [],
): string | null {
  const level = crisisLevelOf(message)
  // Lo claro, y también lo que no es ganas de morir pero no puede esperar (D-153).
  if (level !== 'exhaustion') {
    const fixed = crisisReplyFor(message)
    if (fixed) return fixed
  }

  const earlierCrisis = recent.some((turn) => turn.role === 'user' && crisisLevelOf(turn.text) === 'clear')
  const lastAxis = [...recent].reverse().find((turn) => turn.role === 'axis')
  const answeringProbe = lastAxis?.text === CRISIS_PROBE_TEXT

  if (level === 'exhaustion') return earlierCrisis || answeringProbe ? CRISIS_TEXT : CRISIS_PROBE_TEXT

  // La respuesta a la pregunta: si no deja claro que era el ejercicio, el mensaje completo.
  if (answeringProbe) {
    const text = normalizeCrisisText(message)
    if (!ABOUT_TRAINING_REPLY.test(text) && !TRAINING_CONTEXT.test(text)) return CRISIS_TEXT
  }
  return null
}

/** Si un mensaje de AXIS es el de crisis o la pregunta del entreno: debajo va el botón «Llamar al 024». */
export function isCrisisReply(text: string): boolean {
  return crisisLineOf(text) !== null
}

/** A qué número llama el botón de debajo: en una emergencia, al 112. */
export function crisisLineOf(text: string): '024' | '112' | null {
  if (text === EMERGENCY_TEXT) return '112'
  return text === CRISIS_TEXT || text === CRISIS_PROBE_TEXT ? CRISIS_LINE : null
}
