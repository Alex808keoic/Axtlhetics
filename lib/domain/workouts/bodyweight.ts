/**
 * El peso del propio cuerpo en el volumen (D-119).
 *
 * El volumen era `repeticiones × kg de la pesa`: unas flexiones contaban 0 kg y
 * una sentadilla con 4 kg, 4 kg. Para quien entrena en casa casi todo es peso
 * corporal, y el Historial no veía su trabajo. Aquí cada ejercicio en el que se
 * mueve el cuerpo suma la parte del peso corporal que carga en cada repetición,
 * más la pesa si la lleva.
 *
 * Las partes son estimaciones de la literatura (p. ej. flexiones ≈ 64 % del peso,
 * con rodillas ≈ 49 %, inclinadas ≈ 41 %; dominadas ≈ 100 %), redondeadas: sirven
 * para comparar periodos, no son una medida exacta.
 *
 * Fuera, a propósito: lo que va por tiempo (planchas, isométricos, intervalos),
 * las gomas (no hay kg que contar), la movilidad, los saltos y el core por
 * repeticiones (carga pequeña que solo metería ruido). Tampoco el calentamiento:
 * las series de aproximación no son entrenamiento (D-086).
 */

import { sortMeasurements, type BodyMeasurement } from '../body/measurements'
import type { DayKey } from '../shared/dates'
import { findExercise } from './catalog'
import { isMainExercise, type PerformedExercise } from './types'

/** Parte del peso corporal que mueve una repetición, por ejercicio. */
export const BODYWEIGHT_SHARE: Readonly<Record<string, number>> = {
  // Empuje
  'flexiones-inclinadas': 0.41,
  'flexiones-rodillas': 0.49,
  flexiones: 0.64,
  'flexiones-negativas': 0.64,
  'flexiones-diamante': 0.64,
  'flexiones-arquero': 0.64,
  'flexiones-declinadas': 0.7,
  'flexion-pica': 0.7,
  'flexion-pino-pared': 0.9,
  'fondos-banco': 0.55,
  'fondos-paralelas': 0.9,
  // Tirón
  'remo-invertido': 0.6,
  'remo-invertido-pies-elevados': 0.7,
  'dominadas-asistidas-goma': 0.7,
  'dominadas-negativas': 1,
  'dominadas-supinas': 1,
  dominadas: 1,
  'dominadas-lastre': 1,
  // Piernas
  sentadilla: 0.7,
  'sentadilla-con-pesa': 0.7,
  'sentadilla-caja-una-pierna': 0.8,
  'sentadilla-pistol': 0.85,
  zancadas: 0.7,
  'zancada-atras': 0.7,
  'zancada-lateral': 0.7,
  'zancadas-mancuernas': 0.7,
  'zancada-bulgara': 0.8,
  'zancada-bulgara-mancuernas': 0.8,
  'subida-escalon': 0.85,
  'puente-gluteos': 0.5,
  'puente-talones-silla': 0.5,
  'hip-thrust-con-pesa': 0.5,
  'elevacion-gemelos': 1,
  'elevacion-gemelos-una-pierna': 1,
  'curl-nordico': 0.6,
}

/** El peso corporal de un día: el último pesaje hasta ese día o, si no hay, el del perfil. */
export function bodyWeightOn(
  dayKey: DayKey,
  measurements: readonly BodyMeasurement[],
  profileWeightKg: number | null,
): number | null {
  const weighed = sortMeasurements(measurements.filter((record) => record.dayKey <= dayKey && record.weightKg !== null))
  return weighed[weighed.length - 1]?.weightKg ?? profileWeightKg
}

/** Volumen de un ejercicio hecho: repeticiones × (parte del cuerpo + pesa). */
export function exerciseVolumeKg(exercise: PerformedExercise, bodyWeightKg: number | null): number {
  const share = BODYWEIGHT_SHARE[exercise.exerciseId] ?? 0
  const timed = findExercise(exercise.exerciseId)?.work.isTimed === true
  const body = share > 0 && !timed && isMainExercise(exercise) && bodyWeightKg !== null && bodyWeightKg > 0 ? share * bodyWeightKg : 0
  return exercise.sets.reduce((total, set) => {
    if (!set.completed) return total
    const load = body + (set.weightKg ?? 0)
    return load > 0 ? total + set.reps * load : total
  }, 0)
}

/** Volumen de una sesión, con el peso corporal de ese día. */
export function sessionVolumeKg(exercises: readonly PerformedExercise[], bodyWeightKg: number | null): number {
  return Math.round(exercises.reduce((total, exercise) => total + exerciseVolumeKg(exercise, bodyWeightKg), 0))
}
