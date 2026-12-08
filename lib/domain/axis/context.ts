/**
 * Construcción del contexto de AXIS.
 *
 * Reúne en una sola estructura todo lo que el motor puede mirar. Vive en el dominio
 * para que los tests puedan fabricar un contexto sin pasar por la persistencia.
 */

import type { Assessment } from '../assessment/types'
import type { ScanRecord } from '../scanner/types'
import type { ScheduledActivity, UserProfile } from '../profile/types'
import { computeRecoveryScore } from '../recovery/score'
import type { RecoveryInputs, RecoveryScore } from '../recovery/types'
import { todayKey, type DayKey } from '../shared/dates'
import { EXERCISE_CATALOG } from '../workouts/catalog'
import { equipmentOf, NO_EQUIPMENT, type UserEquipment } from '../workouts/equipment'
import { plausibleSessions } from '../workouts/plausibility'
import type { Exercise, WorkoutSession } from '../workouts/types'
import type { AxisContext } from './types'

export type AxisContextInput = {
  profile: UserProfile | null
  recoveryInputs: RecoveryInputs | null
  /** Sesiones recientes, de la más nueva a la más antigua. */
  recentSessions: readonly WorkoutSession[]
  activities: readonly ScheduledActivity[]
  /** Actividades que hoy no ocurren. Por defecto, ninguna. */
  cancelledToday?: readonly string[]
  /** Actividades que ayer no ocurrieron (D-089). Por defecto, ninguna. */
  cancelledYesterday?: readonly string[]
  /** Minutos que el usuario ha dicho tener hoy (D-022). Por defecto, ninguno. */
  availableMinutesToday?: number | null
  /** El entrenamiento de ayer se movió a hoy (D-022). */
  movedFromYesterday?: boolean
  /** Hoy se entrena sin material (D-046). */
  withoutEquipmentToday?: boolean
  /** La recuperación registrada de días anteriores (D-049). Por defecto, ninguna. */
  recentRecovery?: readonly RecoveryInputs[]
  /** Lo que se comió ayer si fue muy poco (D-066). Por defecto, nada. */
  lowIntakeYesterday?: { kcal: number; targetKcal: number } | null
  /** Tests de evolución guardados (D-021). Por defecto, ninguno. */
  assessments?: readonly Assessment[]
  /** Escaneos corporales guardados (D-023). Por defecto, ninguno. */
  scans?: readonly ScanRecord[]
  /** El peso de hoy (D-096): el último apuntado. Por defecto, el del perfil. */
  weightKg?: number | null
  catalog?: readonly Exercise[]
  /** Momento de la decisión. Inyectable para que los tests sean deterministas. */
  now?: Date
  /** Score ya calculado. Si no se pasa, se calcula a partir de `recoveryInputs`. */
  recoveryScore?: RecoveryScore | null
}

export function buildAxisContext(input: AxisContextInput): AxisContext {
  const now = input.now ?? new Date()
  const dayKey: DayKey = todayKey(now)

  const recoveryScore =
    input.recoveryScore !== undefined
      ? input.recoveryScore
      : input.recoveryInputs
        ? computeRecoveryScore(input.recoveryInputs, { age: input.profile?.age })
        : null
  const catalog = input.catalog ?? EXERCISE_CATALOG

  return {
    dayKey,
    minuteOfDay: now.getHours() * 60 + now.getMinutes(),
    profile: input.profile,
    recoveryInputs: input.recoveryInputs,
    recoveryScore,
    // Las series imposibles no cuentan para decidir (D-106); lo guardado no cambia.
    recentSessions: plausibleSessions(input.recentSessions, catalog),
    activities: input.activities,
    cancelledToday: input.cancelledToday ?? [],
    cancelledYesterday: input.cancelledYesterday ?? [],
    availableMinutesToday: input.availableMinutesToday ?? null,
    movedFromYesterday: input.movedFromYesterday ?? false,
    withoutEquipmentToday: input.withoutEquipmentToday ?? false,
    recentRecovery: (input.recentRecovery ?? []).filter((inputs) => inputs.dayKey < dayKey),
    lowIntakeYesterday: input.lowIntakeYesterday ?? null,
    assessments: input.assessments ?? [],
    scans: input.scans ?? [],
    weightKg: input.weightKg ?? input.profile?.weightKg ?? null,
    catalog,
  }
}

/**
 * El material con el que se entrena hoy (D-046): el del perfil, o solo el
 * cuerpo si hoy el usuario ha dicho que está sin material.
 */
export function gearToday(context: Pick<AxisContext, 'profile' | 'withoutEquipmentToday'>): UserEquipment {
  return context.withoutEquipmentToday ? NO_EQUIPMENT : equipmentOf(context.profile)
}
