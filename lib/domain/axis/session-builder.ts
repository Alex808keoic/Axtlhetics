/**
 * Generación de sesiones estructuradas.
 *
 * AXIS no elige entre rutinas preescritas: construye la sesión a partir del foco, la
 * intensidad, el tiempo disponible, el equipamiento real y el historial.
 *
 * Dos ideas sostienen todo:
 *
 * 1. **Solo se proponen ejercicios ejecutables.** Un ejercicio que necesita material
 *    inexistente no entra en el pool, punto.
 * 2. **La progresión no es solo carga.** Se sube con los pesos que el usuario
 *    tiene (D-046): repeticiones hasta el techo, luego el siguiente peso y, cuando
 *    ya no hay uno mayor, una variante más exigente.
 */

import { groupSessionsThisWeek, type VolumeAdjust } from '../workouts/learned-volume'
import type { CareZone, ExperienceLevel, Sex, TrainingGoal } from '../profile/types'
import { adjustToEvidence, isViable, MIN_LOADED_REPS, MIN_VIABLE_REPS, relatedEvidence, roundedWork, type Evidence } from '../workouts/equivalence'
import { loadsCareZone } from '../workouts/joints'
import { sorenessOfFocus, worksSoreMuscle, type SoreMuscle } from '../workouts/soreness'
import { chosenLevel } from '../workouts/levels'
import { CARDIO_MAX_MINUTES, cardioMinutesFor } from '../workouts/cardio'
import { EXERCISE_PATTERNS, isIsolation, isPatternFallback, patternOf, warmupFamilyOf, type MovementPattern } from '../workouts/patterns'
import { laggingSubgroups, subgroupsOf, type Subgroup } from '../workouts/subgroups'
import { addDays, type DayKey } from '../shared/dates'
import { clamp } from '../shared/ids'
import {
  EXERCISE_CATALOG,
  exercisesAvoidingGroups,
  exercisesForFocus,
  isAvailable,
  variantOf,
} from '../workouts/catalog'
import {
  availableEquipment,
  LEGACY_EQUIPMENT,
  loadsFor,
  nextLoad,
  START_LOAD_FACTOR,
  startingLoad,
  type UserEquipment,
} from '../workouts/equipment'
import type {
  Difficulty,
  Equipment,
  Exercise,
  ExerciseCategory,
  ExercisePhase,
  MuscleGroup,
  PlannedExercise,
  PlannedSession,
  SessionFocus,
  SessionIntensity,
  WarmupPart,
  WorkoutSession,
  HoldReserve,
} from '../workouts/types'
import { FOCUS_CATEGORIES, FOCUS_MUSCLE_GROUPS, isMainExercise, SESSION_FOCUS_LABELS, usesLoad } from '../workouts/types'
import { exerciseUsage, lastPerformanceOf, type ExerciseUsage, type LastPerformance } from '../workouts/history'
import { repsAt, RESERVE_REPS, targetReserveFor } from '../workouts/strength'

export const DEFAULT_GOAL: TrainingGoal = 'salud_general'
export const DEFAULT_GOALS: readonly TrainingGoal[] = [DEFAULT_GOAL]
export const DEFAULT_EXPERIENCE: ExperienceLevel = 'principiante'

/** Dificultad de partida según la experiencia declarada. */
const BASE_DIFFICULTY: Record<ExperienceLevel, Difficulty> = {
  principiante: 1,
  intermedio: 2,
  avanzado: 3,
}

/** La intensidad del día mueve la dificultad objetivo arriba o abajo. */
const DIFFICULTY_SHIFT: Record<SessionIntensity, number> = {
  ligera: -1,
  moderada: 0,
  alta: 1,
}

/** Series añadidas o quitadas respecto a las del propio ejercicio. */
const SET_SHIFT: Record<SessionIntensity, number> = {
  ligera: -1,
  moderada: 0,
  alta: 1,
}

const MIN_SETS = 2
const MAX_SETS_BY_EXPERIENCE: Record<ExperienceLevel, number> = {
  principiante: 3,
  intermedio: 4,
  avanzado: 5,
}

/**
 * Cómo es la sesión de cada objetivo (D-047). Cada sesión sirve a uno solo:
 * con varios objetivos, la semana se reparte entre ellos (`weekly-plan.ts`).
 *
 * - `repFactor` multiplica las repeticiones del catálogo, no las sustituye:
 *   una sentadilla y una flexión diamante no comparten rango.
 * - `setShift` suma series; `difficultyShift`, dificultad objetivo.
 * - `minRest`/`maxRest` acotan el descanso del catálogo; `compoundRest`, si
 *   existe, lo sustituye en los ejercicios de varias articulaciones (D-107).
 */
type GoalParams = {
  repFactor: number
  setShift: number
  difficultyShift: number
  minRest: number | null
  maxRest: number | null
  /** Descanso [mínimo, máximo] de los compuestos, cuando el objetivo los separa. */
  compoundRest: readonly [number, number] | null
  /** Cadencia cuando el ejercicio no trae una. */
  tempo: string | null
}

export const GOAL_PARAMS: Record<TrainingGoal, GoalParams> = {
  // Los compuestos de fuerza descansan al menos 2 min 30 s (D-091): con menos no se recupera la serie.
  fuerza: { repFactor: 0.6, setShift: 1, difficultyShift: 1, minRest: 150, maxRest: null, compoundRest: null, tempo: null },
  // En hipertrofia, los compuestos 90–120 s y los de un músculo 60–90 s (D-107).
  hipertrofia: { repFactor: 1, setShift: 0, difficultyShift: 0, minRest: 60, maxRest: 90, compoundRest: [90, 120], tempo: null },
  rendimiento_deportivo: { repFactor: 0.7, setShift: 0, difficultyShift: 0, minRest: 90, maxRest: null, compoundRest: null, tempo: null },
  tecnica: { repFactor: 0.8, setShift: 1, difficultyShift: -1, minRest: null, maxRest: null, compoundRest: null, tempo: '3-1-1' },
  salud_general: { repFactor: 1, setShift: 0, difficultyShift: 0, minRest: null, maxRest: null, compoundRest: null, tempo: null },
  // Resistencia y movilidad tienen sesión propia; si una de fuerza les sirve, es fuerza general.
  resistencia: { repFactor: 1, setShift: 0, difficultyShift: 0, minRest: null, maxRest: null, compoundRest: null, tempo: null },
  movilidad: { repFactor: 1, setShift: 0, difficultyShift: 0, minRest: null, maxRest: null, compoundRest: null, tempo: null },
}

/** Los objetivos de repeticiones bajas (D-047): fuerza y potencia. */
const LOW_REP_GOALS: readonly TrainingGoal[] = ['fuerza', 'rendimiento_deportivo']

/** `true` si el objetivo trabaja los compuestos con carga a repeticiones bajas (D-073). */
export function isStrengthLowRepGoal(goal: TrainingGoal): boolean {
  return LOW_REP_GOALS.includes(goal)
}

/**
 * Con menos de 2 × el peso de partida del catálogo, la pesa más pesada del
 * usuario no da para repeticiones bajas (D-073): 6 repeticiones con 5 kg no
 * son fuerza, son poco trabajo.
 */
export const STRENGTH_LOAD_FACTOR = 2
/** Con poco peso, la fuerza se busca bajando despacio (D-073). */
export const SLOW_TEMPO = '3-1-1'
/** A repeticiones bajas se empieza con más peso que a las de siempre (D-073). */
export const LOW_REP_START_FACTOR = 1.5

/**
 * Un ejercicio de peso corporal que el catálogo ya manda a 12 o más
 * repeticiones (puentes, superman, sentadilla libre) es demasiado fácil para
 * trabajarlo a repeticiones bajas (D-073).
 */
export const LIGHT_BODYWEIGHT_REPS = 12

/** Dificultad desde la que una pierna sin peso ya es trabajo de fuerza (D-091). */
export const DEMANDING_BODYWEIGHT_DIFFICULTY = 3

/**
 * `true` si el ejercicio se queda corto para repeticiones bajas: con carga, si
 * la más pesada que tiene el usuario no da; sin carga, si es de los fáciles.
 */
export function lightLoadFor(exercise: Exercise, gear: UserEquipment = LEGACY_EQUIPMENT): boolean {
  if (exercise.work.isTimed) return false
  // Las piernas sin peso tampoco dan para repeticiones bajas: 6 zancadas no son fuerza (D-089).
  // Las que de verdad cuestan, sí (D-091): la sentadilla a una pierna, la búlgara o el nórdico.
  if (!usesLoad(exercise)) {
    return exercise.work.reps >= LIGHT_BODYWEIGHT_REPS || (exercise.category === 'piernas' && exercise.difficulty < DEMANDING_BODYWEIGHT_DIFFICULTY)
  }
  if (exercise.startLoadKg === undefined) return false
  const loads = loadsFor(exercise, gear)
  const heaviest = loads[loads.length - 1]
  return heaviest === undefined || heaviest < exercise.startLoadKg * STRENGTH_LOAD_FACTOR
}

/**
 * El objetivo con el que se trabaja este ejercicio en una sesión de ese
 * objetivo (D-073). En fuerza y potencia, los accesorios (brazos, hombro,
 * gemelos, core) y lo que lleva una pesa que se queda corta se trabajan como en
 * hipertrofia: un entrenador no manda 5 elevaciones laterales ni 6 sentadillas
 * con 5 kg. Los saltos y los intervalos no cambian.
 */
export function workGoalFor(
  exercise: Exercise,
  goal: TrainingGoal,
  gear: UserEquipment = LEGACY_EQUIPMENT,
  /** Menor de 16 años (D-096): nada a repeticiones bajas; la fuerza llega por técnica y variantes. */
  youth = false,
): TrainingGoal {
  if (!LOW_REP_GOALS.includes(goal)) return goal
  if (exercise.category === 'pliometria' || exercise.category === 'acondicionamiento') return goal
  return youth || isIsolation(exercise) || lightLoadFor(exercise, gear) ? 'hipertrofia' : goal
}

/** El objetivo de una sesión cuando solo se conocen los del perfil: uno solo, ese; si no, fuerza general. */
export function sessionGoalFrom(goals: readonly TrainingGoal[]): TrainingGoal {
  return goals.length === 1 ? goals[0] : DEFAULT_GOAL
}

/** Repeticiones (o segundos) de partida del ejercicio en una sesión de ese objetivo. */
export function baseRepsFor(exercise: Exercise, goal: TrainingGoal = DEFAULT_GOAL): number {
  // Los isométricos y los intervalos se miden en segundos: el objetivo no los recorta.
  if (exercise.work.isTimed) return exercise.work.reps
  // Sin carga, recortar repeticiones no es más fuerza, es menos trabajo (D-091): la fuerza llega
  // por la variante más exigente (dificultad +1) y por subir de variante al dominarla.
  if (LOW_REP_GOALS.includes(goal) && !usesLoad(exercise) && exercise.category !== 'pliometria') return exercise.work.reps
  return Math.max(5, Math.round(exercise.work.reps * GOAL_PARAMS[goal].repFactor))
}

/**
 * Cuántas veces la referencia de partida puede pasar la pesa más ligera del
 * usuario (D-091). Más allá, el ejercicio no se propone: con un par de 10 kg,
 * unas elevaciones laterales de 3 kg de referencia no son un punto de partida.
 */
export const MAX_START_OVERLOAD = 2

/**
 * `true` si hasta la pesa más ligera del usuario es demasiado para empezar el
 * accesorio (D-091). Quien ya lo ha hecho con ella sigue con él: lo manda su
 * historial, no la referencia.
 */
export function tooHeavyToStart(
  exercise: Exercise,
  options: { gear: UserEquipment; experience: ExperienceLevel; sex?: Sex | null; history?: readonly WorkoutSession[] },
): boolean {
  // Solo los accesorios: un compuesto con una pesa pesada se hace a menos repeticiones; unas laterales, no.
  if (!isIsolation(exercise) || !usesLoad(exercise) || exercise.startLoadKg === undefined) return false
  const loads = loadsFor(exercise, options.gear)
  if (loads.length === 0) return false
  if (lastPerformanceOf(exercise.id, options.history ?? [])) return false
  const upperBody = exercise.category === 'empuje' || exercise.category === 'tiron'
  const sexFactor = options.sex === 'mujer' && upperBody ? FEMALE_UPPER_START_FACTOR : 1
  const reference = exercise.startLoadKg * (START_LOAD_FACTOR[options.experience] ?? 1) * sexFactor
  return loads[0] > reference * MAX_START_OVERLOAD
}

/** Con «mujer» (D-051), el peso de partida del tren superior es el 70 % de la referencia. */
export const FEMALE_UPPER_START_FACTOR = 0.7

/**
 * El descanso del catálogo, acotado por el objetivo. Los intervalos no se tocan.
 * Igual para hombres y mujeres (D-107 retira el 15 % menos de D-051).
 */
export function restFor(exercise: Exercise, goal: TrainingGoal = DEFAULT_GOAL): number {
  if (exercise.category === 'acondicionamiento') return exercise.work.restSeconds
  const { minRest, maxRest, compoundRest } = GOAL_PARAMS[goal]
  const [low, high] = compoundRest && !isIsolation(exercise) ? compoundRest : [minRest, maxRest]
  let rest = exercise.work.restSeconds
  if (low !== null) rest = Math.max(rest, low)
  if (high !== null) rest = Math.min(rest, high)
  return rest
}

/** Minutos que se asume que ocupa un ejercicio completo. */
const MINUTES_PER_EXERCISE = 10
const MIN_EXERCISES = 3
const MAX_EXERCISES = 6

/** En acondicionamiento (D-047): rondas de 30 s más 30 s de descanso, unos 4 minutos; como mucho 6, unos 24 minutos de intervalos. */
const CONDITIONING_MINUTES_PER_EXERCISE = 4
const MAX_CONDITIONING_EXERCISES = 6

/** Lo mínimo que sube un ejercicio hecho entero con la reserva buscada (D-098): una repetición, como un entrenador. */
export const MIN_OVERLOAD_REPS = 1

/** Cuánto sube cada progresión por repeticiones. */
export const REP_PROGRESSION_STEP = 2
/** En isométricos se progresa en segundos. */
export const HOLD_PROGRESSION_STEP = 5
/**
 * Lo que sube la próxima vez un ejercicio por tiempo según cuánto más se
 * aguantaba en la última serie (D-103): nada al límite, y 5, 10 o 15 s con
 * margen. Dentro del objetivo (5–15 s) también sube: si no, contestar siempre
 * lo buscado lo dejaría quieto, lo mismo que corrigió D-098 en repeticiones.
 */
export const HOLD_PROGRESSION_BY_RESERVE: Record<HoldReserve, number> = {
  ninguno: 0,
  cinco_quince: 5,
  quince_treinta: 10,
  treinta_mas: 15,
}

/** Esfuerzo de la sesión (D-019) a partir del cual no se sube: «al límite» (D-031). */
export const AT_LIMIT_EFFORT = 5
/** Esfuerzo hasta el que el paso se dobla: «muy fácil» y «fácil» (D-031). */
export const EASY_EFFORT = 2

/**
 * Techo de repeticiones antes de considerar el ejercicio dominado. A partir de ahí
 * la progresión deja de ser «más repeticiones» y pasa a ser «variante más difícil».
 */
export const REP_PROGRESSION_CAP_FACTOR = 1.6

export type SessionBuildOptions = {
  /** Series de más o de menos a la semana que le van bien a cada músculo (D-146). */
  volumeAdjust?: VolumeAdjust
  /** Cuántos ejercicios pierden una serie: un día que le pasa factura (D-149) o antes de algo importante (D-151). */
  easeSets?: number
  focus: SessionFocus
  intensity: SessionIntensity
  availableMinutes: number
  /** Los objetivos del perfil: con movilidad, el calentamiento lleva un ejercicio más (D-047). */
  goals: readonly TrainingGoal[]
  /** El objetivo al que sirve esta sesión (D-047). Por defecto, `sessionGoalFrom(goals)`. */
  goal?: TrainingGoal
  experience: ExperienceLevel
  /** Grupos que la sesión debe evitar, por ejemplo por una actividad fija cercana. */
  avoidMuscleGroups?: readonly MuscleGroup[]
  catalog?: readonly Exercise[]
  /**
   * El material del usuario (D-046): qué ejercicios caben y con qué kilos. Por
   * defecto, el de un perfil anterior: una pesa de 5 kg.
   */
  gear?: UserEquipment
  /** Historial reciente, de la sesión más nueva a la más antigua. */
  history?: readonly WorkoutSession[]
  /**
   * Hoy. Solo lo usa la rotación para que la señal de un ejercicio saltado
   * caduque (D-020). Sin él, la señal no caduca.
   */
  today?: DayKey
  /** Semana de descarga (D-031): una serie menos, sin subir ni pasar a una variante más difícil. */
  deload?: boolean
  /**
   * El usuario juega a un deporte de salto o de cambio de dirección (D-033):
   * equilibrio en el calentamiento y, en las sesiones de piernas de intensidad
   * normal, un ejercicio de salto al empezar.
   */
  jumpSport?: boolean
  /**
   * Mayor de `BALANCE_WARMUP_AGE` (D-106): el mismo equilibrio en el calentamiento
   * que quien salta, porque es lo que previene caídas.
   */
  balanceWarmup?: boolean
  /**
   * Con un deporte de salto o carrera y sin isquios esta semana (D-108): la
   * sesión de pierna lleva uno, aunque no guste, para proteger el tirón.
   */
  protectHamstrings?: boolean
  /**
   * Ejercicios de objetivos medibles abiertos (D-035): si son de la zona y se
   * pueden hacer hoy, entran en la sesión en lugar del último elegido.
   */
  priorityExerciseIds?: readonly string[]
  /**
   * Las zonas de los enfoques en marcha (D-123): cada sesión de fuerza en la que
   * encajan lleva al menos un ejercicio principal de cada una. El core encaja en
   * cualquiera: si su foco no lo trae, entra como uno más al final.
   */
  focusGroups?: readonly MuscleGroup[]
  /**
   * Los principales del bloque (D-057): abren la sesión, en su orden, mientras
   * se puedan hacer hoy. Lo demás rota como siempre.
   */
  anchorExerciseIds?: readonly string[]
  /**
   * Ejercicios que no gustan, dichos o deducidos de los saltos (D-037): fuera
   * de la sesión mientras queden suficientes alternativas.
   */
  dislikedExerciseIds?: readonly string[]
  /** El nivel elegido por el usuario en cada familia (D-065): la variante de partida. */
  exerciseLevels?: Readonly<Record<string, string>>
  /** Correctivos del escaneo (D-041): se añaden al calentamiento de las sesiones de fuerza, como mucho dos. */
  warmupExtras?: readonly string[]
  /** La movilidad que prepara para su deporte (D-093): una, después de los correctivos. */
  sportWarmup?: readonly string[]
  /** Con diferencia entre lados, al menos un ejercicio a una mano o una pierna (D-041). */
  preferUnilateral?: boolean
  /** Zonas a cuidar (D-051): nada que las cargue entra en la sesión. */
  careZones?: readonly CareZone[]
  /** Músculos con agujetas hoy (D-117): no se trabajan mientras quede sesión sin ellos. */
  soreMuscles?: readonly SoreMuscle[]
  /** Brazos y hombros también en las sesiones de fuerza (D-092). */
  strengthAccessories?: boolean
  /** Sexo (D-051): ajusta descansos y peso de partida del tren superior. */
  sex?: Sex | null
  /** Menor de 16 años (D-096): nada a repeticiones bajas, la fuerza por técnica y variantes. */
  youth?: boolean
  /** Peso corporal muy por encima para su altura (D-096): sin el bloque de saltos. */
  noJumps?: boolean
  /** Ajuste del peso de partida por el peso corporal de un menor (D-096). */
  bodyStartFactor?: number
}

// ---------------------------------------------------------------------------
// Calentamiento y vuelta a la calma (D-032)
// ---------------------------------------------------------------------------

/**
 * El calentamiento, en tres partes (D-045, decidido por Alex):
 *
 * 1. **Activación**: jumping jacks y escaladores, un minuto cada uno.
 * 2. **Movilidad articular**: dos minutos libres (`JOINT_MOBILITY`), más lo que
 *    se prescribe a cada uno: equilibrio si salta y correctivos del escaneo.
 * 3. **Series de aproximación**: justo antes de su ejercicio, y solo en el primero
 *    de cada familia de movimiento (`withApproachSets`, D-086); el primero con
 *    carga sube por rampa con los pesos del usuario (`rampTo`, D-063).
 *
 * La sesión de movilidad no lleva calentamiento: ya lo es. Desde D-045 tampoco
 * hay vuelta a la calma.
 */
export const ACTIVATION_EXERCISES: readonly string[] = ['jumping-jacks', 'escaladores']

/** Cuántos ejercicios del entreno llevan serie de aproximación, y de cuántas repeticiones. */
export const APPROACH_EXERCISES = 3
export const APPROACH_REPS = 5
/** Descanso entre la aproximación y la primera serie de trabajo (D-086). */
export const APPROACH_REST_SECONDS = 45
/**
 * Con 10 o más repeticiones y sin un peso más ligero ni una variante más fácil,
 * la aproximación sobra (D-086): las primeras repeticiones de la serie ya calientan.
 */
export const APPROACH_SKIP_MIN_REPS = 10
/** Lo que prepara las piernas antes de un salto, que abre la sesión sin aproximación propia (D-086). */
export const JUMP_APPROACH_EXERCISE = 'sentadilla'

/**
 * Hasta aquí, el calentamiento se recorta antes de quitar series (D-086): 30 s de
 * cada activación, 1 min de movilidad y una sola aproximación. Desde D-107, en
 * sesiones de 45 min o menos (antes 30): un calentamiento de 10 min se comía una
 * cuarta parte de la sesión.
 */
export const SHORT_SESSION_MINUTES = 45
export const SHORT_ACTIVATION_SECONDS = 30
export const SHORT_JOINT_MOBILITY_SECONDS = 60
export const SHORT_APPROACH_EXERCISES = 1

/**
 * Rampa del primer ejercicio con carga (D-063): las series de aproximación
 * suben hacia el peso de trabajo con los pesos del usuario, como en un
 * gimnasio: ~50 % × 8 y ~75 % × 4.
 */
export const RAMP_STEPS: readonly { share: number; reps: number }[] = [
  { share: 0.5, reps: 8 },
  { share: 0.75, reps: 4 },
]

/** Minutos de cada serie de aproximación: salen del tiempo disponible. */
const APPROACH_MINUTES = 1

/**
 * La movilidad articular es un solo paso libre (enmienda de D-045): el usuario
 * mueve cada articulación a su aire, empezando por lo que va a entrenar. No
 * hace falta prescribirle ejercicios concretos.
 */
export const JOINT_MOBILITY = 'movilidad-articular'
export const JOINT_MOBILITY_SECONDS = 120
/** Con el objetivo de movilidad, un minuto más (D-047). */
export const JOINT_MOBILITY_GOAL_SECONDS = 180

/** La sesión de movilidad no lleva calentamiento: ya lo es. */
function warmsUpFor(focus: SessionFocus): boolean {
  return focus !== 'core_movilidad'
}

/**
 * La selección con los ejercicios prioritarios dentro (D-035). Cada uno que sea
 * de la zona, esté permitido hoy y no esté ya, sustituye al último elegido que
 * no sea prioritario; si comparte familia con otro elegido, sustituye a ese,
 * para no juntar dos variantes del mismo patrón (D-020.1).
 */
/**
 * Los de isquios de verdad (D-108), del más suave al más exigente. El puente de
 * glúteos y el hip thrust también los tocan, pero no protegen el tirón.
 */
export const HAMSTRING_EXERCISES: readonly string[] = [
  'puente-talones-silla',
  'peso-muerto-unilateral',
  'peso-muerto-rumano-mancuernas',
  'peso-muerto-kettlebell',
  'curl-nordico',
]

/** El primero de isquios que se puede hacer hoy; mejor uno que guste. */
function hamstringFor(pool: readonly Exercise[], disliked: readonly string[]): Exercise | null {
  const doable = HAMSTRING_EXERCISES.map((id) => pool.find((exercise) => exercise.id === id)).filter(
    (exercise): exercise is Exercise => exercise !== undefined,
  )
  return doable.find((exercise) => !disliked.includes(exercise.id)) ?? doable[0] ?? null
}

function withPriority(
  selected: readonly Exercise[],
  pool: readonly Exercise[],
  priorityIds: readonly string[],
): Exercise[] {
  const result = [...selected]
  for (const id of priorityIds) {
    if (result.some((exercise) => exercise.id === id)) continue
    const wanted = pool.find((exercise) => exercise.id === id)
    if (!wanted) continue
    const sameFamily = wanted.family ? result.findIndex((exercise) => exercise.family === wanted.family) : -1
    // Si no, el de su mismo patrón (D-073): un objetivo de dominadas ocupa el tirón vertical.
    const pattern = patternOf(wanted)
    const samePattern = pattern
      ? result.findIndex((exercise) => patternOf(exercise) === pattern && !priorityIds.includes(exercise.id))
      : -1
    let slot = sameFamily >= 0 ? sameFamily : samePattern
    if (slot < 0) {
      // Nunca el único empuje, tirón o pierna de la sesión (D-116): un cuerpo completo sin empuje no lo es.
      // Si todos lo son, entra como uno más; la duración ya se ajusta después.
      const onlyOne = (exercise: Exercise) =>
        PROTECTED_CATEGORIES.includes(exercise.category) &&
        result.filter((other) => other.category === exercise.category).length === 1
      for (let i = result.length - 1; i >= 0; i--) {
        if (!priorityIds.includes(result[i].id) && !onlyOne(result[i])) {
          slot = i
          break
        }
      }
    }
    if (slot >= 0) result[slot] = wanted
    else result.push(wanted)
  }
  return result
}

/**
 * Lo que un entrenador no deja sin hacer en una semana (D-142): abdominales dos
 * días, gemelos uno y zancada uno. El salto de quien hace deporte ocupa el
 * último hueco de la sesión, y era siempre el suyo.
 */
const WEEKLY_CORE_SESSIONS = 2

type MissingBasics = { core: boolean; calves: boolean; lunge: boolean }

function missingBasics(history: readonly WorkoutSession[], today: DayKey): MissingBasics {
  const from = addDays(today, -6)
  const recent = history.filter((session) => session.dayKey >= from && session.dayKey < today)
  const sessionsWith = (pattern: MovementPattern) =>
    recent.filter((session) =>
      session.exercises.some(
        (exercise) => !exercise.phase && exercise.sets.some((set) => set.completed) && EXERCISE_PATTERNS[exercise.exerciseId] === pattern,
      ),
    ).length
  const core = sessionsWith('core')
  const calves = sessionsWith('gemelos') === 0
  return {
    // Con un día de abdominales hecho, el siguiente hueco es de los gemelos, y luego otra vez de los abdominales.
    core: core < WEEKLY_CORE_SESSIONS,
    calves: calves && core > 0,
    // La zancada alterna con la sentadilla: solo entra si la sentadilla ya se hizo.
    lunge: sessionsWith('zancada') === 0 && sessionsWith('sentadilla') > 0,
  }
}

type BasicsOptions = {
  missing: MissingBasics
  pool: readonly Exercise[]
  keep: readonly string[]
  adapt: (exercise: Exercise) => Exercise
  usage: Map<string, ExerciseUsage>
  exhausted: (exercise: Exercise) => boolean
}

/** El menos usado de un patrón. Bajar de nivel no puede cambiar el patrón: la zancada fácil era una sentadilla. */
function basicOf(pattern: MovementPattern, selected: readonly Exercise[], { pool, adapt, usage, exhausted }: BasicsOptions): Exercise | null {
  const variants = pool
    .filter((exercise) => patternOf(exercise) === pattern && !exhausted(exercise))
    .map((exercise) => {
      const variant = adapt(exercise)
      return patternOf(variant) === pattern ? variant : exercise
    })
    .filter((exercise) => !selected.some((other) => other.id === exercise.id))
  return leastUsed(variants, usage)
}

const hasPattern = (selected: readonly Exercise[], pattern: MovementPattern) => selected.some((exercise) => patternOf(exercise) === pattern)

/** La zancada de la semana ocupa el sitio de la sentadilla (D-142). */
function withWeeklyLunge(selected: readonly Exercise[], options: BasicsOptions): Exercise[] {
  const result = [...selected]
  if (!options.missing.lunge || hasPattern(result, 'zancada')) return result
  const slot = result.findIndex((exercise) => patternOf(exercise) === 'sentadilla' && !options.keep.includes(exercise.id))
  const lunge = slot >= 0 ? basicOf('zancada', result, options) : null
  if (lunge) result[slot] = lunge
  return result
}

/** Los gemelos o los abdominales que faltan esta semana: uno por sesión (D-142). */
function missingBasicFor(selected: readonly Exercise[], options: BasicsOptions): Exercise | null {
  const calves = options.missing.calves && !hasPattern(selected, 'gemelos') ? basicOf('gemelos', selected, options) : null
  if (calves) return calves
  return options.missing.core && !hasPattern(selected, 'core') ? basicOf('core', selected, options) : null
}

/** En cuántas sesiones de los últimos 7 días se trabajó cada patrón. */
function recentPatterns(history: readonly WorkoutSession[], today: DayKey): Map<MovementPattern, number> {
  const from = addDays(today, -6)
  const counts = new Map<MovementPattern, number>()
  for (const session of history) {
    if (session.dayKey < from || session.dayKey >= today) continue
    const patterns = new Set(session.exercises.filter((item) => !item.phase && item.sets.some((set) => set.completed)).map((item) => EXERCISE_PATTERNS[item.exerciseId]))
    for (const pattern of patterns) if (pattern) counts.set(pattern, (counts.get(pattern) ?? 0) + 1)
  }
  return counts
}

/**
 * En una sesión corta no caben unos abdominales de más (D-148): una vez cada
 * siete días ocupan el sitio de lo que ya se hizo dos veces en ese tiempo.
 */
function withShortCore(selected: readonly Exercise[], options: BasicsOptions, recent: ReadonlyMap<MovementPattern, number>): Exercise[] {
  if ((recent.get('core') ?? 0) > 0 || hasPattern(selected, 'core')) return [...selected]
  const times = (exercise: Exercise) => recent.get(patternOf(exercise) as MovementPattern) ?? 0
  const slot = selected.findLastIndex((exercise) => times(exercise) >= 2 && !options.keep.includes(exercise.id))
  const core = slot >= 0 ? basicOf('core', selected, options) : null
  return core ? selected.map((exercise, index) => (index === slot ? core : exercise)) : [...selected]
}

/** Las series de ese añadido, y desde cuántos minutos cabe: en una sesión corta van los compuestos (D-073). */
const BASIC_SETS = 2
const MIN_MINUTES_FOR_BASIC = 40

/** Las sesiones de fuerza: las únicas en las que un enfoque mete su zona (D-123). */
const FOCUS_STRENGTH_FOCUSES: readonly SessionFocus[] = ['tren_superior', 'tren_inferior', 'cuerpo_completo']

/**
 * Las zonas de los enfoques (D-123) en la sesión. Por cada zona que la sesión no
 * trabaja como principal: si el foco de hoy tiene ejercicios de esa zona (un
 * cuerpo completo tiene curl y fondos), el menos usado ocupa un hueco como un
 * objetivo medible (`withPriority`: nunca el único empuje, tirón o pierna); si
 * es el core y el foco no lo trae, entra como uno más al final, y la duración se
 * ajusta después como siempre. Lo que el foco no permite no entra: un día de
 * piernas no lleva pecho.
 */
export function withFocusGroups(
  selected: readonly Exercise[],
  options: {
    groups: readonly MuscleGroup[]
    pool: readonly Exercise[]
    coreExtras: readonly Exercise[]
    keep: readonly string[]
    adapt: (exercise: Exercise) => Exercise
    usage: Map<string, ExerciseUsage>
    exhausted: (exercise: Exercise) => boolean
  },
): Exercise[] {
  const { groups, pool, coreExtras, adapt, usage, exhausted } = options
  let result = [...selected]
  const keep = [...options.keep]
  const fits = (group: MuscleGroup) => (exercise: Exercise) =>
    exercise.primaryMuscles.includes(group) &&
    !exhausted(exercise) &&
    !result.some((other) => other.id === exercise.id || (exercise.family !== undefined && other.family === exercise.family))
  for (const group of groups) {
    if (result.some((exercise) => exercise.primaryMuscles.includes(group))) continue
    // De lo que el foco de hoy ya permite: un hueco, como un objetivo medible.
    const own = leastUsed(pool.filter(fits(group)), usage)
    // El core, que encaja en cualquiera: uno más al final.
    const extra = own || group !== 'core' ? null : leastUsed(coreExtras.filter(fits(group)), usage)
    const candidate = own ?? extra
    if (!candidate) continue
    const wanted = adapt(candidate)
    if (result.some((exercise) => exercise.id === wanted.id)) continue
    if (own) {
      result = withPriority(result, [wanted], [...keep, wanted.id])
    } else {
      result.push(wanted)
    }
    keep.push(wanted.id)
  }
  return result
}

/** El que hace más que no se usa; nunca usado, primero. Desempata el orden del catálogo. */
function leastUsed(exercises: readonly Exercise[], usage: Map<string, ExerciseUsage>): Exercise | null {
  let best: Exercise | null = null
  for (const exercise of exercises) {
    if (!best) {
      best = exercise
      continue
    }
    const a = usage.get(exercise.id)
    const b = usage.get(best.id)
    if (!a) {
      if (b) best = exercise
      continue
    }
    if (b && (a.lastUse < b.lastUse || (a.lastUse === b.lastUse && a.uses < b.uses))) best = exercise
  }
  return best
}

/** Lo que una sesión no se queda sin tener por meter un objetivo o un isquio (D-116). */
const PROTECTED_CATEGORIES: readonly Exercise['category'][] = ['empuje', 'tiron', 'piernas']

/**
 * Los principales del bloque abren la sesión (D-057). Cada uno ocupa el hueco
 * del elegido de su familia (casi lo mismo dos veces sobra, D-020.1) o, si no
 * hay, el de su mismo patrón, o el último; y los principales van primero en su
 * orden. Con menos huecos que principales, entran los que caben.
 */
export function withAnchors(selected: readonly Exercise[], anchors: readonly Exercise[]): Exercise[] {
  const kept = anchors.slice(0, selected.length)
  const rest = [...selected]
  for (const anchor of kept) {
    const at = rest.findIndex((exercise) => exercise.id === anchor.id)
    if (at >= 0) {
      rest.splice(at, 1)
      continue
    }
    const sameCategory = rest.findIndex((exercise) => exercise.category === anchor.category)
    const sameFamily = anchor.family ? rest.findIndex((exercise) => exercise.family === anchor.family) : -1
    const pattern = patternOf(anchor)
    const samePattern = pattern ? rest.findIndex((exercise) => patternOf(exercise) === pattern) : -1
    const slot =
      sameFamily >= 0 ? sameFamily : samePattern >= 0 ? samePattern : sameCategory >= 0 ? sameCategory : rest.length - 1
    if (slot >= 0) rest.splice(slot, 1)
  }
  return [...kept, ...rest]
}

/**
 * Si no hay ningún ejercicio unilateral, el primero unilateral de la zona
 * sustituye al último elegido que no sea un objetivo (D-041).
 */
function withUnilateral(selected: readonly Exercise[], pool: readonly Exercise[], keep: readonly string[]): Exercise[] {
  if (selected.some((exercise) => exercise.unilateral)) return [...selected]
  const one = pool.find((exercise) => exercise.unilateral && !selected.some((other) => other.id === exercise.id))
  if (!one) return [...selected]
  const result = [...selected]
  for (let i = result.length - 1; i >= 0; i--) {
    if (!keep.includes(result[i].id)) {
      result[i] = one
      break
    }
  }
  return result
}

// ---------------------------------------------------------------------------
// Deportes de salto (D-033)
// ---------------------------------------------------------------------------

/** El calentamiento de quien salta lleva equilibrio: prevención de tobillo y rodilla. */
export const JUMP_SPORT_WARMUP = 'equilibrio-una-pierna'

/** Desde esta edad el calentamiento lleva equilibrio aunque no haya deporte de salto (D-106; OMS 2020). */
export const BALANCE_WARMUP_AGE = 65

/** Las sesiones que cargan piernas: donde entra el salto. */
export const JUMP_FOCUSES: readonly SessionFocus[] = ['tren_inferior', 'cuerpo_completo']

/**
 * El ejercicio de salto de hoy: el menos usado recientemente, para que roten;
 * entre los que empatan, el de dificultad más cercana a la de la sesión.
 */
function jumpExerciseFor(
  catalog: readonly Exercise[],
  equipment: readonly Equipment[],
  target: Difficulty,
  usage: ReadonlyMap<string, ExerciseUsage>,
  disliked: readonly string[] = [],
  careZones: readonly CareZone[] = [],
): Exercise | null {
  const jumps = catalog.filter(
    (exercise) => exercise.category === 'pliometria' && isAvailable(exercise, equipment) && !loadsCareZone(exercise.id, careZones),
  )
  const liked = jumps.filter((exercise) => !disliked.includes(exercise.id))
  const candidates = liked.length > 0 ? liked : jumps
  if (candidates.length === 0) return null
  const lastUse = (exercise: Exercise) => usage.get(exercise.id)?.lastUse ?? ''
  return [...candidates].sort(
    (a, b) =>
      lastUse(a).localeCompare(lastUse(b)) ||
      Math.abs(a.difficulty - target) - Math.abs(b.difficulty - target) ||
      a.id.localeCompare(b.id),
  )[0]
}

/** Correctivos del escaneo que caben en el calentamiento (D-041). */
const MAX_WARMUP_EXTRAS = 2

/**
 * Los ejercicios de una fase, tal como se proponen: una serie, las
 * repeticiones o segundos del catálogo, sin carga, sin descanso y sin
 * progresión. Un id que el catálogo no tenga se omite.
 */
function phaseExercises(
  ids: readonly string[],
  phase: ExercisePhase,
  catalog: readonly Exercise[],
  warmupPart?: WarmupPart,
): PlannedExercise[] {
  return ids
    .map((id) => catalog.find((exercise) => exercise.id === id))
    .filter((exercise): exercise is Exercise => exercise !== undefined)
    .map((exercise) => ({
      exerciseId: exercise.id,
      name: exercise.name,
      sets: 1,
      reps: exercise.work.reps,
      isTimed: exercise.work.isTimed,
      suggestedWeightKg: null,
      restSeconds: 0,
      unilateral: exercise.unilateral,
      tempo: null,
      imageUrl: exercise.imageUrl,
      phase,
      ...(warmupPart ? { warmupPart } : {}),
    }))
}

/** Una o varias series de aproximación seguidas; la última deja el descanso antes de trabajar. */
function approachSteps(
  exercise: Exercise,
  steps: readonly { kg: number | null; reps: number }[],
): PlannedExercise[] {
  return steps.map((step, index) => ({
    exerciseId: exercise.id,
    name: exercise.name,
    sets: 1,
    reps: step.reps,
    isTimed: false,
    suggestedWeightKg: step.kg,
    restSeconds: index === steps.length - 1 ? APPROACH_REST_SECONDS : 0,
    unilateral: exercise.unilateral,
    tempo: null,
    imageUrl: exercise.imageUrl,
    phase: 'calentamiento',
    warmupPart: 'aproximacion',
  }))
}

/**
 * El entrenamiento con sus series de aproximación, cada una justo antes de su
 * ejercicio (D-086; antes iban todas al principio, D-045).
 *
 * Solo el primer compuesto de cada familia de movimiento, hasta `limit`. Con pesa,
 * la misma carga para tantearla; sin pesa, la variante más fácil si la hay; el
 * primero con carga, por rampa. Ni los de tiempo ni los saltos; un salto que abre
 * la sesión lleva antes unas sentadillas.
 */
function withApproachSets(
  main: readonly PlannedExercise[],
  catalog: readonly Exercise[],
  equipment: readonly Equipment[],
  limit: number,
  careZones: readonly CareZone[] = [],
  gear: UserEquipment = LEGACY_EQUIPMENT,
): PlannedExercise[] {
  const result: PlannedExercise[] = []
  const warmed = new Set<string>()
  let exercises = 0
  let ramped = false
  for (const planned of main) {
    const exercise = catalog.find((item) => item.id === planned.exerciseId)

    if (exercise?.category === 'pliometria' && result.length === 0) {
      const legs = catalog.find((item) => item.id === JUMP_APPROACH_EXERCISE)
      if (legs && isAvailable(legs, equipment) && !loadsCareZone(legs.id, careZones)) {
        result.push(...approachSteps(legs, [{ kg: null, reps: APPROACH_REPS }]))
      }
    }

    const family = exercise ? warmupFamilyOf(exercise) : null
    // Solo los compuestos: 5 curls o 5 elevaciones de gemelos no preparan nada (D-073).
    if (
      !exercise ||
      planned.isTimed ||
      exercise.category === 'pliometria' ||
      isIsolation(exercise) ||
      exercises >= limit ||
      (family !== null && warmed.has(family))
    ) {
      result.push(planned)
      continue
    }

    const easier =
      !usesLoad(exercise) && exercise.regressionId ? catalog.find((item) => item.id === exercise.regressionId) : undefined
    // La más fácil, si también es sin pesa (D-091): el remo invertido regresa al remo con pesa, que pediría un peso.
    const used =
      easier && isAvailable(easier, equipment) && !easier.work.isTimed && !usesLoad(easier) && !loadsCareZone(easier.id, careZones)
        ? easier
        : exercise

    // El primero con carga sube por rampa hasta el peso de trabajo (D-063).
    const ramp = !ramped && usesLoad(used) && planned.suggestedWeightKg !== null
      ? rampTo(planned.suggestedWeightKg, loadsFor(used, gear))
      : []
    const worthIt = ramp.length > 0 || used !== exercise || planned.reps < APPROACH_SKIP_MIN_REPS
    // Trabajado o calentado, la familia ya está caliente para lo que venga después.
    if (family !== null) warmed.add(family)
    if (!worthIt) {
      result.push(planned)
      continue
    }

    if (ramp.length > 0) ramped = true
    exercises += 1
    const steps = ramp.length > 0
      ? ramp
      : [{ kg: usesLoad(used) ? planned.suggestedWeightKg : null, reps: APPROACH_REPS }]
    result.push(...approachSteps(used, steps), planned)
  }
  return result
}

// ---------------------------------------------------------------------------
// Superseries (D-116)
// ---------------------------------------------------------------------------

/** Del primer ejercicio de la superserie a su pareja: colocarse y empezar (D-116). */
export const SUPERSET_SWITCH_SECONDS = 15
/** Descanso tras cada vuelta de la superserie: cada músculo descansa además la serie del otro (D-116). */
export const SUPERSET_REST_SECONDS = 75
/** Con más descanso que esto (fuerza con carga, D-091), los ejercicios van solos: necesitan recuperarse enteros. */
export const SUPERSET_MAX_REST_SECONDS = 120
/** Las sesiones que emparejan empuje con tirón y bíceps con tríceps. */
export const SUPERSET_FOCUSES: readonly SessionFocus[] = ['tren_superior', 'cuerpo_completo']
const SUPERSET_LETTERS = ['A', 'B', 'C'] as const

type PairKind = 'empuje' | 'tiron' | 'biceps' | 'triceps'
const PAIR_OF: Record<PairKind, PairKind> = { empuje: 'tiron', tiron: 'empuje', biceps: 'triceps', triceps: 'biceps' }

/** Con qué se puede emparejar este ejercicio, o `null` si va solo. */
function pairKindOf(planned: PlannedExercise, catalog: readonly Exercise[]): PairKind | null {
  if (planned.phase || planned.isTimed || planned.restSeconds > SUPERSET_MAX_REST_SECONDS) return null
  const exercise = catalog.find((item) => item.id === planned.exerciseId)
  if (!exercise) return null
  const pattern = patternOf(exercise)
  if (pattern === 'biceps' || pattern === 'triceps') return pattern
  if (isIsolation(exercise)) return null
  return exercise.category === 'empuje' || exercise.category === 'tiron' ? exercise.category : null
}

/**
 * Empareja el entrenamiento en superseries (D-116): cada empuje con el primer
 * tirón libre que venga detrás, y bíceps con tríceps. La pareja pasa a ir justo
 * detrás del primero. Los dos conservan su descanso para cuando el otro ya ha
 * terminado; el segundo lleva el de la vuelta (`SUPERSET_REST_SECONDS`, nunca
 * más que el suyo).
 */
export function withSupersets(main: readonly PlannedExercise[], catalog: readonly Exercise[]): PlannedExercise[] {
  const result = [...main]
  let letter = 0
  for (let i = 0; i < result.length && letter < SUPERSET_LETTERS.length; i++) {
    if (result[i].superset) continue
    const kind = pairKindOf(result[i], catalog)
    if (!kind) continue
    const j = result.findIndex((other, at) => at > i && !other.superset && pairKindOf(other, catalog) === PAIR_OF[kind])
    if (j < 0) continue
    const id = SUPERSET_LETTERS[letter++]
    const first = { ...result[i], superset: id }
    const second = {
      ...result[j],
      superset: id,
      restSeconds: Math.min(SUPERSET_REST_SECONDS, Math.max(result[i].restSeconds, result[j].restSeconds)),
    }
    result.splice(j, 1)
    result[i] = first
    result.splice(i + 1, 0, second)
  }
  return result
}

/**
 * Las series de aproximación de la pareja van antes del primero (D-116): en la
 * superserie no hay hueco entre los dos para calentar.
 */
function approachesBeforePairs(items: readonly PlannedExercise[]): PlannedExercise[] {
  const result = [...items]
  for (let k = 0; k < result.length; k++) {
    const second = result[k]
    if (!second.superset || second.phase) continue
    const f = result.findIndex((item, at) => at < k && !item.phase && item.superset === second.superset)
    if (f < 0 || f === k - 1) continue
    const between = result.slice(f + 1, k)
    if (!between.every((item) => item.warmupPart === 'aproximacion')) continue
    result.splice(f + 1, between.length)
    result.splice(f, 0, ...between)
  }
  return result
}

/**
 * Los pesos de la rampa hacia `workKg` con los que tiene el usuario (D-063): a
 * cada paso, el más cercano de los más ligeros que el de trabajo, siempre
 * subiendo y sin repetir. Sin pesos más ligeros, ninguno: queda la serie de 5
 * con el mismo peso, como antes.
 */
export function rampTo(workKg: number, loads: readonly number[]): { kg: number; reps: number }[] {
  const lighter = loads.filter((kg) => kg < workKg)
  const steps: { kg: number; reps: number }[] = []
  for (const step of RAMP_STEPS) {
    const target = workKg * step.share
    const closest = [...lighter].sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b)[0]
    if (closest === undefined || steps.some((item) => item.kg >= closest)) continue
    steps.push({ kg: closest, reps: step.reps })
  }
  return steps
}

export function exerciseCountFor(availableMinutes: number, focus?: SessionFocus): number {
  if (focus === 'acondicionamiento') {
    return clamp(Math.floor(availableMinutes / CONDITIONING_MINUTES_PER_EXERCISE), MIN_EXERCISES, MAX_CONDITIONING_EXERCISES)
  }
  const raw = Math.floor(availableMinutes / MINUTES_PER_EXERCISE)
  return clamp(raw, MIN_EXERCISES, MAX_EXERCISES)
}

export function targetDifficultyFor(
  experience: ExperienceLevel,
  intensity: SessionIntensity,
  goal: TrainingGoal = DEFAULT_GOAL,
): Difficulty {
  const base = BASE_DIFFICULTY[experience] ?? BASE_DIFFICULTY[DEFAULT_EXPERIENCE]
  return clamp(base + DIFFICULTY_SHIFT[intensity] + GOAL_PARAMS[goal].difficultyShift, 1, 5) as Difficulty
}

// ---------------------------------------------------------------------------
// Historial y progresión
// ---------------------------------------------------------------------------

/*
 * La última ejecución vive en el dominio de entrenamientos, porque también la
 * usa la pantalla del ejercicio activo. Se reexporta para quien ya la importaba
 * de aquí. Compara contra el objetivo guardado (D-019): un ejercicio a medias no
 * cuenta como hecho y la progresión repite en vez de subir.
 */
export { lastPerformanceOf, type LastPerformance }

/**
 * Repeticiones a partir de las cuales el ejercicio se considera dominado: 1,6 ×
 * las de partida de esa sesión (D-047). En fuerza se llega antes.
 */
/**
 * Techo absoluto de repeticiones por objetivo (D-108): pasadas 15 en fuerza o
 * potencia, o 20 en hipertrofia, más repeticiones ya no entrenan lo que se busca;
 * toca una variante más difícil, más peso o la escalera de `stallStage`.
 */
export const MAX_REPS_BY_GOAL: Partial<Record<TrainingGoal, number>> = {
  fuerza: 15,
  rendimiento_deportivo: 15,
  hipertrofia: 20,
}

/** Con cualquier otro objetivo, más de 30 ya no aportan (D-148). */
export const MAX_REPS = 30

export function repCapFor(exercise: Exercise, goal: TrainingGoal = DEFAULT_GOAL): number {
  const base = baseRepsFor(exercise, goal)
  const cap = Math.round(base * REP_PROGRESSION_CAP_FACTOR)
  const ceiling = exercise.work.isTimed ? undefined : (MAX_REPS_BY_GOAL[goal] ?? MAX_REPS)
  return ceiling === undefined ? cap : Math.max(base, Math.min(cap, ceiling))
}

/**
 * Las sesiones que sirven de referencia para progresar en un día normal (D-109):
 * sin las ligeras ni las de descarga, que hacen menos a propósito.
 */
export function progressionHistory(history: readonly WorkoutSession[]): WorkoutSession[] {
  return history.filter((session) => session.intensity !== 'ligera' && session.proposal?.deload !== true)
}

/** Series a las que llega la escalera contra el estancamiento (D-108). */
export const STALL_MAX_SETS = 4
/** Bajar despacio con una pausa abajo: el tercer peldaño de la escalera (D-108). */
export const PAUSE_TEMPO = '3-2-1'
/** Peldaños: +1 serie, cadencia lenta, pausa abajo; después, otro ejercicio del patrón. */
export const STALL_STEPS = 3

/**
 * Cuántas sesiones seguidas, de la última hacia atrás, se hizo el ejercicio
 * entero en su techo y sin un peso mayor que coger (D-108). Es el peldaño de la
 * escalera: 1 → una serie más, 2 → además despacio, 3 → además con pausa abajo;
 * a partir de 4 ya no da más de sí y deja su hueco a otro de su patrón (D-089).
 */
export function stallStage(
  exercise: Exercise,
  history: readonly WorkoutSession[],
  gear: UserEquipment = LEGACY_EQUIPMENT,
  goal: TrainingGoal = DEFAULT_GOAL,
  youth = false,
): number {
  const cap = repCapFor(exercise, workGoalFor(exercise, goal, gear, youth))
  const heaviest = usesLoad(exercise) ? Math.max(0, ...loadsFor(exercise, gear)) : null
  const done = [...history]
    .filter((session) => session.status === 'completed')
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey))
    .map((session) => session.exercises.find((performed) => performed.exerciseId === exercise.id && isMainExercise(performed)))
    .filter((performed) => performed !== undefined)
  let stage = 0
  for (const performed of done) {
    const sets = performed.sets.filter((set) => set.completed)
    const atCap = sets.length > 0 && performed.sets.every((set) => set.completed) && sets.every((set) => set.reps >= cap)
    const noHeavier = heaviest === null || sets.every((set) => (set.weightKg ?? 0) >= heaviest)
    if (!atCap || !noHeavier) break
    stage++
  }
  return stage
}

/**
 * `true` si la última vez se completó todo, ya se está en el techo de
 * repeticiones y, con carga, no queda un peso mayor (D-046). Es la señal para
 * pasar a la variante más exigente.
 */
export function hasMastered(
  exercise: Exercise,
  history: readonly WorkoutSession[],
  gear: UserEquipment = LEGACY_EQUIPMENT,
  goal: TrainingGoal = DEFAULT_GOAL,
  youth = false,
): boolean {
  const last = lastPerformanceOf(exercise.id, history)
  if (!last || !last.allSetsCompleted) return false
  if (last.reps < repCapFor(exercise, workGoalFor(exercise, goal, gear, youth))) return false
  if (!usesLoad(exercise)) return true
  return nextLoad(loadsFor(exercise, gear), last.weightKg ?? 0) === null
}

/**
 * Por debajo de esta parte de lo pedido, una serie se quedó corta de verdad
 * (D-116): 5 flexiones de 10 no son «casi», son otra variante.
 */
export const FALL_SHORT_SHARE = 0.7
/** Por debajo de estas repeticiones sin peso, se sube de una en una (D-138). */
export const SMALL_STEP_BELOW = 6
/** Veces seguidas (días normales) quedándose corto para bajar de variante (D-116). */
export const FALL_SHORT_SESSIONS = 2

/**
 * `true` si las últimas `FALL_SHORT_SESSIONS` veces que se hizo este ejercicio
 * sin peso (también por tiempo, D-138), la mejor serie no llegó al 70 % de lo pedido
 * (D-116). Es la señal para pasar a la variante más fácil hasta dominarla.
 */
export function fallingShort(exercise: Exercise, history: readonly WorkoutSession[]): boolean {
  if (usesLoad(exercise) || exercise.category === 'cardio') return false
  const recent = [...history]
    .filter((session) => session.status === 'completed')
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey))
    .map((session) => session.exercises.find((performed) => performed.exerciseId === exercise.id && isMainExercise(performed)))
    .filter((performed) => performed !== undefined && performed.sets.length > 0)
    .slice(0, FALL_SHORT_SESSIONS)
  if (recent.length < FALL_SHORT_SESSIONS) return false
  return recent.every((performed) => {
    const target = performed!.targetReps
    if (target === undefined || target <= 0) return false
    const best = Math.max(0, ...performed!.sets.filter((set) => set.completed).map((set) => set.reps))
    return best < target * FALL_SHORT_SHARE
  })
}

export type SuggestedWork = {
  sets: number
  reps: number
  weightKg: number | null
}

/**
 * Parámetros de trabajo del ejercicio para hoy.
 *
 * Progresión, en este orden:
 *
 * 1. Si la última vez no se completó todo → se repiten los mismos parámetros.
 * 2. Si la última vez fue «al límite» → también se repite: hecho, pero sin
 *    margen para subir (D-031).
 * 3. Si se usó menos que el peso de partida → se vuelve al de partida.
 * 4. Si ya se está en el techo de repeticiones y hay un peso mayor → el
 *    siguiente peso, con las repeticiones de partida (doble progresión, D-046).
 * 5. En cualquier otro caso → sube repeticiones (o segundos en los
 *    isométricos), el doble si la última vez fue fácil o muy fácil (D-031).
 *
 * Con la reserva contestada en alguna serie (D-056), 2 a 5 los decide lo que
 * el usuario puede hacer de verdad (`fromCapacity`): el peso y las
 * repeticiones que caben dejando la reserva buscada.
 *
 * En una semana de descarga (D-031) hay una serie menos y no se sube nada.
 * Solo se sugieren pesos que el usuario tiene (D-046).
 */
export function suggestWorkFor(
  exercise: Exercise,
  options: {
    intensity: SessionIntensity
    /** El objetivo de la sesión (D-047). */
    goal?: TrainingGoal
    /** Los del perfil, si no se da `goal`: uno solo es el de la sesión. */
    goals?: readonly TrainingGoal[]
    experience: ExperienceLevel
    history?: readonly WorkoutSession[]
    deload?: boolean
    gear?: UserEquipment
    sex?: Sex | null
    /** Menor de 16 años (D-096): sin repeticiones bajas. */
    youth?: boolean
    /** Ajuste del peso de partida por el peso corporal de un menor (D-096). */
    bodyStartFactor?: number
    /** Lo que sale hoy en el ejercicio al que sustituye (D-137). */
    evidence?: Evidence | null
  },
): SuggestedWork {
  const { intensity, experience, history = [], deload = false, gear = LEGACY_EQUIPMENT, sex = null, youth = false, bodyStartFactor = 1 } = options
  // El cardio suave (D-120): un bloque, y lo que progresa son los minutos.
  if (exercise.category === 'cardio') {
    const minutes = cardioMinutesFor({ history, experience, intensity, deload, availableMinutes: CARDIO_MAX_MINUTES })
    return { sets: 1, reps: minutes * 60, weightKg: null }
  }
  // Accesorios y pesas cortas no van a repeticiones bajas (D-073); un menor de 16, nada (D-096).
  const goal = workGoalFor(exercise, options.goal ?? sessionGoalFrom(options.goals ?? DEFAULT_GOALS), gear, youth)

  const maxSets = MAX_SETS_BY_EXPERIENCE[experience] ?? MAX_SETS_BY_EXPERIENCE[DEFAULT_EXPERIENCE]
  // Los intervalos van por rondas: el objetivo no suma series.
  const goalSets = exercise.category === 'acondicionamiento' ? 0 : GOAL_PARAMS[goal].setShift
  const normalSets = clamp(exercise.work.sets + SET_SHIFT[intensity] + goalSets, MIN_SETS, maxSets)
  const sets = deload ? Math.max(MIN_SETS, normalSets - 1) : normalSets

  const baseReps = baseRepsFor(exercise, goal)
  const cap = repCapFor(exercise, goal)

  const loads = usesLoad(exercise) ? loadsFor(exercise, gear) : []
  const upperBody = exercise.category === 'empuje' || exercise.category === 'tiron'
  // Menos repeticiones, más peso de partida (D-073).
  const startFactor =
    (sex === 'mujer' && upperBody ? FEMALE_UPPER_START_FACTOR : 1) * (LOW_REP_GOALS.includes(goal) ? LOW_REP_START_FACTOR : 1) * bodyStartFactor
  const baseWeight = startingLoad(exercise, loads, experience, startFactor)

  // Un día ligero o de descarga no es la referencia de uno normal (D-109): si no, sus
  // repeticiones de menos frenaban la progresión. Sin otra vez anterior, sí cuenta.
  const easyDay = intensity === 'ligera' || deload
  const last = (easyDay ? null : lastPerformanceOf(exercise.id, progressionHistory(history))) ?? lastPerformanceOf(exercise.id, history)
  // La primera vez no manda el catálogo a secas (D-137): 5 flexiones no son 8 diamante.
  const first = { reps: baseReps, weightKg: baseWeight }
  if (!last) {
    const evidence = options.evidence ?? relatedEvidence(exercise, progressionHistory(history))
    if (!evidence) return { sets, ...first }
    const adjusted = adjustToEvidence(exercise, first, evidence, { cap, loads })
    // Un salto suelto no entrena la potencia (D-148).
    return { sets, ...adjusted, reps: exercise.category === 'pliometria' ? Math.max(adjusted.reps, MIN_VIABLE_REPS) : adjusted.reps }
  }
  // Hecho alguna vez, pero sin llegar: al cambiar en pleno entreno manda lo que sale hoy.
  if (options.evidence && !last.allSetsCompleted) {
    const again = { reps: Math.min(Math.max(last.reps, 1), baseReps), weightKg: baseWeight === null ? null : (last.weightKg ?? baseWeight) }
    return { sets, ...adjustToEvidence(exercise, again, { ...options.evidence, proven: false }, { cap, loads }) }
  }

  const lastWeight = baseWeight === null ? null : (last.weightKg ?? baseWeight)
  // Se reconstruye desde lo que de verdad sale (D-116; por tiempo y con peso, D-138): si la
  // última vez se pidió menos que las de partida, se parte de ahí y se sube hasta ellas. Con
  // peso, solo si no hay otro más ligero: si lo hay, se vuelve a las de partida con él (D-056).
  const lightestLoad = lastWeight === null || !loads.some((kg) => kg < lastWeight)
  const floor = lightestLoad && last.targetReps !== null ? Math.min(baseReps, last.targetReps) : baseReps
  // Lo hecho en una sesión de otro objetivo puede pasar del techo de esta (D-047): se parte del techo.
  const lastReps = Math.min(Math.max(floor, last.reps), cap)

  // Muy por debajo de lo pedido (D-116): pedir otra vez lo mismo es fallar otra vez. Se pide lo que salió.
  if (!last.allSetsCompleted && last.targetReps !== null && last.reps < last.targetReps * FALL_SHORT_SHARE) {
    if (lastWeight === null) return { sets, reps: roundedWork(exercise, Math.min(last.reps, cap)), weightKg: null }
    // Con peso, primero uno más ligero con el que salgan las de partida; sin él, las que salen, pero no series máximas.
    const oneRepMax = lastWeight * (1 + last.reps / 30)
    const lighter = [...loads].reverse().find((kg) => kg < lastWeight && repsAt(oneRepMax, kg, 0) >= baseReps)
    if (lighter !== undefined) return { sets, reps: baseReps, weightKg: lighter }
    return { sets, reps: Math.max(Math.min(baseReps, MIN_LOADED_REPS), Math.min(last.reps, cap)), weightKg: lastWeight }
  }

  if (!last.allSetsCompleted || deload) {
    return { sets, reps: lastReps, weightKg: lastWeight }
  }

  // Por tiempo y con la respuesta de cuánto más se aguantaba (D-103): manda ella.
  if (exercise.work.isTimed && last.holdReserve !== null) {
    return { sets, reps: Math.min(lastReps + HOLD_PROGRESSION_BY_RESERVE[last.holdReserve], cap), weightKg: lastWeight }
  }

  // Con pocas repeticiones sin peso, de una en una (D-138): de 3 a 5 es un 66 % más, y se fallaba siempre.
  const repStep = !usesLoad(exercise) && lastReps < SMALL_STEP_BELOW ? 1 : REP_PROGRESSION_STEP
  const baseStep = exercise.work.isTimed ? HOLD_PROGRESSION_STEP : repStep
  if (last.capacity && !exercise.work.isTimed) {
    const work = fromCapacity(last.capacity, {
      loads,
      lastWeight,
      lastReps,
      baseReps,
      cap,
      step: baseStep,
      reserve: RESERVE_REPS[targetReserveFor({ intensity })],
    })
    if (work) return { sets, ...work }
  }

  // Lo dicho del propio ejercicio manda sobre el esfuerzo de la sesión (D-052).
  const atLimit = last.reserve !== null ? last.reserve === 'ninguna' : last.effort !== null && last.effort >= AT_LIMIT_EFFORT
  if (atLimit) {
    return { sets, reps: lastReps, weightKg: lastWeight }
  }

  if (lastWeight !== null && baseWeight !== null && lastWeight < baseWeight) {
    return { sets, reps: lastReps, weightKg: baseWeight }
  }

  // En el techo y con un peso mayor a mano: se sube de peso y se vuelve a las repeticiones de partida.
  const heavier = lastWeight === null ? null : nextLoad(loads, lastWeight)
  if (heavier !== null && lastReps >= cap) {
    return { sets, reps: baseReps, weightKg: heavier }
  }

  const easy = last.reserve !== null ? last.reserve === 'tres_mas' : last.effort !== null && last.effort <= EASY_EFFORT
  const step = easy ? baseStep * 2 : baseStep
  return {
    sets,
    reps: Math.min(lastReps + step, cap),
    weightKg: lastWeight,
  }
}

/**
 * La carga exacta a partir de lo que el usuario puede hacer (D-056).
 *
 * - Con carga y un 1RM estimado, dejando la reserva buscada: el siguiente peso
 *   si con él caben las repeticiones de partida (o, ya en el techo, dos pasos
 *   menos: un salto de 8 a 10 kg es un 25 %); si no, el mismo peso si caben
 *   casi las de la última vez (un paso menos como mucho); si tampoco, el peso
 *   más ligero con el que caben las de partida. Ni con el más ligero, el más
 *   ligero con las que quepan.
 * - Sin carga: las repeticiones hasta el fallo menos la reserva.
 *
 * Con el mismo peso, nunca más de dos pasos por encima ni uno por debajo de la
 * última vez: la estimación orienta, no da saltos. `null` si no hay con qué
 * estimar y manda la progresión de siempre.
 */
function fromCapacity(
  capacity: NonNullable<LastPerformance['capacity']>,
  options: {
    loads: readonly number[]
    lastWeight: number | null
    lastReps: number
    baseReps: number
    cap: number
    step: number
    reserve: number
  },
): Omit<SuggestedWork, 'sets'> | null {
  const { loads, lastWeight, lastReps, baseReps, cap, step, reserve } = options
  const bounded = (reps: number) => clamp(reps, Math.max(1, lastReps - step), Math.min(cap, lastReps + 2 * step))
  /*
   * Sobrecarga progresiva (D-098): si la última vez se hicieron todas las
   * series dejando al menos la reserva buscada, con el mismo peso se sube una
   * repetición. Sin esto, contestar siempre «1–2» (que es justo lo que se busca)
   * dejaba el ejercicio igual para siempre: la estimación devolvía lo mismo.
   */
  const onTarget = capacity.reps !== undefined && (capacity.reserveReps ?? 0) >= reserve
  const atLeast = (reps: number) => (onTarget ? Math.max(reps, (capacity.reps ?? 0) + MIN_OVERLOAD_REPS) : reps)

  if (lastWeight === null) {
    return { reps: bounded(atLeast(capacity.repsToFailure - reserve)), weightKg: null }
  }
  if (capacity.oneRepMax === null || loads.length === 0) return null

  const oneRepMax = capacity.oneRepMax
  const at = (kg: number) => repsAt(oneRepMax, kg, reserve)

  const heavier = nextLoad(loads, lastWeight)
  const enough = lastReps >= cap ? baseReps - 2 * step : baseReps
  // Al subir de peso, nunca una o dos repeticiones sueltas (D-150): tres, aunque queden justas la primera vez.
  if (heavier !== null && at(heavier) >= Math.max(1, enough)) return { reps: clamp(at(heavier), MIN_VIABLE_REPS, cap), weightKg: heavier }

  if (at(lastWeight) >= Math.max(1, Math.min(baseReps, lastReps) - step)) {
    // Con el mismo peso solo si la serie medida fue con ese peso: si no, la estimación manda.
    const sameWeight = capacity.weightKg === lastWeight
    return { reps: bounded(sameWeight ? atLeast(at(lastWeight)) : at(lastWeight)), weightKg: lastWeight }
  }

  const lighter = loads.filter((kg) => kg < lastWeight).reverse()
  const fitting = lighter.find((kg) => at(kg) >= baseReps)
  if (fitting !== undefined) return { reps: Math.min(at(fitting), cap), weightKg: fitting }
  const lightest = lighter[lighter.length - 1] ?? lastWeight
  return { reps: clamp(at(lightest), 1, cap), weightKg: lightest }
}

// ---------------------------------------------------------------------------
// Selección de ejercicios
// ---------------------------------------------------------------------------

/**
 * Ajusta el ejercicio a la dificultad objetivo usando su propia cadena de variantes.
 *
 * Es lo que permite responder a «hoy necesitas una variante más ligera de empuje»
 * con un ejercicio concreto en lugar de con menos series.
 */
export function adaptDifficulty(
  exercise: Exercise,
  target: Difficulty,
  options: {
    history?: readonly WorkoutSession[]
    catalog?: readonly Exercise[]
    gear?: UserEquipment
    goal?: TrainingGoal
    youth?: boolean
    /**
     * `light`: se baja a la variante accesible aunque se domine (D-008), salvo si
     * esta ya se hace entera (D-099), y solo se
     * sube por debajo del objetivo. `deload`: se sigue en la variante que tocaba,
     * sin subir (D-031).
     */
    mode?: 'normal' | 'light' | 'deload'
  } = {},
): Exercise {
  const { history = [], catalog, gear = LEGACY_EQUIPMENT, goal = DEFAULT_GOAL, mode = 'normal', youth = false } = options
  const equipment = availableEquipment(gear)

  if (exercise.difficulty > target) {
    /*
     * Un día ligero no baja de lo que ya se hace entero (D-099): lo ligero son
     * menos series y más reserva. Antes bajaba siempre a la variante accesible
     * y quien hacía flexiones volvía a las inclinadas cada víspera de partido.
     */
    if (mode === 'light' && lastPerformanceOf(exercise.id, history)?.allSetsCompleted) return exercise
    const easier = variantOf(exercise, 'easier', catalog, equipment)
    // Lo que ya se dominó no se vuelve a hacer: de ahí se subió a esta (D-089).
    if (mode === 'light' || easier === exercise || !hasMastered(easier, history, gear, goal, youth)) return easier
    if (!reachable(exercise, history, catalog)) return easier
  }
  if (mode === 'deload') return exercise
  // Se sube de variante al dominarla, también por encima del nivel de partida (D-089).
  if ((mode === 'normal' || exercise.difficulty < target) && hasMastered(exercise, history, gear, goal, youth)) {
    const harder = variantOf(exercise, 'harder', catalog, equipment)
    return harder === exercise || reachable(harder, history, catalog) ? harder : exercise
  }
  return exercise
}

/** Dominar una variante no basta si de la siguiente, aún sin probar, apenas saldrían una o dos (D-148). */
function reachable(exercise: Exercise, history: readonly WorkoutSession[], catalog?: readonly Exercise[]): boolean {
  if (lastPerformanceOf(exercise.id, history)) return true
  const evidence = relatedEvidence(exercise, history, catalog)
  return evidence === null || isViable(exercise, evidence)
}

/**
 * Margen de dificultad dentro del cual dos ejercicios son equivalentes para la
 * rotación (D-020): a ±1 del objetivo, gana el que lleva más tiempo sin usarse.
 * Más lejos solo entran si no queda nada dentro.
 */
export const ROTATION_DIFFICULTY_BAND = 1

/** Sin uso registrado: más antiguo que cualquier día, así que va primero. */
const NEVER_USED = ''

/**
 * Orden de los candidatos de una categoría (D-020). Determinista, por este orden:
 *
 * 1. Dentro del margen de dificultad antes que fuera.
 * 2. El que lleva más tiempo sin usarse (nunca usado, el primero). Se mira la
 *    variante que de verdad se hará, tras ajustar la dificultad.
 * 3. A igual antigüedad, el que se ha usado menos veces: si no, el primero del
 *    catálogo ganaría siempre los empates del mismo día.
 * 4. El más cercano a la dificultad objetivo.
 * 5. El orden del catálogo.
 *
 * Sin historial, 2 y 3 empatan siempre y el orden es exactamente el de antes.
 */
function rotationOrder(
  candidates: readonly Exercise[],
  target: Difficulty,
  adapt: (exercise: Exercise) => Exercise,
  usage: ReadonlyMap<string, ExerciseUsage>,
  lagging: readonly Subgroup[] = [],
): Exercise[] {
  const keyed = candidates.map((exercise, index) => {
    const distance = Math.abs(exercise.difficulty - target)
    const used = usage.get(adapt(exercise).id)
    return {
      exercise,
      outOfBand: distance > ROTATION_DIFFICULTY_BAND ? 1 : 0,
      // La parte que va por detrás de su pareja esta semana, antes (D-053).
      balance: subgroupsOf(exercise.id).some((subgroup) => lagging.includes(subgroup)) ? 0 : 1,
      lastUse: used?.lastUse ?? NEVER_USED,
      uses: used?.uses ?? 0,
      distance,
      index,
    }
  })
  keyed.sort(
    (a, b) =>
      a.outOfBand - b.outOfBand ||
      a.balance - b.balance ||
      compareDays(a.lastUse, b.lastUse) ||
      a.uses - b.uses ||
      a.distance - b.distance ||
      a.index - b.index,
  )
  return keyed.map((item) => item.exercise)
}

/** `DayKey` locales: se ordenan bien como texto, y «nunca» (`''`) va primero. */
function compareDays(a: DayKey, b: DayKey): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/**
 * Reparte los ejercicios entre las categorías del foco, alternando, para que una
 * sesión de tren superior no acabe siendo cuatro empujes seguidos.
 *
 * Cada candidato se ajusta a la dificultad objetivo **antes** de aceptarlo. Dos
 * candidatos distintos pueden acabar en la misma variante, así que los duplicados
 * se descartan y se sigue tirando del pool hasta completar la sesión.
 *
 * Rotación (D-020): dentro de cada categoría, el que lleva más tiempo sin usarse
 * (`rotationOrder`); y empieza la categoría que lleva más tiempo sin usarse, para
 * que en una sesión corta de cuerpo completo no se quede siempre fuera la misma.
 */
function selectExercises(
  pool: readonly Exercise[],
  focus: SessionFocus,
  count: number,
  adapt: (exercise: Exercise) => Exercise,
  target: Difficulty,
  usage: ReadonlyMap<string, ExerciseUsage>,
  lagging: readonly Subgroup[] = [],
): Exercise[] {
  const byCategory = new Map<ExerciseCategory, Exercise[]>()
  const categoryLastUse = new Map<ExerciseCategory, DayKey>()

  for (const category of FOCUS_CATEGORIES[focus]) {
    const candidates = pool.filter((exercise) => exercise.category === category)
    byCategory.set(category, rotationOrder(candidates, target, adapt, usage, lagging))

    let latest = NEVER_USED
    for (const exercise of candidates) {
      for (const id of [exercise.id, adapt(exercise).id]) {
        const used = usage.get(id)?.lastUse ?? NEVER_USED
        if (used > latest) latest = used
      }
    }
    categoryLastUse.set(category, latest)
  }

  // Orden estable: sin historial, el del foco, como antes.
  const categories = [...FOCUS_CATEGORIES[focus]].sort((a, b) =>
    compareDays(categoryLastUse.get(a) ?? NEVER_USED, categoryLastUse.get(b) ?? NEVER_USED),
  )

  const selected: Exercise[] = []
  const taken = new Set<string>()
  const takenFamilies = new Set<string>()

  /*
   * Dos pasadas (D-020.1). La primera es la selección de siempre, pero deja para
   * después un candidato cuya familia ya está en la sesión: dos variantes de lo
   * mismo («Zancadas» y «Zancada atrás») no van juntas si hay otra cosa. Solo si
   * así no se llena la sesión, la segunda recorre el mismo orden permitiendo
   * repetir familia. Variedad preferida, no restricción: la sesión nunca sale
   * más corta que antes, y un ejercicio sin familia no se aparta nunca.
   */
  for (const allowFamilyRepeat of [false, true]) {
    // Cada pasada parte del orden de rotación entero: lo que la primera apartó
    // por la familia sigue disponible para la segunda.
    const queues = new Map(categories.map((category) => [category, [...(byCategory.get(category) ?? [])]]))

    let progressed = true
    while (selected.length < count && progressed) {
      progressed = false
      for (const category of categories) {
        if (selected.length >= count) break
        const queue = queues.get(category)!

        // Se sigue sacando de esta categoría hasta encontrar una variante nueva.
        while (queue.length > 0) {
          const adapted = adapt(queue.shift() as Exercise)
          if (taken.has(adapted.id)) continue
          if (!allowFamilyRepeat && adapted.family && takenFamilies.has(adapted.family)) continue
          taken.add(adapted.id)
          if (adapted.family) takenFamilies.add(adapted.family)
          selected.push(adapted)
          progressed = true
          break
        }
      }
    }
    if (selected.length >= count) break
  }

  return selected
}

/**
 * Cómo se monta cada sesión de fuerza (D-073), como lo haría un entrenador:
 * cada hueco acepta estos patrones y los huecos van en orden, los compuestos
 * primero y los accesorios detrás. Con pocos ejercicios entran los primeros.
 * Movilidad e intervalos no tienen plantilla: siguen repartiendo por categoría.
 */
export const SESSION_TEMPLATES: Partial<Record<SessionFocus, readonly (readonly MovementPattern[])[]>> = {
  tren_superior: [
    ['empuje_horizontal'],
    ['tiron_vertical', 'tiron_horizontal'],
    ['empuje_vertical'],
    ['tiron_horizontal', 'tiron_vertical'],
    ['biceps', 'triceps'],
    ['biceps', 'triceps', 'hombro'],
  ],
  // El core entra en la de piernas (D-091): con un reparto por zonas, si no, se queda semanas sin trabajar.
  tren_inferior: [['sentadilla'], ['bisagra'], ['zancada'], ['bisagra', 'gluteo'], ['core'], ['gemelos']],
  cuerpo_completo: [
    ['sentadilla', 'zancada'],
    ['empuje_horizontal'],
    ['tiron_vertical', 'tiron_horizontal'],
    ['bisagra'],
    ['empuje_vertical', 'tiron_horizontal', 'tiron_vertical'],
    ['core'],
  ],
}

/**
 * Las plantillas de fuerza con brazos y hombros (D-092), para quien los pide en
 * su perfil. Los accesorios suben de puesto para que quepan aunque los
 * descansos largos dejen sitio para pocos ejercicios; en la sesión van igualmente
 * al final, detrás de los compuestos.
 */
export const ACCESSORY_TEMPLATES: Partial<Record<SessionFocus, readonly (readonly MovementPattern[])[]>> = {
  tren_superior: [
    ['empuje_horizontal'],
    ['tiron_vertical', 'tiron_horizontal'],
    ['empuje_vertical'],
    ['biceps', 'triceps'],
    ['hombro', 'biceps', 'triceps'],
    ['tiron_horizontal', 'tiron_vertical'],
  ],
  cuerpo_completo: [
    ['sentadilla', 'zancada'],
    ['empuje_horizontal'],
    ['tiron_vertical', 'tiron_horizontal'],
    ['bisagra'],
    ['biceps', 'triceps', 'hombro'],
    ['core'],
  ],
}

/** Los compuestos primero y los accesorios detrás, sin cambiar el orden dentro de cada grupo (D-092). */
function compoundsFirst(exercises: readonly Exercise[]): Exercise[] {
  return [...exercises.filter((exercise) => !isIsolation(exercise)), ...exercises.filter(isIsolation)]
}

/**
 * La selección por patrones (D-073). Cada hueco toma, del orden de rotación de
 * siempre (D-020, D-053), el primero de sus patrones que no repita ejercicio
 * ni familia; prefiere un patrón que la sesión aún no tenga (un tirón vertical
 * y otro horizontal, no dos remos) y, en los compuestos, uno por repeticiones
 * antes que uno de tiempo. Un hueco sin candidato se salta, y si así no se
 * llena la sesión, se completa con el reparto por categoría.
 */
function selectByPattern(
  pool: readonly Exercise[],
  focus: SessionFocus,
  template: readonly (readonly MovementPattern[])[],
  count: number,
  adapt: (exercise: Exercise) => Exercise,
  target: Difficulty,
  usage: ReadonlyMap<string, ExerciseUsage>,
  lagging: readonly Subgroup[] = [],
  exhausted: (exercise: Exercise) => boolean = () => false,
): Exercise[] {
  const ordered = rotationOrder(pool, target, adapt, usage, lagging)
  const slots: (Exercise | null)[] = template.slice(0, count).map(() => null)
  const taken = new Set<string>()
  const takenFamilies = new Set<string>()
  const usedPatterns = new Set<MovementPattern>()

  // Nunca dos variantes de la misma familia: tres flexiones distintas no son una sesión (D-020.1).
  slots.forEach((_, index) => {
    const accepts = template[index]
    const candidates = ordered
      .filter((exercise) => {
        const pattern = patternOf(exercise)
        return pattern !== null && accepts.includes(pattern)
      })
      .map((exercise, order) => ({
        exercise,
        spent: exhausted(exercise) ? 1 : 0,
        repeated: usedPatterns.has(patternOf(exercise)!) ? 1 : 0,
        fallback: isPatternFallback(exercise) ? 1 : 0,
        timed: exercise.work.isTimed && !isIsolation(exercise) ? 1 : 0,
        order,
      }))
      .sort((a, b) => a.spent - b.spent || a.repeated - b.repeated || a.fallback - b.fallback || a.timed - b.timed || a.order - b.order)
    for (const { exercise } of candidates) {
      const adapted = adapt(exercise)
      if (taken.has(adapted.id)) continue
      if (adapted.family && takenFamilies.has(adapted.family)) continue
      taken.add(adapted.id)
      if (adapted.family) takenFamilies.add(adapted.family)
      usedPatterns.add(patternOf(adapted) ?? patternOf(exercise)!)
      slots[index] = adapted
      break
    }
  })

  const selected = slots.filter((exercise): exercise is Exercise => exercise !== null)
  if (selected.length >= count) return selected
  /*
   * Lo que falte, del reparto de siempre, pero sin repetir familia ni meter un
   * tercer ejercicio del mismo patrón. Si aun así no se llena, la sesión sale
   * con menos ejercicios: mejor eso que relleno.
   */
  const patternCount = (pattern: MovementPattern | null) =>
    selected.filter((exercise) => patternOf(exercise) === pattern).length
  for (const exercise of selectExercises(pool, focus, pool.length, adapt, target, usage, lagging)) {
    if (selected.length >= count) break
    if (taken.has(exercise.id)) continue
    if (exercise.family && takenFamilies.has(exercise.family)) continue
    if (patternCount(patternOf(exercise)) >= MAX_PER_PATTERN) continue
    taken.add(exercise.id)
    if (exercise.family) takenFamilies.add(exercise.family)
    selected.push(exercise)
  }
  /*
   * Si ni así llega al mínimo —una zona a cuidar o el material dejan muy poco—,
   * se repite familia (D-020.1): una sesión de tres ejercicios parecidos antes
   * que una de uno.
   */
  for (const exercise of selectExercises(pool, focus, pool.length, adapt, target, usage, lagging)) {
    if (selected.length >= Math.min(count, MIN_EXERCISES)) break
    if (taken.has(exercise.id)) continue
    taken.add(exercise.id)
    selected.push(exercise)
  }
  return selected
}

/** Como mucho dos ejercicios del mismo patrón en una sesión (D-073). */
const MAX_PER_PATTERN = 2

export function buildSession(options: SessionBuildOptions): PlannedSession {
  const session = withLearnedVolume(baseSession(options), options)
  return options.easeSets ? withFewerSets(session, options.easeSets, options) : session
}

/** Un día que le pasa factura (D-149): un ajuste pequeño, no otra sesión. */
export const EASED_ON_BAD_DAY = 2
/** Antes de algo importante (D-151): todos los que tengan tres series o más. */
export const EASED_ON_TAPER = 99

/**
 * Una serie menos en los `most` últimos ejercicios que tengan tres o más. Los
 * días ligeros y la descarga ya hacen menos.
 */
function withFewerSets(session: PlannedSession, most: number, { intensity, deload = false }: SessionBuildOptions): PlannedSession {
  if (deload || intensity === 'ligera' || !FOCUS_STRENGTH_FOCUSES.includes(session.focus)) return session
  const able = session.exercises.filter((item) => isMainExercise(item) && item.sets > MIN_SETS)
  // Una superserie (D-116) va siempre entera: los dos pierden la serie o ninguno.
  const partners = (item: PlannedExercise) => (item.superset ? session.exercises.filter((other) => other.superset === item.superset) : [item])
  const eased: PlannedExercise[] = []
  for (const item of [...able].reverse()) {
    const unit = partners(item)
    if (eased.includes(item) || eased.length + unit.length > most || !unit.every((other) => able.includes(other))) continue
    eased.push(...unit)
  }
  if (eased.length === 0) return session
  const exercises = session.exercises.map((item) => (eased.includes(item) ? { ...item, sets: item.sets - 1 } : item))
  return { ...session, exercises, estimatedMinutes: estimateMinutes(exercises) }
}

/** Series que puede llegar a tener un ejercicio con la serie de más de lo aprendido (D-146). */
const LEARNED_MAX_SETS = 4

/**
 * Lo aprendido de cada músculo (D-146), repartido en la semana: con dos series
 * de más, una en cada una de las dos primeras sesiones que lo trabajan. Solo en
 * días normales, fuera de la descarga, y la de más solo si cabe en el tiempo.
 */
function withLearnedVolume(session: PlannedSession, options: SessionBuildOptions): PlannedSession {
  const { volumeAdjust = {}, today, history = [], intensity, deload = false, availableMinutes } = options
  if (!today || deload || intensity === 'ligera' || !FOCUS_STRENGTH_FOCUSES.includes(session.focus)) return session
  const catalog = options.catalog ?? EXERCISE_CATALOG
  const already = groupSessionsThisWeek(history, today, catalog)
  let exercises = [...session.exercises]
  // El salto se queda como está: es calidad, no volumen (D-033).
  const works = (item: PlannedExercise, group: MuscleGroup) => {
    const exercise = catalog.find((candidate) => candidate.id === item.exerciseId)
    return isMainExercise(item) && exercise !== undefined && exercise.category !== 'pliometria' && exercise.primaryMuscles.includes(group)
  }
  const changed = new Set<string>()
  for (const [group, adjust] of Object.entries(volumeAdjust) as [MuscleGroup, number][]) {
    if ((already[group] ?? 0) >= Math.abs(adjust)) continue
    const candidates = exercises.filter((item) => works(item, group) && !changed.has(item.exerciseId))
    const item = adjust > 0
      ? candidates.find((candidate) => candidate.sets < LEARNED_MAX_SETS)
      : candidates.findLast((candidate) => candidate.sets > MIN_SETS)
    if (!item) continue
    const next = exercises.map((other) => (other === item ? { ...other, sets: other.sets + Math.sign(adjust) } : other))
    if (adjust > 0 && estimateMinutes(next) > availableMinutes) continue
    exercises = next
    changed.add(item.exerciseId)
  }
  return changed.size === 0 ? session : { ...session, exercises, estimatedMinutes: estimateMinutes(exercises) }
}

function baseSession(options: SessionBuildOptions): PlannedSession {
  // El cardio suave es un solo bloque, sin calentamiento ni series (D-120).
  if (options.focus === 'cardio_suave') return buildCardioSession(options)
  const {
    focus,
    intensity,
    availableMinutes,
    goals,
    experience,
    avoidMuscleGroups = [],
    catalog,
    gear = LEGACY_EQUIPMENT,
    history = [],
    today,
    deload = false,
    jumpSport = false,
    balanceWarmup = false,
    protectHamstrings = false,
    priorityExerciseIds = [],
    focusGroups = [],
    anchorExerciseIds = [],
    dislikedExerciseIds = [],
    exerciseLevels = {},
    warmupExtras = [],
    sportWarmup = [],
    preferUnilateral = false,
    careZones = [],
    soreMuscles = [],
    sex = null,
    strengthAccessories = false,
    youth = false,
    noJumps = false,
    bodyStartFactor = 1,
  } = options

  const equipment = availableEquipment(gear)
  // Cuándo se usó por última vez cada ejercicio: lo que ordena la rotación (D-020).
  const usage = exerciseUsage(history, { catalog: catalog ?? EXERCISE_CATALOG, today })
  // Lo que va por detrás de su pareja esta semana: cuádriceps o isquios, bíceps o tríceps (D-053).
  const lagging = today ? laggingSubgroups(history, today, catalog ?? EXERCISE_CATALOG) : []

  const forFocus = exercisesForFocus(focus, catalog)
  // Filtros innegociables: nada que necesite material inexistente ni que cargue una zona a cuidar (D-051).
  const safe = (exercise: { id: string }) => !loadsCareZone(exercise.id, careZones)
  // Ni lo que, con sus pesas más ligeras, ya es demasiado para empezar (D-091).
  const heavy = (exercise: Exercise) => tooHeavyToStart(exercise, { gear, experience, sex, history })
  const executable = forFocus.filter((exercise) => isAvailable(exercise, equipment) && safe(exercise) && !heavy(exercise))
  // Lo que tiene agujetas descansa (D-117). Si así no queda sesión —el usuario ha pedido justo esa zona—, se hace igual.
  const fresh = executable.filter((exercise) => !worksSoreMuscle(exercise, soreMuscles))
  const restsSore = soreMuscles.length > 0 && fresh.length >= MIN_EXERCISES && !sorenessOfFocus(focus, soreMuscles, executable).blocked
  const rested = restsSore ? fresh : executable
  const allowed = exercisesAvoidingGroups(rested, avoidMuscleGroups)
  // Ninguna variante vuelve a meter lo que se ha dejado fuera.
  const cares = (exercise: Exercise) => safe(exercise) && !(restsSore && worksSoreMuscle(exercise, soreMuscles))

  // Si evitar grupos deja la sesión demasiado corta, es mejor una sesión completa
  // que ninguna: decidir no entrenar es competencia de las reglas, no del constructor.
  const usable = allowed.length >= MIN_EXERCISES ? allowed : rested
  // Lo que no gusta se aparta si quedan suficientes; antes una sesión completa que una corta (D-037).
  const liked = usable.filter((exercise) => !dislikedExerciseIds.includes(exercise.id))
  const pool = liked.length >= MIN_EXERCISES ? liked : usable
  // El core de un enfoque (D-123) también en las sesiones cuyo foco no lo trae, con los mismos filtros.
  const focusCoreExtras = focusGroups.includes('core') && !FOCUS_CATEGORIES[focus].includes('core')
    ? exercisesAvoidingGroups(
        exercisesForFocus('core_movilidad', catalog).filter(
          (exercise) =>
            exercise.category === 'core' &&
            isAvailable(exercise, equipment) &&
            safe(exercise) &&
            !heavy(exercise) &&
            !worksSoreMuscle(exercise, soreMuscles) &&
            !dislikedExerciseIds.includes(exercise.id),
        ),
        avoidMuscleGroups,
      )
    : []

  const goal = options.goal ?? sessionGoalFrom(goals)
  const conditioning = focus === 'acondicionamiento'
  const target = targetDifficultyFor(experience, intensity, conditioning ? DEFAULT_GOAL : goal)
  // El calentamiento y la vuelta a la calma salen del mismo tiempo (D-032).
  const phaseCatalog = catalog ?? EXERCISE_CATALOG
  const warmsUp = warmsUpFor(focus)
  // Lo que sí se prescribe: el equilibrio de quien salta (D-033) y los correctivos del escaneo (D-041).
  const targetedIds = warmsUp
    ? [...new Set([...(jumpSport || balanceWarmup ? [JUMP_SPORT_WARMUP] : []), ...warmupExtras.slice(0, MAX_WARMUP_EXTRAS), ...sportWarmup.slice(0, 1)])].filter((id) =>
        safe({ id }),
      )
    : []
  // Con poco tiempo, el calentamiento se recorta antes que el entrenamiento (D-086).
  // Lo prescrito (correctivos, equilibrio) y la movilidad de quien la busca no se tocan.
  const shortSession = availableMinutes <= SHORT_SESSION_MINUTES
  const jointSeconds = goals.includes('movilidad')
    ? JOINT_MOBILITY_GOAL_SECONDS
    : shortSession
      ? SHORT_JOINT_MOBILITY_SECONDS
      : JOINT_MOBILITY_SECONDS
  const approachLimit = shortSession ? SHORT_APPROACH_EXERCISES : APPROACH_EXERCISES
  const activation = warmsUp
    ? phaseExercises(ACTIVATION_EXERCISES.filter((id) => safe({ id })), 'calentamiento', phaseCatalog, 'activacion').map((item) =>
        shortSession ? { ...item, reps: SHORT_ACTIVATION_SECONDS } : item,
      )
    : []
  const joint = warmsUp
    ? phaseExercises([JOINT_MOBILITY], 'calentamiento', phaseCatalog, 'movilidad').map((item) => ({ ...item, reps: jointSeconds }))
    : []
  const targeted = phaseExercises(targetedIds, 'calentamiento', phaseCatalog, 'movilidad')
  const mobility = [...joint, ...targeted]
  // Los intervalos son por tiempo: no llevan series de aproximación (D-047).
  const approachMinutes = conditioning ? 0 : approachLimit * APPROACH_MINUTES
  const phaseMinutes = warmsUp ? estimateMinutes([...activation, ...mobility]) + approachMinutes : 0
  // Con un deporte de salto, o si la sesión es de rendimiento (D-047), un salto abre el entrenamiento y ocupa un hueco (D-033).
  const jump =
    !noJumps && (jumpSport || goal === 'rendimiento_deportivo') && JUMP_FOCUSES.includes(focus) && intensity === 'moderada'
      ? jumpExerciseFor(phaseCatalog.filter((exercise) => !worksSoreMuscle(exercise, soreMuscles)), equipment, target, usage, dislikedExerciseIds, careZones)
      : null
  // Lo que falta esta semana de abdominales, gemelos y zancada (D-142). Los abdominales salen de todo el catálogo: valen con cualquier foco.
  const basics =
    today && FOCUS_STRENGTH_FOCUSES.includes(focus)
      ? {
          missing: missingBasics(history, today),
          pool: [
            ...pool.filter((exercise) => exercise.category !== 'core'),
            ...exercisesAvoidingGroups(
              (catalog ?? EXERCISE_CATALOG).filter(
                (exercise) =>
                  exercise.category === 'core' &&
                  !exercise.warmupOnly &&
                  isAvailable(exercise, equipment) &&
                  safe(exercise) &&
                  !heavy(exercise) &&
                  !worksSoreMuscle(exercise, soreMuscles) &&
                  !dislikedExerciseIds.includes(exercise.id),
              ),
              avoidMuscleGroups,
            ),
          ],
        }
      : null
  /** La sesión con `count` ejercicios de entrenamiento (sin contar el salto). */
  // Lo que cuenta para dominar y subir: en un día normal, sin los ligeros ni las descargas (D-109).
  const progress = intensity === 'ligera' || deload ? history : progressionHistory(history)
  // En descarga no se pasa a una variante más difícil: sin historial no hay «dominado».
  /*
   * Quedarse muy corto dos veces seguidas baja a la variante más fácil (D-116),
   * también por debajo del nivel elegido: 5 flexiones de 10 cada semana no
   * progresan. Cuando la fácil se domina, se vuelve a la de antes.
   */
  const easierIfShort = (variant: Exercise): Exercise => {
    if (!fallingShort(variant, progress)) return variant
    const easier = variantOf(variant, 'easier', catalog, equipment)
    if (easier === variant || !cares(easier) || heavy(easier) || hasMastered(easier, progress, gear, goal, youth)) return variant
    return easier
  }
  const variantFor = (exercise: Exercise) => {
    // El nivel que eligió el usuario manda sobre la dificultad objetivo (D-065): se parte de él
    // y se sube por la cadena de variantes mientras se domine, como con cualquier otro.
    const chosen = chosenLevel(exercise, exerciseLevels, { catalog, equipment, careZones })
    if (chosen) {
      let level = chosen
      while (!deload && hasMastered(level, progress, gear, goal, youth)) {
        const harder = variantOf(level, 'harder', catalog, equipment)
        if (harder === level || !cares(harder) || heavy(harder)) break
        level = harder
      }
      return easierIfShort(level)
    }
    const variant = adaptDifficulty(exercise, target, {
      history: progress,
      catalog,
      gear,
      goal,
      youth,
      mode: deload ? 'deload' : intensity === 'ligera' ? 'light' : 'normal',
    })
    // Una variante que carga una zona a cuidar no sustituye a la que no la carga (D-051),
    // ni una que pide más peso del que se puede empezar (D-091).
    // Un superman no es un remo más fácil (D-142): con una pesa que puede mover, se rema.
    if (variant.id === 'superman' && patternOf(exercise) === 'tiron_horizontal' && !isPatternFallback(exercise)) return easierIfShort(exercise)
    return easierIfShort(cares(variant) && !heavy(variant) ? variant : exercise)
  }
  // El nivel elegido puede ser justo la variante que trabaja lo que tiene agujetas (D-117).
  const adapt = (exercise: Exercise) => {
    const variant = variantFor(exercise)
    return cares(variant) ? variant : exercise
  }
  // Dominado y sin variante más difícil (D-089): primero la escalera (D-108) y, cuando
  // ya no da más de sí, mejor otro de su patrón si lo hay.
  const atTop = (variant: Exercise): boolean => variantOf(variant, 'harder', catalog, equipment) === variant
  const exhausted = (exercise: Exercise): boolean => {
    if (deload) return false
    const variant = adapt(exercise)
    return atTop(variant) && stallStage(variant, progress, gear, goal, youth) > STALL_STEPS
  }
  // Los principales del bloque que se pueden hacer hoy, en su variante del día (D-057).
  const anchors = anchorExerciseIds
    .map((id) => pool.find((exercise) => exercise.id === id))
    .filter((exercise): exercise is Exercise => exercise !== undefined)
    .filter((exercise) => !exhausted(exercise))
    // Un bloque empezado con el superman pasa al remo si hay con qué (D-142).
    .map((exercise) => (exercise.id === 'superman' ? (pool.find((other) => other.id === 'remo-unilateral') ?? exercise) : exercise))
    .map(adapt)
  // Brazos y hombros también en fuerza, si se pidieron (D-092). Las de hipertrofia ya los llevan.
  const withAccessories = strengthAccessories && LOW_REP_GOALS.includes(goal) && ACCESSORY_TEMPLATES[focus] !== undefined
  const assemble = (count: number): PlannedSession => {
    const template = withAccessories ? ACCESSORY_TEMPLATES[focus] : SESSION_TEMPLATES[focus]
    const chosen = template
      ? selectByPattern(pool, focus, template, count, adapt, target, usage, lagging, exhausted)
      : selectExercises(pool, focus, count, adapt, target, usage, lagging)
    const picked = withAccessories ? compoundsFirst(chosen) : chosen
    // Con tres huecos o menos, uno queda libre para rotar: si no, el bloque entero es la misma sesión (D-148).
    const selected = withAnchors(picked, picked.length <= 3 ? anchors.slice(0, 2) : anchors)

    // Un objetivo medible gana su hueco: se entrena lo que se quiere mejorar (D-035).
    // Un objetivo lo pidió el usuario: entra aunque el ejercicio esté entre los que no gustan.
    // Los isquios de quien salta, igual (D-108): si la sesión no lleva ninguno, entra uno.
    const hamstring = protectHamstrings && !selected.some((exercise) => HAMSTRING_EXERCISES.includes(exercise.id))
      ? hamstringFor(usable, dislikedExerciseIds)
      : null
    const withTargets = withPriority(selected, usable, [...priorityExerciseIds, ...(hamstring ? [hamstring.id] : [])])
    // Las zonas de un enfoque (D-123): si la sesión no trae ninguno de esa zona, entra uno.
    const withGoals = FOCUS_STRENGTH_FOCUSES.includes(focus)
      ? withFocusGroups(withTargets, {
          groups: focusGroups,
          pool,
          coreExtras: focusCoreExtras,
          keep: [...priorityExerciseIds, ...(hamstring ? [hamstring.id] : [])],
          adapt,
          usage,
          exhausted,
        })
      : withTargets
    // Con diferencia entre lados, al menos un ejercicio a una mano o una pierna (D-041).
    const sided = preferUnilateral && !conditioning ? withUnilateral(withGoals, pool, priorityExerciseIds) : withGoals
    const basicsOptions = basics
      ? { ...basics, keep: [...priorityExerciseIds, ...anchors.filter((anchor) => patternOf(anchor) !== 'sentadilla').map((anchor) => anchor.id)], adapt, usage, exhausted }
      : null
    const lunged = basicsOptions ? withWeeklyLunge(sided, basicsOptions) : sided
    const prioritized =
      basicsOptions && today && availableMinutes < MIN_MINUTES_FOR_BASIC
        ? withShortCore(lunged, { ...basicsOptions, keep: priorityExerciseIds }, recentPatterns(history, today))
        : lunged

    // El salto va primero: con las piernas frescas sale mejor y con menos riesgo (D-033).
    const main = jump ? [jump, ...prioritized] : prioritized

    const plan = (exercise: Exercise): PlannedExercise => {
      const work = suggestWorkFor(exercise, { intensity, goal, experience, history, deload, gear, sex, youth, bodyStartFactor })
      // Descanso y cadencia del objetivo con que se trabaja este ejercicio (D-073): la
      // plancha no descansa 2 minutos y, con una pesa corta, la fuerza se busca bajando despacio.
      const workGoal = workGoalFor(exercise, goal, gear, youth)
      const slow = workGoal !== goal && !isIsolation(exercise)
      // La escalera contra el estancamiento (D-108): solo en días normales y sin variante más difícil.
      const stage = !deload && intensity !== 'ligera' && atTop(exercise) ? stallStage(exercise, progress, gear, goal, youth) : 0
      const stallTempo = exercise.work.isTimed ? null : stage >= 3 ? PAUSE_TEMPO : stage === 2 ? SLOW_TEMPO : null
      return {
        exerciseId: exercise.id,
        name: exercise.name,
        sets: stage >= 1 && stage <= STALL_STEPS ? Math.max(work.sets, Math.min(work.sets + 1, STALL_MAX_SETS)) : work.sets,
        reps: work.reps,
        isTimed: exercise.work.isTimed,
        suggestedWeightKg: work.weightKg,
        restSeconds: restFor(exercise, workGoal),
        unilateral: exercise.unilateral,
        tempo: stallTempo ?? exercise.work.tempo ?? (exercise.work.isTimed ? null : slow ? SLOW_TEMPO : GOAL_PARAMS[workGoal].tempo),
        imageUrl: exercise.imageUrl,
      }
    }
    let exercises = main.map(plan)
    let worked: readonly Exercise[] = main

    // Lo que falta esta semana, en dos series y a cambio de una del último que tenga tres:
    // no se pierde ningún ejercicio y la sesión dura casi lo mismo (D-142).
    const basic = basicsOptions && availableMinutes >= MIN_MINUTES_FOR_BASIC ? missingBasicFor(prioritized, basicsOptions) : null
    if (basic) {
      const planned = plan(basic)
      const added = { ...planned, sets: Math.min(planned.sets, BASIC_SETS) }
      const spare = (exercise: PlannedExercise) => exercise.exerciseId !== jump?.id && !priorityExerciseIds.includes(exercise.exerciseId)
      const donor = exercises.map((exercise) => exercise.sets >= 3 && spare(exercise)).lastIndexOf(true)
      // En un día ligero nadie tiene tres: ocupa el sitio del segundo accesorio, si hay dos.
      const accessories = main.flatMap((exercise, index) => (isIsolation(exercise) && spare(exercises[index]) ? [index] : []))
      const swapped = donor < 0 && accessories.length >= 2 && !withAccessories && focusGroups.length === 0 ? accessories[accessories.length - 1] : -1
      if (donor >= 0) {
        exercises = [...exercises.map((exercise, index) => (index === donor ? { ...exercise, sets: exercise.sets - 1 } : exercise)), added]
        worked = [...main, basic]
      } else if (swapped >= 0) {
        exercises = [...exercises.filter((_, index) => index !== swapped), added]
        worked = [...main.filter((_, index) => index !== swapped), basic]
      }
    }

    // Empuje con tirón y bíceps con tríceps, en superseries (D-116).
    const paired = SUPERSET_FOCUSES.includes(focus) ? withSupersets(exercises, phaseCatalog) : exercises
    const all = [
      ...activation,
      ...mobility,
      ...(warmsUp ? approachesBeforePairs(withApproachSets(paired, phaseCatalog, equipment, approachLimit, careZones, gear)) : paired),
    ]
    return {
      focus,
      title: titleFor(focus, intensity, goal),
      intensity,
      // Lo que de verdad dura: series, repeticiones o segundos, descansos y cambios (D-050).
      estimatedMinutes: estimateMinutes(all),
      muscleGroups: dedupeGroups(worked, focus),
      exercises: all,
      ...(deload ? { deload: true } : {}),
      goal,
    }
  }

  /*
   * Cuántos ejercicios caben (D-050): se parte de la estimación por minutos y se
   * ajusta hasta que la duración real cabe en el tiempo disponible, entre el
   * mínimo y el máximo. Una sesión de fuerza con descansos largos lleva menos
   * ejercicios que una de hipertrofia en el mismo tiempo.
   */
  const extra = jump ? 1 : 0
  const minCount = Math.max(1, MIN_EXERCISES - extra)
  const maxCount = (conditioning ? MAX_CONDITIONING_EXERCISES : MAX_EXERCISES) - extra
  let count = Math.min(maxCount, Math.max(minCount, exerciseCountFor(availableMinutes - phaseMinutes, focus) - extra))
  let session = assemble(count)
  while (session.estimatedMinutes > availableMinutes && count > minCount) {
    count -= 1
    session = assemble(count)
  }
  while (count < maxCount) {
    const bigger = assemble(count + 1)
    if (bigger.estimatedMinutes > availableMinutes) break
    count += 1
    session = bigger
  }

  // Los brazos y hombros pedidos (D-092): si no han cabido, se les hace sitio con
  // una serie menos en los compuestos, empezando por el último y sin bajar de 3.
  if (withAccessories && !hasAccessory(session) && count < maxCount) {
    const roomier = makeRoom(assemble(count + 1), phaseCatalog, availableMinutes)
    if (roomier && hasAccessory(roomier)) return roomier
  }

  // Con muy poco tiempo, antes que pasarse: menos series (hasta dos) en vez de quitar un patrón
  // (D-073) y, si aún no cabe, dos ejercicios con dos series (D-050).
  if (session.estimatedMinutes > availableMinutes) {
    const compacted = compact(session, availableMinutes)
    if (compacted.estimatedMinutes <= availableMinutes) return compacted
  }
  const floor = Math.max(1, MIN_EXERCISES_WHEN_SHORT - extra)
  while (session.estimatedMinutes > availableMinutes && count > floor) {
    count -= 1
    session = assemble(count)
  }
  return session.estimatedMinutes > availableMinutes ? compact(session, availableMinutes) : session
}

// ---------------------------------------------------------------------------
// Cardio suave (D-120)
// ---------------------------------------------------------------------------

/** Lo que se propone sin una modalidad elegida: caminar para quien empieza o en un día suave; si no, trotar. */
const CARDIO_DEFAULT_EASY = 'caminar-rapido'
const CARDIO_DEFAULT = 'trote-suave'

/**
 * Las formas de cardio suave que se pueden hacer hoy: con el material del día
 * (comba, bici) y sin cargar una zona a cuidar. Caminar siempre está.
 */
export function cardioOptions(
  catalog: readonly Exercise[],
  gear: UserEquipment,
  careZones: readonly CareZone[],
): Exercise[] {
  const equipment = availableEquipment(gear)
  return exercisesForFocus('cardio_suave', catalog).filter(
    (exercise) => isAvailable(exercise, equipment) && !loadsCareZone(exercise.id, careZones),
  )
}

/**
 * La forma de cardio de hoy: la que eligió el usuario (D-065, por familia) si se
 * puede; si no, caminar para quien empieza o en un día ligero, y trotar para el
 * resto. Lo que no gusta (D-037) se aparta mientras quede otra.
 */
function cardioModality(options: SessionBuildOptions, doable: readonly Exercise[]): Exercise | null {
  if (doable.length === 0) return null
  const catalog = options.catalog ?? EXERCISE_CATALOG
  const equipment = availableEquipment(options.gear ?? LEGACY_EQUIPMENT)
  const chosen = chosenLevel(doable[0], options.exerciseLevels, { catalog, equipment, careZones: options.careZones ?? [] })
  if (chosen) return chosen
  const disliked = options.dislikedExerciseIds ?? []
  const liked = doable.filter((exercise) => !disliked.includes(exercise.id))
  const pool = liked.length > 0 ? liked : doable
  const easy = options.intensity === 'ligera' || options.experience === 'principiante'
  const preferred = easy ? [CARDIO_DEFAULT_EASY, CARDIO_DEFAULT] : [CARDIO_DEFAULT, CARDIO_DEFAULT_EASY]
  return preferred.map((id) => pool.find((exercise) => exercise.id === id)).find((exercise) => exercise !== undefined) ?? pool[0]
}

/**
 * La sesión de cardio suave (D-120): un bloque continuo, sin calentamiento propio
 * (los primeros 5 minutos, más suaves, lo son) y nunca un día fuerte. No suma
 * grupos musculares: caminar no cansa las piernas para la fuerza del día siguiente.
 */
function buildCardioSession(options: SessionBuildOptions): PlannedSession {
  const catalog = options.catalog ?? EXERCISE_CATALOG
  const doable = cardioOptions(catalog, options.gear ?? LEGACY_EQUIPMENT, options.careZones ?? [])
  const exercise = cardioModality(options, doable) ?? findCardioFallback(catalog)
  const intensity: SessionIntensity = options.intensity === 'alta' ? 'moderada' : options.intensity
  const deload = options.deload ?? false
  const minutes = cardioMinutesFor({
    history: options.history ?? [],
    experience: options.experience,
    intensity,
    deload,
    availableMinutes: options.availableMinutes,
  })
  const exercises: PlannedExercise[] = [
    {
      exerciseId: exercise.id,
      name: exercise.name,
      sets: 1,
      reps: minutes * 60,
      isTimed: true,
      suggestedWeightKg: null,
      restSeconds: exercise.work.restSeconds,
      unilateral: false,
      tempo: null,
      imageUrl: exercise.imageUrl,
    },
  ]
  return {
    focus: 'cardio_suave',
    title: titleFor('cardio_suave', intensity),
    intensity,
    estimatedMinutes: estimateMinutes(exercises),
    muscleGroups: [],
    exercises,
    ...(deload ? { deload: true } : {}),
    goal: 'resistencia',
  }
}

/** Caminar: sin material ni articulaciones que cuidar, siempre se puede (un test lo vigila). */
function findCardioFallback(catalog: readonly Exercise[]): Exercise {
  const walk = catalog.find((exercise) => exercise.id === CARDIO_DEFAULT_EASY) ?? EXERCISE_CATALOG.find((exercise) => exercise.id === CARDIO_DEFAULT_EASY)
  if (!walk) throw new Error('El catálogo no tiene «Caminar rápido» (D-120).')
  return walk
}

/** Series de un compuesto por debajo de las que no se baja para hacer sitio a los accesorios (D-092). */
const MIN_COMPOUND_SETS_FOR_ACCESSORIES = 3

/** `true` si el entrenamiento lleva algún ejercicio de brazos u hombro (D-092). */
function hasAccessory(session: PlannedSession): boolean {
  return session.exercises.some((item) => {
    if (!isMainExercise(item)) return false
    const pattern = patternOf({ id: item.exerciseId })
    return pattern === 'biceps' || pattern === 'triceps' || pattern === 'hombro'
  })
}

/**
 * La sesión con una serie menos en los compuestos, del último al primero y sin
 * bajar de 3, hasta que cabe en el tiempo (D-092). `null` si ni así cabe.
 */
function makeRoom(session: PlannedSession, catalog: readonly Exercise[], availableMinutes: number): PlannedSession | null {
  let exercises = [...session.exercises]
  for (let index = exercises.length - 1; index >= 0; index--) {
    if (estimateMinutes(exercises) <= availableMinutes) break
    const item = exercises[index]
    const exercise = catalog.find((candidate) => candidate.id === item.exerciseId)
    if (!isMainExercise(item) || !exercise || isIsolation(exercise) || item.sets <= MIN_COMPOUND_SETS_FOR_ACCESSORIES) continue
    exercises = exercises.map((other, at) => (at === index ? { ...other, sets: other.sets - 1 } : other))
  }
  const estimatedMinutes = estimateMinutes(exercises)
  return estimatedMinutes <= availableMinutes ? { ...session, exercises, estimatedMinutes } : null
}

/**
 * La sesión con las series justas para caber (D-050, corregido en D-098): se
 * quita una serie cada vez al ejercicio que más tiene (el último, si empatan),
 * sin bajar de dos, hasta que cabe. Antes se bajaba todo a dos de golpe y un
 * día fuerte de 5 series se quedaba en 2 con media sesión libre. Si ni con dos
 * cabe, se queda en dos.
 */
function compact(session: PlannedSession, availableMinutes: number): PlannedSession {
  let exercises = [...session.exercises]
  while (estimateMinutes(exercises) > availableMinutes) {
    let index = -1
    exercises.forEach((item, at) => {
      if (isMainExercise(item) && item.sets > MIN_SETS && (index < 0 || item.sets >= exercises[index].sets)) index = at
    })
    if (index < 0) break
    exercises = exercises.map((item, at) => (at === index ? { ...item, sets: item.sets - 1 } : item))
  }
  return { ...session, exercises, estimatedMinutes: estimateMinutes(exercises) }
}

/** Con muy poco tiempo, una sesión puede quedarse en dos ejercicios (D-050). */
const MIN_EXERCISES_WHEN_SHORT = 2

/** Segundos que se asume que dura una repetición, con su bajada y su subida. */
export const SECONDS_PER_REP = 4
/** Cambio de un ejercicio al siguiente: colocarse, coger la pesa, leer el siguiente. */
export const TRANSITION_SECONDS = 45
/** En el calentamiento no hay casi nada que preparar (D-086). */
export const WARMUP_TRANSITION_SECONDS = 20

/**
 * La duración real de la sesión, en minutos (D-050): por cada ejercicio, el
 * trabajo de cada serie (segundos, o repeticiones × 4 s; el doble si es a un
 * lado y luego al otro), los descansos entre series y el paso al siguiente.
 *
 * Tras la última serie de un ejercicio también salta su descanso (D-086), y el
 * cambio se hace durante ese tiempo. Tras el último de la sesión no hay nada.
 */
export function estimateMinutes(exercises: readonly PlannedExercise[]): number {
  const workOf = (item: PlannedExercise) => (item.isTimed ? item.reps : item.reps * SECONDS_PER_REP) * (item.unilateral ? 2 : 1)
  let seconds = 0
  for (let index = 0; index < exercises.length; index++) {
    const item = exercises[index]
    const partner = exercises[index + 1]
    let last = item
    if (item.superset && !item.phase && partner?.superset === item.superset) {
      // Una superserie (D-116): las dos series seguidas con el cambio entre ellas y el descanso de la vuelta.
      const rounds = Math.max(item.sets, partner.sets)
      seconds +=
        item.sets * workOf(item) +
        partner.sets * workOf(partner) +
        Math.min(item.sets, partner.sets) * SUPERSET_SWITCH_SECONDS +
        Math.max(0, rounds - 1) * partner.restSeconds
      last = partner
      index += 1
    } else {
      seconds += item.sets * workOf(item) + Math.max(0, item.sets - 1) * item.restSeconds
    }
    if (index >= exercises.length - 1) continue
    const transition = last.phase === 'calentamiento' ? WARMUP_TRANSITION_SECONDS : TRANSITION_SECONDS
    seconds += Math.max(last.restSeconds, transition)
  }
  return Math.max(1, Math.round(seconds / 60))
}

/**
 * Los grupos que la sesión carga. La movilidad no cuenta (D-020): un estiramiento
 * de cadera no es haber trabajado piernas, y contarlo haría que AXIS evitara
 * piernas al día siguiente por algo que no las cargó.
 */
function dedupeGroups(exercises: readonly Exercise[], focus: SessionFocus): MuscleGroup[] {
  const groups: MuscleGroup[] = []
  for (const exercise of exercises) {
    if (exercise.category === 'movilidad') continue
    for (const group of [...exercise.primaryMuscles, ...exercise.secondaryMuscles]) {
      if (!groups.includes(group)) groups.push(group)
    }
  }
  return groups.length > 0 ? groups : [...FOCUS_MUSCLE_GROUPS[focus]]
}

/** Cómo empieza el título de una sesión de fuerza según su objetivo (D-047). */
const GOAL_TITLE_PREFIX: Partial<Record<TrainingGoal, string>> = {
  hipertrofia: 'Hipertrofia',
  rendimiento_deportivo: 'Potencia',
  tecnica: 'Técnica',
}

/** `Fuerza · Tren superior` — el formato que ya usa la interfaz aprobada. */
export function titleFor(focus: SessionFocus, intensity: SessionIntensity, goal: TrainingGoal = DEFAULT_GOAL): string {
  if (focus === 'core_movilidad') return `Movilidad · ${SESSION_FOCUS_LABELS[focus]}`
  if (focus === 'cardio_suave') return `${intensity === 'ligera' ? 'Sesión ligera' : 'Resistencia'} · ${SESSION_FOCUS_LABELS[focus]}`
  if (focus === 'acondicionamiento') {
    return `${intensity === 'ligera' ? 'Intervalos suaves' : 'Intervalos'} · ${SESSION_FOCUS_LABELS[focus]}`
  }
  const prefix = intensity === 'ligera' ? 'Sesión ligera' : (GOAL_TITLE_PREFIX[goal] ?? 'Fuerza')
  return `${prefix} · ${SESSION_FOCUS_LABELS[focus]}`
}
