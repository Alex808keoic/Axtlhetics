/**
 * El peso de quien quiere ganar músculo (D-116): si baja, AXIS lo dice; si
 * hace días que no se pesa, se lo recuerda.
 *
 * Ganar músculo pide comer más de lo que se gasta. Si el peso baja, el
 * entrenamiento no tiene con qué construir, y un menor que va justo de peso
 * está además creciendo. Nunca propone comer menos ni habla de estética: dice
 * lo que pasa y qué añadir. Determinista, con lo que la app ya sabe.
 */

import { ADULT_AGE, bodyBuild, isLean } from '../body/build'
import type { BodyMeasurement } from '../body/measurements'
import type { UserProfile } from '../profile/types'
import { daysBetween, type DayKey } from '../shared/dates'

/** Lo que tiene que bajar el peso para decirlo: menos es lo que cambia de un día a otro. */
export const WEIGHT_DROP_KG = 0.5
/** Con qué pesos se compara el último: de hace 10 a 42 días (un día suelto no es una tendencia). */
export const WEIGHT_COMPARE_MIN_DAYS = 10
export const WEIGHT_COMPARE_MAX_DAYS = 42
/** Cada cuántos días conviene pesarse cuando se busca ganar músculo. */
export const WEIGH_IN_DAYS = 7

export type WeightNote = { kind: 'weight_dropping' | 'weigh_in'; text: string }

/**
 * `true` si el usuario busca ganar peso: su objetivo de comida es ganar
 * músculo o, siendo menor y yendo justo de peso, no busca perder grasa.
 */
export function wantsToGain(profile: UserProfile | null): boolean {
  if (!profile) return false
  if (profile.nutrition?.goal === 'ganar_musculo') return true
  if (profile.age >= ADULT_AGE || profile.nutrition?.goal === 'perder_grasa') return false
  return isLean(bodyBuild({ age: profile.age, weightKg: profile.weightKg, heightCm: profile.heightCm, sex: profile.sex ?? null }))
}

/** La nota del peso de hoy, o `null` si no hay nada que decir. */
export function weightNote(profile: UserProfile | null, measurements: readonly BodyMeasurement[], dayKey: DayKey): WeightNote | null {
  if (!profile || !wantsToGain(profile)) return null
  const weights = measurements
    .filter((record) => record.weightKg !== null && record.weightKg > 0 && record.dayKey <= dayKey)
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey))
  const latest = weights[weights.length - 1]
  if (!latest) return null

  // El más alto de hace 10 a 42 días: si el de ahora está medio kilo o más por debajo, baja.
  const earlier = weights.filter((record) => {
    const days = daysBetween(record.dayKey, latest.dayKey)
    return days >= WEIGHT_COMPARE_MIN_DAYS && days <= WEIGHT_COMPARE_MAX_DAYS
  })
  const peak = earlier.reduce<BodyMeasurement | null>((top, record) => (top === null || record.weightKg! > top.weightKg! ? record : top), null)
  const drop = peak !== null ? peak.weightKg! - latest.weightKg! : 0
  const dropping = drop >= WEIGHT_DROP_KG
  const sinceWeighed = daysBetween(latest.dayKey, dayKey)
  const minor = profile.age < ADULT_AGE

  if (sinceWeighed > WEIGH_IN_DAYS) {
    return {
      kind: 'weigh_in',
      text: dropping
        ? `Hace ${sinceWeighed} días que no te pesas, y la última vez ibas ${kg(drop)} por debajo. Pésate esta semana, en ayunas: si sigue bajando, toca comer más.`
        : `Hace ${sinceWeighed} días que no te pesas. Para ganar músculo, pésate una vez a la semana, en ayunas: así sé si comes lo que necesitas.`,
    }
  }
  if (!dropping) return null
  const days = daysBetween(peak!.dayKey, latest.dayKey)
  return {
    kind: 'weight_dropping',
    text: `Tu peso ha bajado de ${kg(peak!.weightKg!)} a ${kg(latest.weightKg!)} en ${days} días y buscas ganar músculo: así el entreno no tiene con qué construir. Come algo más cada día: una merienda más, algo después de entrenar y más pan, arroz o pasta.${minor ? ' Si sigue bajando, coméntalo en casa o con tu médico.' : ''}`,
  }
}

function kg(value: number): string {
  return `${(Math.round(value * 10) / 10).toLocaleString('es-ES')} kg`
}
