/**
 * Objetivos que AXIS propone tras el primer test de evolución (D-040).
 *
 * El primer test da la línea base. Con ella AXIS propone un objetivo medible
 * (D-035) por prueba: la marca del test más un 25 %, con un mínimo para que
 * se note (2 repeticiones o 10 segundos), en 8 semanas. Así el usuario llega a
 * los dos tests siguientes (cada 28 días, D-021) con algo concreto que mirar.
 *
 * Solo propone: los objetivos se añaden cuando el usuario lo confirma. Si ya
 * hay un objetivo para ese ejercicio, no se propone otro.
 *
 * Objetivos que sirven (D-116): aguantar más de un minuto de plancha o más de
 * 90 s en la pared ya no hace a nadie más fuerte. Con la pared dominada, el
 * objetivo pasa a la sentadilla a una pierna; con la plancha dominada, al hollow
 * hold, más exigente (cada uno sustituye al de antes, si lo había). Con barra
 * de dominadas, el objetivo de tirón son las dominadas.
 */

import type { GoalTarget } from '../profile/types'
import { addDays, type DayKey } from '../shared/dates'
import type { UserEquipment } from '../workouts/equipment'
import type { AssessmentTestKey } from './protocol'
import type { Assessment } from './types'

/** Lo que se busca mejorar sobre la marca del test. */
export const RECOMMENDED_IMPROVEMENT = 0.25
/** Mínimos para que el objetivo se note: repeticiones y segundos. */
export const MIN_REPS_GAIN = 2
export const MIN_SECONDS_GAIN = 10
/** Plazo: 8 semanas, dos tests más (D-021). */
export const RECOMMENDED_WEEKS = 8

export type TargetDraft = {
  exerciseId: string
  target: number
  deadline: DayKey
  /** La marca del test: el punto de partida de la línea del objetivo. */
  startValue: number
  unit: 'reps' | 's'
  /** El objetivo que este sustituye, si lo hay (D-116): uno de los que ya no sirven. */
  replaces?: string
}

/** Más allá de esto, más tiempo aguantando ya no es más fuerza (D-116). */
export const USEFUL_HOLD_SECONDS: Partial<Record<AssessmentTestKey, number>> = { core: 60, legs: 90 }
/** Con la pared dominada, el objetivo de piernas (D-116). */
export const SINGLE_LEG_SQUAT_ID = 'sentadilla-caja-una-pierna'
/** Repeticiones por pierna de la sentadilla a una pierna si aún no se ha hecho. */
export const SINGLE_LEG_SQUAT_TARGET = 6
/** Con la plancha dominada, el objetivo de core (D-116), en segundos. */
export const HOLLOW_HOLD_ID = 'hollow-hold'
export const HOLLOW_HOLD_TARGET_SECONDS = 30
/** Con barra, el objetivo de tirón (D-116). */
export const PULL_UP_ID = 'dominadas'
/** La primera dominada, si aún no se ha hecho ninguna. */
export const FIRST_PULL_UP_TARGET = 1

export type RecommendOptions = {
  /** El material del usuario: con barra, el objetivo de tirón son las dominadas. */
  gear?: UserEquipment
  /** La mejor serie hecha de un ejercicio (entrenos y tests), para partir de ella. */
  bestOf?: (exerciseId: string) => number
  /** Hoy: si la propuesta llega días después del test, el plazo cuenta desde hoy. */
  today?: DayKey
}

/** `true` si es el primer test completado: el único con el que hay línea base y nada más. */
export function isFirstCompletedTest(assessment: Assessment, history: readonly Assessment[]): boolean {
  if (assessment.status !== 'completed') return false
  return !history.some((other) => other.id !== assessment.id && other.status === 'completed')
}

/** Los objetivos que AXIS propone con los resultados de un test. Uno por prueba, sin repetir ejercicio. */
export function recommendTargets(
  assessment: Assessment,
  existing: readonly GoalTarget[],
  options: RecommendOptions = {},
): TargetDraft[] {
  const taken = new Set(existing.map((target) => target.exerciseId))
  const from = options.today !== undefined && options.today > assessment.dayKey ? options.today : assessment.dayKey
  const deadline = addDays(from, RECOMMENDED_WEEKS * 7)
  const drafts: TargetDraft[] = []
  const best = options.bestOf ?? (() => 0)
  /** Un objetivo nuevo en otro ejercicio, desde su mejor serie: +25 % (mínimo +2) o el de partida. */
  const strengthDraft = (exerciseId: string, firstTarget: number, replaces?: string, unit: 'reps' | 's' = 'reps'): TargetDraft => {
    const start = best(exerciseId)
    const target =
      start <= 0
        ? firstTarget
        : unit === 's'
          ? roundUpTo(Math.max(start + MIN_SECONDS_GAIN, start * (1 + RECOMMENDED_IMPROVEMENT)), 5)
          : Math.ceil(Math.max(start + MIN_REPS_GAIN, start * (1 + RECOMMENDED_IMPROVEMENT)))
    return { exerciseId, target, deadline, startValue: start, unit, ...(replaces ? { replaces } : {}) }
  }

  for (const result of assessment.results) {
    const base = result.values.kind === 'single' ? result.values.value : Math.max(result.values.left, result.values.right)
    const useful = USEFUL_HOLD_SECONDS[result.testKey]
    if (result.measure === 'seconds' && useful !== undefined && base >= useful) {
      // Dominada la pared o la plancha: un objetivo más exigente, en lugar del de antes si lo había (D-116).
      const harder = result.testKey === 'legs' ? SINGLE_LEG_SQUAT_ID : HOLLOW_HOLD_ID
      if (!taken.has(harder)) {
        const old = existing.find((target) => target.exerciseId === result.exerciseId)
        drafts.push(
          result.testKey === 'legs'
            ? strengthDraft(harder, SINGLE_LEG_SQUAT_TARGET, old?.id)
            : strengthDraft(harder, HOLLOW_HOLD_TARGET_SECONDS, old?.id, 's'),
        )
        taken.add(harder)
      }
      continue
    }
    // Con barra, el tirón son las dominadas (D-116).
    if (result.testKey === 'pull' && options.gear?.items.includes('barra_dominadas')) {
      if (!taken.has(PULL_UP_ID)) {
        drafts.push(strengthDraft(PULL_UP_ID, FIRST_PULL_UP_TARGET))
        taken.add(PULL_UP_ID)
      }
      continue
    }
    if (taken.has(result.exerciseId)) continue
    // En el remo cuenta el mejor lado: un objetivo se mide con la mejor serie (D-035).
    const seconds = result.measure === 'seconds'
    const target = seconds
      ? roundUpTo(Math.max(base + MIN_SECONDS_GAIN, base * (1 + RECOMMENDED_IMPROVEMENT)), 5)
      : Math.ceil(Math.max(base + MIN_REPS_GAIN, base * (1 + RECOMMENDED_IMPROVEMENT)))
    drafts.push({ exerciseId: result.exerciseId, target, deadline, startValue: base, unit: seconds ? 's' : 'reps' })
    taken.add(result.exerciseId)
  }
  return drafts
}

function roundUpTo(value: number, step: number): number {
  return Math.ceil(value / step) * step
}
