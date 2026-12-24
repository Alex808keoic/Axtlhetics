/**
 * El plan por meses (D-151).
 *
 * Hacer siempre el mismo reparto deja de funcionar. Con dos meses de base, cada
 * bloque (D-057) pone el acento en una cosa: ganar músculo, después fuerza y, si
 * hace deporte o busca rendimiento, salto y potencia; y vuelta a empezar.
 *
 * El acento es **una** sesión a la semana, que se toma del objetivo que más
 * tiene y nunca deja a ninguno sin la suya (D-047). Las reglas de cada persona
 * —edad, zonas a cuidar, tope de sesiones— no cambian.
 *
 * Y si marca un partido como importante, la semana anterior baja las series y
 * mantiene lo demás: llegar fresco sin perder forma.
 */

import { activityOccursOn, isDatedActivity, type ScheduledActivity, type TrainingGoal, type UserProfile } from '../profile/types'
import { addDays, daysBetween, startOfWeek, type DayKey } from '../shared/dates'
import { BLOCK_WEEKS, currentBlock } from './blocks'
import { LOADED_WEEK_MIN_SESSIONS } from './deload'
import { TRAINING_GOAL_ORDER } from '../profile/types'
import { weekIndexOf, weeklyQuota, type GoalQuota } from './weekly-plan'
import type { WorkoutSession } from './types'

export type SeasonPhase = 'musculo' | 'fuerza' | 'potencia'

/** El objetivo al que va la sesión de más de cada fase. */
export const PHASE_GOAL: Record<SeasonPhase, TrainingGoal> = {
  musculo: 'hipertrofia',
  fuerza: 'fuerza',
  potencia: 'rendimiento_deportivo',
}

/** Semanas entrenando con regularidad antes de empezar con fases: primero, la base. */
export const SEASON_BASE_WEEKS = 8

const SEASON_GOALS: readonly TrainingGoal[] = ['hipertrofia', 'fuerza', 'rendimiento_deportivo']
/** Desde esta edad no se propone una fase de saltos. */
const POWER_MAX_AGE = 65

export type SeasonInput = {
  profile: UserProfile | null
  sessions: readonly WorkoutSession[]
  today: DayKey
  /** Hace un deporte de salto o de carrera (D-033). */
  jumpSport: boolean
}

function phasesFor({ profile, jumpSport }: Pick<SeasonInput, 'profile' | 'jumpSport'>): SeasonPhase[] {
  if (!profile || !profile.goals.some((goal) => SEASON_GOALS.includes(goal))) return []
  const legsAtRisk = (profile.careZones ?? []).some((zone) => zone === 'rodilla' || zone === 'tobillo')
  const power = (jumpSport || profile.goals.includes('rendimiento_deportivo')) && profile.age < POWER_MAX_AGE && !legsAtRisk
  return power ? ['musculo', 'fuerza', 'potencia'] : ['musculo', 'fuerza']
}

/** La fase de este bloque y la que viene, o `null` si aún toca hacer base o sus objetivos no van por fases. */
export function seasonPhase(input: SeasonInput): { phase: SeasonPhase; next: SeasonPhase } | null {
  const phases = phasesFor(input)
  if (phases.length === 0) return null
  const { start } = currentBlock(input.sessions, input.today)
  const perWeek = new Map<DayKey, number>()
  for (const session of input.sessions) {
    if (session.status !== 'completed' || session.dayKey >= start) continue
    const monday = startOfWeek(session.dayKey)
    perWeek.set(monday, (perWeek.get(monday) ?? 0) + 1)
  }
  if ([...perWeek.values()].filter((count) => count >= LOADED_WEEK_MIN_SESSIONS).length < SEASON_BASE_WEEKS) return null
  // Por el lunes en que empezó el bloque: no cambia hasta el siguiente.
  const index = Math.floor(weekIndexOf(start) / BLOCK_WEEKS)
  return { phase: phases[index % phases.length], next: phases[(index + 1) % phases.length] }
}

/**
 * El reparto con el acento de la fase: una sesión pasa del objetivo de fuerza
 * que más tiene al de la fase. Si nadie tiene dos, se queda como está.
 */
export function phasedQuota(quota: readonly GoalQuota[], phase: SeasonPhase | null): GoalQuota[] {
  if (!phase) return [...quota]
  const goal = PHASE_GOAL[phase]
  const donor = quota.filter((item) => SEASON_GOALS.includes(item.goal) && item.goal !== goal && item.sessions >= 2).sort((a, b) => b.sessions - a.sessions)[0]
  if (!donor) return [...quota]
  const sessions = new Map(quota.map((item) => [item.goal, item.sessions]))
  sessions.set(donor.goal, donor.sessions - 1)
  sessions.set(goal, (sessions.get(goal) ?? 0) + 1)
  return TRAINING_GOAL_ORDER.flatMap((item) => (sessions.has(item) ? [{ goal: item, sessions: sessions.get(item)! }] : []))
}

/** El reparto de esta semana, con su fase. Es el que usan el motor y la pantalla. */
export function seasonQuota(input: SeasonInput & { goals: readonly TrainingGoal[]; trainingDays: number }): GoalQuota[] {
  const quota = weeklyQuota(input.goals, input.trainingDays, weekIndexOf(input.today))
  return phasedQuota(quota, seasonPhase(input)?.phase ?? null)
}

const PHASE_TEXT: Record<SeasonPhase, string> = {
  musculo: 'Fase de ganar músculo',
  fuerza: 'Fase de fuerza',
  potencia: 'Fase de salto y potencia',
}

const PHASE_NOUN: Record<SeasonPhase, string> = { musculo: 'ganar músculo', fuerza: 'fuerza', potencia: 'salto y potencia' }

/** «Fase de fuerza: es el acento de este bloque. El siguiente, salto y potencia.» */
export function describeSeason(season: { phase: SeasonPhase; next: SeasonPhase } | null): string | null {
  return season && `${PHASE_TEXT[season.phase]}: es el acento de este bloque. El siguiente, ${PHASE_NOUN[season.next]}.`
}

// ---------------------------------------------------------------------------
// Aflojar antes de un partido importante
// ---------------------------------------------------------------------------

/** Días antes en que se empieza a aflojar. */
export const TAPER_DAYS = 6
/** Aflojar cada semana es entrenar menos: entre uno y otro, al menos tres semanas. */
export const TAPER_GAP_DAYS = 21

/** Lo importante que llega en los próximos días, o `null`. */
export function taperFor(activities: readonly ScheduledActivity[], today: DayKey): { name: string; date: DayKey } | null {
  const important = activities
    .filter((activity) => activity.important === true && isDatedActivity(activity) && activityOccursOn(activity, activity.date))
    .map((activity) => ({ name: activity.name, date: activity.date as DayKey }))
    .sort((a, b) => a.date.localeCompare(b.date))
  let last: DayKey | null = null
  for (const event of important) {
    if (last !== null && daysBetween(last, event.date) < TAPER_GAP_DAYS) continue
    last = event.date
    if (today < event.date && today >= addDays(event.date, -TAPER_DAYS)) return event
  }
  return null
}
