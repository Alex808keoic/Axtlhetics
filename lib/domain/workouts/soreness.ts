/**
 * Agujetas por músculo (D-117).
 *
 * El usuario marca en Recuperación dónde tiene agujetas hoy; aquí se dice qué
 * músculos trabaja **de verdad** cada ejercicio, para dejarlos descansar. Solo
 * cuenta lo principal: con agujetas en el tríceps no hay extensiones ni fondos,
 * pero sí flexiones, donde solo ayuda.
 *
 * Casi todo sale de lo que ya dice el catálogo (`primaryMuscles`) y de los
 * subgrupos (D-053). Lo que esas tablas no distinguen —trapecio, lumbares,
 * antebrazos, aductores, y los gemelos al saltar— está en `EXTRA_MUSCLES`.
 */

import { listNames } from '../shared/text'
import { EXERCISE_CATALOG, exercisesForFocus, findExercise } from './catalog'
import { subgroupsOf, type Subgroup } from './subgroups'
import type { Exercise, ExerciseCategory, MuscleGroup, PlannedSession, SessionFocus } from './types'
import { isMainExercise } from './types'

/** De arriba abajo: es el orden en que se nombran. */
export const SORE_MUSCLES = [
  'trapecio',
  'hombros',
  'pecho',
  'espalda',
  'biceps',
  'triceps',
  'antebrazos',
  'abdomen',
  'lumbares',
  'gluteos',
  'aductores',
  'cuadriceps',
  'isquios',
  'gemelos',
] as const

export type SoreMuscle = (typeof SORE_MUSCLES)[number]

export const SORE_MUSCLE_LABELS: Record<SoreMuscle, string> = {
  trapecio: 'Trapecio',
  hombros: 'Hombros',
  pecho: 'Pecho',
  espalda: 'Espalda',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  antebrazos: 'Antebrazos',
  abdomen: 'Abdomen',
  lumbares: 'Lumbares',
  gluteos: 'Glúteos',
  aductores: 'Aductores',
  cuadriceps: 'Cuádriceps',
  isquios: 'Isquiotibiales',
  gemelos: 'Gemelos',
}

export function isSoreMuscle(value: unknown): value is SoreMuscle {
  return typeof value === 'string' && (SORE_MUSCLES as readonly string[]).includes(value)
}

/** Sin repetidos y siempre en el mismo orden, se marquen como se marquen. */
export function sortSoreMuscles(muscles: readonly SoreMuscle[]): SoreMuscle[] {
  return SORE_MUSCLES.filter((muscle) => muscles.includes(muscle))
}

/** Marca el músculo, o lo quita si ya estaba. */
export function toggleSoreMuscle(muscles: readonly SoreMuscle[], muscle: SoreMuscle): SoreMuscle[] {
  return muscles.includes(muscle)
    ? muscles.filter((item) => item !== muscle)
    : sortSoreMuscles([...muscles, muscle])
}

/** «pecho, tríceps y gemelos». */
export function soreMuscleNames(muscles: readonly SoreMuscle[]): string {
  return listNames(sortSoreMuscles(muscles).map((muscle) => SORE_MUSCLE_LABELS[muscle].toLowerCase()))
}

/** Los grupos del catálogo que son un músculo del mapa. Piernas y brazos van por subgrupo. */
const MUSCLE_OF_GROUP: Partial<Record<MuscleGroup, SoreMuscle>> = {
  pecho: 'pecho',
  espalda: 'espalda',
  hombros: 'hombros',
  core: 'abdomen',
  gluteos: 'gluteos',
}

const LIMB_OF_SUBGROUP: Record<Subgroup, MuscleGroup> = {
  cuadriceps: 'piernas',
  isquios: 'piernas',
  gemelos: 'piernas',
  biceps: 'brazos',
  triceps: 'brazos',
}

/** Lo que el catálogo no distingue. Un test exige que todos los ids existan. */
export const EXTRA_MUSCLES: Readonly<Record<string, readonly SoreMuscle[]>> = {
  // --- Trapecio: remos y trabajo de escápula ---------------------------------
  'remo-unilateral': ['trapecio'],
  'remo-goma': ['trapecio'],
  'remo-invertido': ['trapecio', 'antebrazos'],
  'remo-invertido-pies-elevados': ['trapecio', 'antebrazos'],
  'remo-renegado': ['trapecio', 'antebrazos'],
  'remo-inclinado-mancuernas': ['trapecio', 'lumbares', 'antebrazos'],
  'ytw-boca-abajo': ['trapecio'],
  'face-pull-goma': ['trapecio'],
  'separacion-goma': ['trapecio'],
  'pajaros-mancuernas': ['trapecio'],
  'flexion-pino-pared': ['trapecio'],

  // --- Antebrazos: lo que depende del agarre ---------------------------------
  'colgarse-barra': ['antebrazos'],
  'dominadas-negativas': ['antebrazos'],
  'dominadas-asistidas-goma': ['antebrazos'],
  'dominadas-supinas': ['antebrazos'],
  dominadas: ['antebrazos'],
  'dominadas-lastre': ['antebrazos'],
  'elevaciones-rodillas-colgado': ['antebrazos'],
  'curl-martillo-unilateral': ['antebrazos'],

  // --- Lumbares: la espalda baja sostiene o levanta el peso ------------------
  superman: ['lumbares'],
  'peso-muerto-unilateral': ['lumbares'],
  'peso-muerto-rumano-mancuernas': ['lumbares', 'antebrazos'],
  'peso-muerto-kettlebell': ['lumbares', 'antebrazos'],
  'swing-kettlebell': ['lumbares', 'isquios', 'antebrazos'],

  // --- Aductores: abrir, cerrar y frenar de lado -----------------------------
  'zancada-lateral': ['aductores'],
  'saltos-patinador': ['aductores', 'gemelos'],
  'saltos-estrella': ['aductores'],
  'plancha-jacks': ['aductores'],

  // --- Gemelos: todo lo que salta o rebota -----------------------------------
  'aterrizaje-controlado': ['gemelos'],
  'sentadilla-salto': ['gemelos'],
  'rodillas-altas': ['gemelos'],
  'subidas-escalon-rapidas': ['gemelos'],
  burpees: ['gemelos'],
  'zancadas-salto': ['gemelos'],

  // --- Cardio suave (D-120): aquí y no en los subgrupos, que cuentan series --
  'caminar-rapido': ['cuadriceps', 'gemelos'],
  'bici-suave': ['cuadriceps'],
  'trote-suave': ['cuadriceps', 'gemelos'],
  'comba-suave': ['gemelos'],
}

type Worked = Pick<Exercise, 'id' | 'category' | 'primaryMuscles'>

/**
 * Los músculos que el ejercicio trabaja como principales. La movilidad, ninguno:
 * moverse suave con agujetas sienta bien.
 */
export function musclesWorkedBy(exercise: Worked): SoreMuscle[] {
  if (exercise.category === 'movilidad') return []
  const direct = exercise.primaryMuscles.map((group) => MUSCLE_OF_GROUP[group])
  const limbs = subgroupsOf(exercise.id).filter((subgroup) => exercise.primaryMuscles.includes(LIMB_OF_SUBGROUP[subgroup]))
  return sortSoreMuscles([...direct, ...limbs, ...(EXTRA_MUSCLES[exercise.id] ?? [])].filter(isSoreMuscle))
}

/** `true` si el ejercicio trabaja de verdad alguno de los músculos con agujetas. */
export function worksSoreMuscle(exercise: Worked, sore: readonly SoreMuscle[]): boolean {
  return sore.length > 0 && musclesWorkedBy(exercise).some((muscle) => sore.includes(muscle))
}

/** Los músculos con agujetas que una sesión trabaja pese a todo. El calentamiento no cuenta. */
export function soreMusclesIn(
  session: Pick<PlannedSession, 'exercises'>,
  sore: readonly SoreMuscle[],
  catalog: readonly Exercise[] = EXERCISE_CATALOG,
): SoreMuscle[] {
  const worked = session.exercises.filter(isMainExercise).flatMap((item) => {
    const exercise = findExercise(item.exerciseId, catalog)
    return exercise ? musclesWorkedBy(exercise) : []
  })
  return sortSoreMuscles(sore.filter((muscle) => worked.includes(muscle)))
}

/** Lo que da nombre a cada foco: una sesión de piernas hecha solo de core no es de piernas. */
const OWN_CATEGORIES: Record<SessionFocus, readonly ExerciseCategory[]> = {
  tren_superior: ['empuje', 'tiron'],
  tren_inferior: ['piernas'],
  cuerpo_completo: ['empuje', 'tiron', 'piernas', 'core'],
  core_movilidad: ['core', 'movilidad'],
  acondicionamiento: ['acondicionamiento'],
  cardio_suave: ['cardio'],
}

/** Ejercicios descansados que hacen falta para que un foco tenga sesión. */
const MIN_FRESH_EXERCISES = 3

/** Cómo dejan las agujetas un foco: qué parte de sus ejercicios toca y si aún da para una sesión. */
export type SoreFocus = { share: number; blocked: boolean }

export function sorenessOfFocus(
  focus: SessionFocus,
  sore: readonly SoreMuscle[],
  /** Lo que se puede hacer hoy: con su material y sin cargar una zona a cuidar. */
  doable: readonly Exercise[],
): SoreFocus {
  if (sore.length === 0) return { share: 0, blocked: false }
  const own = exercisesForFocus(focus, doable).filter((exercise) => OWN_CATEGORIES[focus].includes(exercise.category))
  const fresh = own.filter((exercise) => !worksSoreMuscle(exercise, sore)).length
  return { share: own.length === 0 ? 0 : 1 - fresh / own.length, blocked: fresh < MIN_FRESH_EXERCISES }
}
