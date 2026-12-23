/**
 * AXIS durante el entreno (D-104): un chat escrito que sabe qué ejercicio y qué
 * serie tocan.
 *
 * El reparto es el de siempre: el motor **decide** y la IA, si la hay, solo
 * **redacta** lo que el motor no sabe contestar. Las dos cosas que el chat
 * puede hacer —cambiar el ejercicio y apuntar una sensación— las decide siempre
 * este módulo, nunca el modelo:
 *
 * - **Cambiar el ejercicio** se propone con botones (las alternativas de D-095);
 *   no cambia nada hasta pulsar uno.
 * - **Apuntar una sensación** se hace directamente, porque no cambia el
 *   entrenamiento: queda en las notas de la sesión y se puede quitar.
 *
 * Puro: sin React, sin red, sin almacenamiento.
 */

import type { CareZone } from '../profile/types'
import { CARE_ZONE_LABELS } from '../profile/types'
import { cutAtSentence } from './conversation/history'
import { PROFESSIONAL_PHRASE } from './personality'
import { checkModelText, tidyForm, trimToLength, type ModelTextRejection } from './safety'
import { restRemaining } from '../shared/rest'
import {
  currentEntry,
  nextEntry,
  type ActiveExerciseEntry,
  type ActiveWorkout,
} from '../workouts/active-workout'
import { findExercise, isCardioExercise } from '../workouts/catalog'
import { formatMinutes } from '../workouts/history'
import type { SwapReason } from '../workouts/swap'
import { sideWordFor } from '../workouts/types'

// ---------------------------------------------------------------------------
// Qué se ha dicho
// ---------------------------------------------------------------------------

/** El riesgo para la vida va antes que todo lo del entreno (D-127): vive con el del chat, en un solo sitio. */
export { CRISIS_PROBE_TEXT, workoutCrisisReply } from './conversation/crisis'

export type WorkoutChatIntent =
  /** Dolor agudo, mareo, pecho, falta de aire: se para. */
  | { kind: 'stop' }
  /** Una molestia: se apunta y se ofrece cambiar por algo que no la cargue. */
  | { kind: 'pain'; zone: CareZone | null }
  | { kind: 'swap'; reason: SwapReason }
  | { kind: 'how' }
  | { kind: 'rest' }
  | { kind: 'left' }
  | { kind: 'work' }
  /** Cómo se siente: se apunta. */
  | { kind: 'note' }
  | { kind: 'other' }

export function normalizeChat(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[¿?¡!.,;:«»"()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const STOP = /\b(dolor agudo|punzante|me mareo|mareo|mareado|mareada|pecho|no puedo respirar|me ahogo|me falta el aire|taquicardia|palpitaciones|desmay)/
const PAIN = /\b(me duele|duele|dolor|molest\w*|pincha|pinchazo|tiron|lesion\w*|crujido|me he hecho dano|me hace dano)\b/
const SWAP = /\b(cambia\w*|otro ejercicio|otra cosa|sustitu\w*|alternativa\w*|en vez de|en lugar de|no puedo hacer\w*|no me sale|no tengo)\b/
const NO_GEAR = /\b(no tengo|sin) (la |el |una |un )?(pesa|mancuerna|material|silla|banco|barra|goma|banda|sitio|espacio)/
const TOO_HARD = /\b(muy|demasiado|super) (dificil|duro|exigente)\b|\bno puedo hacer\w*|\bno me sale\b|\bno llego\b/
const TOO_EASY = /\b(muy|demasiado|super) (facil|suave|flojo)\b|\bno me cuesta\b/
const DISLIKE = /\b(no me gusta\w*|odio|no soporto|no me mola\w*)\b/
const HOW = /\b(como se hace|como lo hago|como hago|como era|tecnica|postura|explica\w*|que musculos?)\b/
const REST = /\b(descanso|cuanto me queda de descanso|cuanto descanso)\b/
const LEFT = /\b(cuanto (me )?queda|cuantos ejercicios|cuantas series (me )?quedan|que (me )?queda|falta mucho|queda mucho|que viene (ahora|despues)|siguiente ejercicio)\b/
const WORK = /\b(que peso|cuanto peso|cuantas (hago|reps|repeticiones)|cuantos segundos|cuanto tiempo aguanto|que toca)\b/
const FEELING = /\b(me siento|me noto|siento|noto|estoy|voy|apunta|anota|apuntame|sensacion|hoy (voy|estoy|me))\b/
const TIRED = /\b(cansad\w*|reventad\w*|agotad\w*|muert[oa]|sin fuerza\w*|flojo|floja|sin energia|fundid\w*)\b/

const ZONE_TERMS: readonly { zone: CareZone; terms: readonly string[] }[] = [
  { zone: 'rodilla', terms: ['rodilla'] },
  { zone: 'tobillo', terms: ['tobillo'] },
  { zone: 'cadera', terms: ['cadera', 'ingle'] },
  { zone: 'espalda_baja', terms: ['espalda', 'lumbar', 'riñon', 'rinon'] },
  { zone: 'hombro', terms: ['hombro'] },
  { zone: 'codo', terms: ['codo'] },
  { zone: 'muneca', terms: ['muneca'] },
  { zone: 'cuello', terms: ['cuello', 'cervical', 'trapecio'] },
]

export function zoneIn(text: string): CareZone | null {
  const normalized = normalizeChat(text)
  return ZONE_TERMS.find((entry) => entry.terms.some((term) => normalized.includes(term)))?.zone ?? null
}

function swapReasonOf(text: string): SwapReason {
  if (NO_GEAR.test(text)) return 'sin_material'
  if (DISLIKE.test(text)) return 'no_me_gusta'
  if (TOO_EASY.test(text)) return 'muy_facil'
  if (TOO_HARD.test(text)) return 'muy_dificil'
  return 'otro'
}

/** Lo que pide el mensaje. Lo grave primero: una molestia pesa más que cualquier pregunta. */
export function understandInWorkout(message: string): WorkoutChatIntent {
  const text = normalizeChat(message)
  if (text.length === 0) return { kind: 'other' }
  if (STOP.test(text)) return { kind: 'stop' }
  if (PAIN.test(text)) return { kind: 'pain', zone: zoneIn(text) }
  if (SWAP.test(text) || NO_GEAR.test(text) || DISLIKE.test(text)) return { kind: 'swap', reason: swapReasonOf(text) }
  if (HOW.test(text)) return { kind: 'how' }
  if (REST.test(text)) return { kind: 'rest' }
  if (LEFT.test(text)) return { kind: 'left' }
  if (WORK.test(text)) return { kind: 'work' }
  if (TOO_EASY.test(text) || TOO_HARD.test(text)) return { kind: 'swap', reason: swapReasonOf(text) }
  if (FEELING.test(text) || TIRED.test(text)) return { kind: 'note' }
  return { kind: 'other' }
}

// ---------------------------------------------------------------------------
// Dónde está el entreno
// ---------------------------------------------------------------------------

export type WorkoutSituation = {
  exercise: string
  exerciseId: string
  /** La serie que toca ahora (o la siguiente, si se está descansando). */
  setNumber: number
  targetSets: number
  /** «10 reps por brazo · 5 kg», «40 s». */
  work: string
  /** Segundos de descanso que quedan, o `null` si no se está descansando. */
  restSeconds: number | null
  /** Lo hecho del ejercicio en curso: «40 s», «10-9». */
  setsDone: string[]
  next: string | null
  exercisesLeft: number
  setsLeft: number
  part: 'calentamiento' | 'entrenamiento' | 'vuelta a la calma'
  instructions: string | null
  /** Dónde se apunta lo que se diga ahora: el ejercicio y la serie recién hecha, o la que toca. */
  noteAt: { exercise: string; setNumber: number }
}

function workOf(entry: ActiveExerciseEntry): string {
  // El cardio suave, en minutos (D-120).
  if (isCardioExercise(entry.exerciseId)) return formatMinutes(entry.reps)
  const unit = entry.isTimed ? ' s' : ' reps'
  const side = entry.unilateral ? ` ${sideWordFor(findExercise(entry.exerciseId)?.category)}` : ''
  const weight = entry.weightKg !== null && entry.weightKg > 0 ? ` · ${entry.weightKg} kg` : ''
  return `${entry.reps}${unit}${side}${weight}`
}

function partOf(entry: ActiveExerciseEntry): WorkoutSituation['part'] {
  if (entry.phase === 'calentamiento') return 'calentamiento'
  if (entry.phase === 'vuelta_calma') return 'vuelta a la calma'
  return 'entrenamiento'
}

/** El entreno, en lo que AXIS necesita para contestar. `null` si ya no queda nada. */
export function workoutSituationOf(workout: ActiveWorkout, now: Date): WorkoutSituation | null {
  const entry = currentEntry(workout)
  if (!entry) return null
  const rest = restRemaining(workout.rest ?? null, now)
  const upcoming = nextEntry(workout)
  const remaining = workout.entries.slice(workout.exerciseIndex)
  const setsLeft = remaining.reduce((total, item) => total + Math.max(0, item.targetSets - item.sets.length), 0)

  // Descansando tras una serie, lo que se cuente va con esa serie, aunque fuera del ejercicio anterior.
  const justDone = rest && workout.lastSet ? workout.entries[workout.lastSet.exerciseIndex] : undefined
  const noteAt =
    justDone && justDone.sets.length > 0
      ? { exercise: justDone.name, setNumber: justDone.sets.length }
      : { exercise: entry.name, setNumber: Math.min(entry.sets.length + 1, entry.targetSets) }

  return {
    exercise: entry.name,
    exerciseId: entry.exerciseId,
    setNumber: Math.min(entry.sets.length + 1, entry.targetSets),
    targetSets: entry.targetSets,
    work: workOf(entry),
    restSeconds: rest ? rest.remainingSeconds : null,
    setsDone: entry.sets.map((set) =>
      set.left !== undefined && set.right !== undefined && set.left !== set.right
        ? `${set.left}-${set.right}`
        : isCardioExercise(entry.exerciseId)
          ? formatMinutes(set.reps)
          : `${set.reps}${entry.isTimed ? ' s' : ''}`,
    ),
    next: upcoming?.name ?? null,
    exercisesLeft: remaining.length,
    setsLeft,
    part: partOf(entry),
    instructions: findExercise(entry.exerciseId)?.instructions ?? null,
    noteAt,
  }
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds))
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`
}

// ---------------------------------------------------------------------------
// Qué contesta AXIS
// ---------------------------------------------------------------------------

export type WorkoutChatAnswer = {
  text: string
  /** Lo que se apunta en las notas de la sesión, si se apunta algo. */
  note: string | null
  /** El cambio de ejercicio que se ofrece, con sus botones. */
  swap: { reason: SwapReason; zone: CareZone | null } | null
}

export type WorkoutChatOptions = {
  /** Si el ejercicio en curso se puede cambiar ahora (no con el cronómetro en marcha, D-095). */
  canSwap: boolean
  /** Cuántas alternativas hay para ese motivo. */
  swapOptions: (reason: SwapReason, zone: CareZone | null) => number
}

const SWAP_LEADS: Record<SwapReason, string> = {
  sin_material: 'Vale, sin ese material. Estos hacen el mismo trabajo:',
  muy_dificil: 'Vale, uno más asequible que trabaje lo mismo:',
  muy_facil: 'Vale, uno más exigente que trabaje lo mismo:',
  no_me_gusta: 'Vale, otro que trabaje lo mismo:',
  otro: 'Vale. Estos trabajan lo mismo:',
  molestia: 'Si es una molestia, cámbialo por uno que no la cargue:',
}

const NOTE_LIMIT = 200

function quoted(message: string): string {
  const text = message.trim().replace(/\s+/g, ' ')
  return text.length > NOTE_LIMIT ? `${text.slice(0, NOTE_LIMIT - 1)}…` : text
}

function swapOffer(
  reason: SwapReason,
  zone: CareZone | null,
  options: WorkoutChatOptions,
  lead: string,
): Pick<WorkoutChatAnswer, 'text' | 'swap'> {
  if (!options.canSwap) return { text: 'Para primero el cronómetro y te lo cambio.', swap: null }
  if (options.swapOptions(reason, zone) === 0) {
    if (reason === 'muy_facil') {
      return { text: 'Los más exigentes todavía son un salto grande. Sigue con este y haz alguna repetición más: así llegas antes.', swap: null }
    }
    return {
      text: 'No encuentro uno que encaje hoy con tu material y lo que cuidas. Si no puedes hacerlo, sáltalo desde «Cambiar ejercicio».',
      swap: null,
    }
  }
  return { text: lead, swap: { reason, zone } }
}

export function answerInWorkout(
  message: string,
  intent: WorkoutChatIntent,
  situation: WorkoutSituation,
  options: WorkoutChatOptions,
): WorkoutChatAnswer {
  const { exercise, setNumber, targetSets, work } = situation
  const where = `${situation.noteAt.exercise}, serie ${situation.noteAt.setNumber}`
  switch (intent.kind) {
    case 'stop':
      return {
        text: 'Para ahora. Un dolor agudo, mareo, falta de aire o algo en el pecho no se entrena: deja la sesión, siéntate y, si no se pasa en unos minutos, pide ayuda médica.',
        note: quoted(message),
        swap: null,
      }
    case 'pain': {
      const zone = intent.zone ? ` en ${CARE_ZONE_LABELS[intent.zone].toLowerCase()}` : ''
      const offer = swapOffer('molestia', intent.zone, options, SWAP_LEADS.molestia)
      return {
        text: `Apuntado: molestia${zone} en ${where}. Si es un dolor agudo o va a más, para aquí. ${offer.text}`,
        note: quoted(message),
        swap: offer.swap,
      }
    }
    case 'swap': {
      const offer = swapOffer(intent.reason, null, options, SWAP_LEADS[intent.reason])
      return { ...offer, note: null }
    }
    case 'how':
      return {
        text: situation.instructions ?? `No tengo la explicación de ${exercise.toLowerCase()}.`,
        note: null,
        swap: null,
      }
    case 'rest':
      return {
        text:
          situation.restSeconds !== null
            ? `Te quedan ${formatClock(situation.restSeconds)} de descanso. Luego, serie ${setNumber} de ${targetSets} de ${exercise}: ${work}.`
            : `Ahora no estás descansando: toca la serie ${setNumber} de ${targetSets} de ${exercise}: ${work}.`,
        note: null,
        swap: null,
      }
    case 'left': {
      const exercises = situation.exercisesLeft === 1 ? '1 ejercicio' : `${situation.exercisesLeft} ejercicios`
      const sets = situation.setsLeft === 1 ? '1 serie' : `${situation.setsLeft} series`
      const then = situation.next ? `, luego ${situation.next}` : ', y es el último'
      return { text: `Te quedan ${exercises} y ${sets}. Ahora ${exercise}${then}.`, note: null, swap: null }
    }
    case 'work':
      return { text: `Serie ${setNumber} de ${targetSets} de ${exercise}: ${work}.`, note: null, swap: null }
    case 'note': {
      const tired = TIRED.test(normalizeChat(message))
        ? ' Si la técnica empieza a romperse, quita una serie: mejor eso que forzar.'
        : ''
      return {
        text: `Apuntado en ${where}: «${quoted(message)}». Lo verás en el historial de esta sesión.${tired}`,
        note: quoted(message),
        swap: null,
      }
    }
    case 'other':
      return {
        text: 'Durante el entreno puedo cambiarte el ejercicio, apuntar cómo te sientes o decirte qué te queda. ¿Qué necesitas?',
        note: null,
        swap: null,
      }
  }
}

/** Lo que el chat ofrece de entrada, sin escribir. */
export const WORKOUT_CHAT_SUGGESTIONS: readonly string[] = [
  'Cámbiame este ejercicio',
  'Me molesta algo',
  '¿Cuánto me queda?',
  '¿Cómo se hace?',
]

// ---------------------------------------------------------------------------
// La IA, solo para redactar lo que el motor no sabe (gratuita, D-016)
// ---------------------------------------------------------------------------

/** Solo lo que el motor no entiende va al modelo: lo demás ya tiene respuesta y acción. */
export function workoutAiWorthy(intent: WorkoutChatIntent): boolean {
  return intent.kind === 'other'
}

export function workoutAiSystemPrompt(): string {
  return [
    'Eres AXIS, el entrenador de AXTHLETICS. El usuario te escribe EN MITAD de su entrenamiento, entre series.',
    'Recibes un JSON con `question` (lo que escribe), `briefing` (el entreno en curso: ejercicio, serie, trabajo, descanso, lo que queda y cómo se hace el ejercicio) y `domain` (lo que respondería el motor).',
    'Contesta en español, de tú, en 1 a 3 frases cortas: está entrenando y lee de un vistazo. Suena a entrenador al lado, no a manual: «Aprieta el abdomen y no dejes caer la cadera». Sin emojis ni exclamaciones, y sin cumplidos al empezar.',
    'Usa solo los datos de `briefing`. No inventes cifras, series, pesos ni ejercicios. No cambies el plan: si pide cambiar el ejercicio o apuntar algo, dile que te lo escriba así («cámbiame este ejercicio», «apunta que…») y la app lo hace.',
    `Si cuenta un pinchazo fuerte, mareo, falta de aire o algo en el pecho, dile que pare y no siga entrenando, y «${PROFESSIONAL_PHRASE}». No digas a qué se debe.`,
    'Si no va del entrenamiento, contesta en una frase y vuelve a la serie.',
    'Devuelve SOLO un objeto JSON con esta forma:',
    '{"message": "tu respuesta", "followUps": [], "action": null}',
  ].join('\n')
}

export type AxisAiWorkoutRequest = {
  system: string
  question: string
  briefing: Omit<WorkoutSituation, 'exerciseId' | 'noteAt'>
  domain: { text: string; intent: string; proposedTarget: null }
  history?: { role: 'user' | 'axis'; text: string }[]
}

const HISTORY_TURNS = 6

export function buildWorkoutAiRequest(
  question: string,
  situation: WorkoutSituation,
  local: WorkoutChatAnswer,
  recent: readonly { role: 'user' | 'axis'; text: string }[],
): AxisAiWorkoutRequest {
  const { exerciseId: _id, noteAt: _noteAt, ...briefing } = situation
  const history = recent.slice(-HISTORY_TURNS).map(({ role, text }) => ({ role, text: cutAtSentence(text) }))
  return {
    system: workoutAiSystemPrompt(),
    question: question.slice(0, 2000),
    briefing,
    domain: { text: local.text, intent: 'workout_other', proposedTarget: null },
    ...(history.length > 0 ? { history } : {}),
  }
}

export type WorkoutAiCheck = { ok: true; text: string } | { ok: false; reason: ModelTextRejection }

/**
 * La respuesta del modelo, por la misma puerta que el chat (D-135): sin cifras
 * que no estén en el entreno ni en lo que ha escrito, sin palabras médicas y sin
 * afirmar de él lo que no se sabe. La forma se arregla y el largo se recorta.
 */
export function checkWorkoutAiText(
  text: string,
  question: string,
  situation: WorkoutSituation,
  recent: readonly { role: 'user' | 'axis'; text: string }[] = [],
): WorkoutAiCheck {
  const { exerciseId: _id, noteAt: _noteAt, ...briefing } = situation
  const whole = tidyForm(text)
  const said = [question, ...recent.filter((turn) => turn.role === 'user').map((turn) => turn.text)].join(' ')
  const clock = situation.restSeconds !== null ? formatClock(situation.restSeconds) : ''
  const check = checkModelText(whole, { text: `${said} ${clock}`, intent: 'unknown' }, { briefing, anyLength: true })
  return check.ok ? { ok: true, text: trimToLength(whole, 'unknown') } : { ok: false, reason: check.reason }
}
