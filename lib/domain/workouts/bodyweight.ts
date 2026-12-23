/**
 * Cuánto peso corporal mueve cada ejercicio (D-119, revisada).
 *
 * Sirve para estimar la fuerza de un ejercicio sin pesas como uno con pesas:
 * unas flexiones con 40 kg de cuerpo son como empujar 0,64 × 40 kg. Lo usa la
 * marca de fuerza del Historial (`history/strength-marks.ts`).
 *
 * Las partes son estimaciones de la literatura (flexiones ≈ 64 % del peso, con
 * rodillas ≈ 49 %, inclinadas ≈ 41 %; dominadas ≈ 100 %), redondeadas. Como el
 * rendimiento compara cada ejercicio consigo mismo, un error aquí no favorece a
 * unos ejercicios sobre otros.
 */

import { sortMeasurements, type BodyMeasurement } from '../body/measurements'
import type { DayKey } from '../shared/dates'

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
  'puente-una-pierna': 0.5,
  'puente-talones-silla': 0.5,
  'hip-thrust-con-pesa': 0.5,
  'elevacion-gemelos': 1,
  'elevacion-gemelos-una-pierna': 1,
  'elevacion-gemelos-pesa': 1,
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
