/**
 * Cuánto pedir de un ejercicio a partir de lo que sale en otro parecido (D-137).
 *
 * Quien hace 5 flexiones no hace 8 diamante. Sin historial del ejercicio nuevo,
 * las repeticiones del catálogo no miran eso: aquí se comparan.
 *
 * `EQUAL_EFFORT` dice, dentro de cada grupo, qué repeticiones (por lado) o
 * segundos cuestan parecido: 10 flexiones ≈ 6 diamante ≈ 15 con rodillas. Son
 * estimaciones de entrenador para no pedir disparates el primer día; desde la
 * primera vez manda lo que de verdad sale. Lo que lleva peso no está en la
 * tabla: su referencia es el peso y las repeticiones de partida del catálogo.
 */

import { isMainExercise, usesLoad, type Exercise, type WorkoutSession } from './types'
import { EXERCISE_CATALOG, findExercise } from './catalog'
import { lastPerformanceOf } from './history'
import { patternOf, warmupFamilyOf } from './patterns'

const EQUAL_EFFORT: Record<string, Record<string, number>> = {
  empuje: {
    'flexiones-rodillas': 15, 'flexiones-inclinadas': 14, 'flexiones-negativas': 10, flexiones: 10,
    'flexiones-declinadas': 7, 'flexiones-diamante': 6, 'flexiones-arquero': 3,
    'fondos-paralelas': 6, 'flexion-pica': 6, 'flexion-pino-pared': 2, 'press-pecho-goma': 15, 'press-hombro-goma': 15,
  },
  tiron: {
    superman: 15,
    'jalon-goma': 15, 'remo-goma': 15, 'colgarse-barra': 20, 'remo-invertido': 10, 'remo-invertido-pies-elevados': 7,
    'dominadas-asistidas-goma': 7, 'dominadas-negativas': 5, 'dominadas-supinas': 4, dominadas: 3, 'dominadas-lastre': 2,
  },
  pierna: {
    sentadilla: 15, 'sentadilla-isometrica-pared': 30, 'sentadilla-caja-una-pierna': 5, 'sentadilla-pistol': 2,
    'subida-escalon': 10, zancadas: 10, 'zancada-atras': 10, 'zancada-lateral': 9, 'zancada-bulgara': 7,
  },
  bisagra: { 'puente-gluteos': 15, 'puente-una-pierna': 8, 'puente-talones-silla': 10, 'curl-nordico': 3 },
  gemelos: { 'elevacion-gemelos': 20, 'elevacion-gemelos-una-pierna': 10 },
  core: {
    'dead-bug': 12, 'bird-dog': 12, plancha: 30, 'plancha-lateral': 20, 'hollow-hold': 15,
    'press-pallof-goma': 10, 'plancha-toque-hombro': 10, 'elevaciones-rodillas-colgado': 8, 'crunch-inverso': 10, 'plancha-copenhague': 15,
  },
  salto: { 'saltos-tobillo': 20, 'aterrizaje-controlado': 8, 'saltos-patinador': 8, 'sentadilla-salto': 6 },
  // Los intervalos duran lo mismo en una sesión: solo se evita pedir más segundos de los que salen.
  intervalo: {
    'rodillas-altas': 30, 'boxeo-sombra': 30, 'burpees-sin-salto': 30, burpees: 30, 'plancha-jacks': 30, 'escaladores-cruzados': 30,
    'subidas-escalon-rapidas': 30, 'saltos-estrella': 30, 'zancadas-salto': 30,
  },
  hombro: { 'face-pull-goma': 15, 'separacion-goma': 15, 'ytw-boca-abajo': 8 },
  curl: { 'curl-goma': 15 },
  triceps: { 'extension-triceps-goma': 15, 'fondos-banco': 10 },
}

const BY_ID = new Map(
  Object.entries(EQUAL_EFFORT).flatMap(([group, items]) => Object.entries(items).map(([id, equal]) => [id, { group, equal }] as const)),
)

/** Por debajo de esto, la variante todavía no toca: no se ofrece como «más exigente». */
export const MIN_VIABLE_REPS = 3
export const MIN_VIABLE_SECONDS = 10

/** Con pesas, no menos de esto al pasar de un ejercicio a otro: nadie empieza por series máximas (D-096). */
export const MIN_LOADED_REPS = 6
/** Con pesas se acepta un peso con el que salgan al menos esta parte de las repeticiones de partida. */
const FITTING_SHARE = 0.7
/** Margen al coger más peso del que se levantaba, y cuando lo anterior no consta que saliera (D-138). */
const RAISE_MARGIN = 0.9
const UNPROVEN_MARGIN = 0.75

/** Lo que sale en un ejercicio. `proven`: hecho de verdad, no solo pedido. */
export type Evidence = { exercise: Exercise; reps: number; weightKg: number | null; proven: boolean }

function groupOf(exercise: Exercise): string | null {
  const listed = BY_ID.get(exercise.id)
  if (listed) return listed.group
  if (!usesLoad(exercise) || exercise.startLoadKg === undefined) return null
  // Con peso: el grupo de los que no lo llevan y hacen el mismo papel; si no hay, su familia.
  const role = warmupFamilyOf(exercise)
  if (role !== null) {
    for (const [id, { group }] of BY_ID) {
      const other = findExercise(id)
      if (other && warmupFamilyOf(other) === role) return group
    }
  }
  return exercise.family ?? null
}

/** Peso levantado y repeticiones en un solo número (Epley). */
const strengthOf = (kg: number, reps: number) => kg * (1 + reps / 30)

/** Nivel respecto a la referencia del grupo: 1 es hacer justo lo de la tabla o lo de partida del catálogo. */
function levelOf({ exercise, reps, weightKg }: Evidence): number | null {
  const listed = BY_ID.get(exercise.id)
  if (listed) return reps / listed.equal
  if (weightKg === null || weightKg <= 0 || !exercise.startLoadKg) return null
  return strengthOf(weightKg, reps) / strengthOf(exercise.startLoadKg, exercise.work.reps)
}

/**
 * Cuántas repeticiones (o segundos) saldrían de un ejercicio sin peso, o `null`
 * si no se pueden comparar. Con pesas no se sabe si el peso era poco por falta
 * de fuerza o de material: cuenta como la referencia, no menos.
 */
export function expectedReps(exercise: Exercise, evidence: Evidence): number | null {
  const listed = BY_ID.get(exercise.id)
  if (!listed || groupOf(evidence.exercise) !== listed.group) return null
  const level = levelOf(evidence)
  if (level === null) return null
  const reps = (BY_ID.has(evidence.exercise.id) ? level : Math.max(1, level)) * listed.equal
  return roundedWork(exercise, reps)
}

/** Hacia abajo: los segundos, de 5 en 5. */
export function roundedWork(exercise: Exercise, amount: number): number {
  return exercise.work.isTimed ? Math.max(5, Math.floor(amount / 5 + 1e-9) * 5) : Math.max(1, Math.floor(amount + 1e-9))
}

/** Nivel sin peso desde el que tiene sentido pasar a uno más difícil con peso: 8 zancadas de 10, sí; 5, no. */
const MIN_LEVEL_FOR_LOAD = 0.8

/**
 * `false` si aún no toca: apenas haría una o dos, o sería añadir peso a un
 * movimiento que sin peso todavía cuesta.
 */
export function isViable(exercise: Exercise, evidence: Evidence): boolean {
  if (!BY_ID.has(exercise.id) && usesLoad(exercise) && BY_ID.has(evidence.exercise.id)) {
    const harder = exercise.difficulty > evidence.exercise.difficulty && groupOf(exercise) === groupOf(evidence.exercise)
    return !harder || (levelOf(evidence) ?? 1) >= MIN_LEVEL_FOR_LOAD
  }
  const reps = expectedReps(exercise, evidence)
  return reps === null || reps >= (exercise.work.isTimed ? MIN_VIABLE_SECONDS : MIN_VIABLE_REPS)
}

/**
 * El trabajo de partida, ajustado a lo que sale en el ejercicio parecido.
 *
 * - Sin peso: nunca más de lo que saldría. Solo se sube (hasta el techo) al
 *   pasar a uno más fácil que se mide igual, y si lo anterior salió. A uno más
 *   fácil que se mide distinto (de repeticiones a segundos) apenas se baja: la
 *   comparación es gruesa y quien hace 3 dominadas aguanta colgado más de 5 s.
 * - Con peso: el mayor que tiene el usuario con el que caben casi todas las
 *   repeticiones de partida. Viniendo de otro con peso puede subir, con margen;
 *   viniendo de uno sin peso, solo bajar.
 */
export function adjustToEvidence(
  exercise: Exercise,
  work: { reps: number; weightKg: number | null },
  evidence: Evidence,
  limits: { cap: number; loads: readonly number[] },
): { reps: number; weightKg: number | null } {
  const expected = expectedReps(exercise, evidence)
  if (expected !== null) {
    const easier =
      exercise.difficulty < evidence.exercise.difficulty &&
      exercise.work.isTimed === evidence.exercise.work.isTimed &&
      BY_ID.has(evidence.exercise.id)
    const raised = easier && evidence.proven ? Math.min(expected, limits.cap) : 0
    const otherUnit = exercise.difficulty < evidence.exercise.difficulty && exercise.work.isTimed !== evidence.exercise.work.isTimed
    const least = otherUnit ? roundedWork(exercise, work.reps * FITTING_SHARE) : 0
    return { ...work, reps: Math.max(raised, least, Math.min(work.reps, expected)) }
  }

  const { weightKg } = work
  if (weightKg === null || !exercise.startLoadKg || BY_ID.has(exercise.id)) return work
  const group = groupOf(exercise)
  if (group === null || group !== groupOf(evidence.exercise)) return work
  const level = levelOf(evidence)
  if (level === null) return work
  const strength = level * strengthOf(exercise.startLoadKg, exercise.work.reps)
  const from = BY_ID.has(evidence.exercise.id) ? null : evidence.weightKg
  const harder = exercise.difficulty > evidence.exercise.difficulty
  const margin = (kg: number) => {
    if (!evidence.proven) return kg > weightKg ? UNPROVEN_MARGIN : 1
    return kg > (from ?? weightKg) || (harder && kg > weightKg) ? RAISE_MARGIN : 1
  }
  const repsWith = (kg: number) => Math.floor(30 * ((strength * margin(kg)) / kg - 1) + 1e-9)

  const usable = limits.loads.filter((kg) => kg <= weightKg || from !== null).sort((a, b) => b - a)
  const least = Math.min(work.reps, Math.max(MIN_LOADED_REPS, Math.ceil(work.reps * FITTING_SHARE)))
  // El peso que ya se maneja se mantiene con menos repeticiones antes que bajar a la mitad.
  const enough = (kg: number) => (evidence.proven && !harder && from !== null && kg <= from ? Math.min(least, MIN_LOADED_REPS) : least)
  const chosen = usable.find((kg) => repsWith(kg) >= enough(kg)) ?? usable[usable.length - 1] ?? weightKg
  const reps = Math.max(Math.min(work.reps, MIN_LOADED_REPS), Math.min(work.reps, repsWith(chosen)))
  // Añadir peso al mismo movimiento no puede pedir más repeticiones que sin él.
  const addsLoad = from === null && harder && !evidence.exercise.work.isTimed && patternOf(exercise) === patternOf(evidence.exercise)
  return { reps: addsLoad ? Math.min(reps, evidence.reps) : reps, weightKg: chosen }
}

/**
 * Lo último que se hizo de un ejercicio comparable, para uno que nunca se ha
 * hecho. En la misma sesión, antes el de su familia.
 */
export function relatedEvidence(
  exercise: Exercise,
  history: readonly WorkoutSession[],
  catalog: readonly Exercise[] = EXERCISE_CATALOG,
): Evidence | null {
  const group = groupOf(exercise)
  if (group === null) return null
  for (const session of history) {
    if (session.status !== 'completed') continue
    const related = session.exercises
      .filter((performed) => performed.exerciseId !== exercise.id && performed.sets.length > 0 && isMainExercise(performed))
      .map((performed) => findExercise(performed.exerciseId, catalog))
      .filter((item): item is Exercise => !!item && groupOf(item) === group)
    const closest = related.find((item) => item.family !== undefined && item.family === exercise.family) ?? related[0]
    const last = closest ? lastPerformanceOf(closest.id, [session]) : null
    if (!closest || !last) continue
    // Si dijo que le quedaban, cuenta lo que podía hacer dejando dos.
    const able = last.capacity && !closest.work.isTimed && last.capacity.weightKg === last.weightKg ? last.capacity.repsToFailure - 2 : 0
    return { exercise: closest, reps: Math.max(last.reps, able), weightKg: last.weightKg, proven: true }
  }
  return null
}
