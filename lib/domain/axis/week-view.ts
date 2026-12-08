/**
 * La semana a la vista (D-048): lo hecho, lo de hoy y lo previsto, de lunes a
 * domingo.
 *
 * Lo previsto sale del mismo motor que decide cada día: se recorren los días
 * que quedan suponiendo una recuperación normal y que lo anterior se hace como
 * está previsto. No es un compromiso: AXIS vuelve a decidir cada día con los
 * datos de ese día, y por eso no se prevén días fuertes.
 */

import { activityOccursOn, isAvailableOn } from '../profile/types'
import { bandFor } from '../recovery/weights'
import type { RecoveryScore } from '../recovery/types'
import { addDays, startOfWeek, WEEKDAY_LABELS, weekdayOfKey, type DayKey } from '../shared/dates'
import { MUSCLE_GROUP_LABELS, type MuscleGroup, type PlannedSession, type WorkoutSession } from '../workouts/types'
import { fulfilmentOf, laggingGroup, type GroupVolume } from '../workouts/weekly-volume'
import { decide } from './engine'
import type { AxisContext, AxisProposal } from './types'
import { isTrainingRecommendation } from './types'

/** La recuperación que se supone a un día futuro: buena, pero sin llegar a día fuerte. */
export const ASSUMED_RECOVERY = 78

export type WeekDayStatus = 'done' | 'today' | 'planned' | 'rest'

export type WeekDayView = {
  dayKey: DayKey
  status: WeekDayStatus
  isToday: boolean
  /** Lo que se hizo, se hace hoy o se prevé. `null` en un día de descanso. */
  title: string | null
  /** Hoy es día fuerte (D-048). Solo hoy: los demás no se prevén. */
  hard: boolean
  /** Deportes y partidos de ese día. */
  activities: string[]
  /** Los grupos que trabaja lo hecho, lo de hoy o lo previsto (D-106). Vacío en un día de descanso. */
  muscleGroups: MuscleGroup[]
}

function assumedScore(): RecoveryScore {
  return { status: 'ok', value: ASSUMED_RECOVERY, band: bandFor(ASSUMED_RECOVERY), factors: [], strongest: [], weakest: [] }
}

/** Una sesión prevista, como si se hubiera hecho tal cual: para que el día siguiente la tenga en cuenta. */
function asDone(session: PlannedSession, dayKey: DayKey): WorkoutSession {
  const exercises = session.exercises.map((planned) => ({
    exerciseId: planned.exerciseId,
    name: planned.name,
    sets: Array.from({ length: planned.sets }, () => ({ reps: planned.reps, weightKg: planned.suggestedWeightKg, completed: true })),
    targetSets: planned.sets,
    targetReps: planned.reps,
    ...(planned.phase ? { phase: planned.phase } : {}),
    ...(planned.warmupPart ? { warmupPart: planned.warmupPart } : {}),
  }))
  return {
    id: `prevista-${dayKey}`,
    dayKey,
    startedAt: `${dayKey}T18:00:00.000Z`,
    completedAt: `${dayKey}T19:00:00.000Z`,
    durationSeconds: session.estimatedMinutes * 60,
    focus: session.focus,
    title: session.title,
    intensity: session.intensity,
    muscleGroups: session.muscleGroups,
    exercises,
    totalVolumeKg: 0,
    status: 'completed',
    perceivedEffort: null,
    effort: 3,
    proposal: { proposalId: 'prevista', type: 'TRAINING', headline: '', reason: '', focus: session.focus, intensity: session.intensity, ...(session.deload ? { deload: true } : {}) },
    modifications: [],
    notes: null,
    ...(session.goal ? { goal: session.goal } : {}),
  }
}

type ProjectOptions = {
  /** Si el entrenamiento de hoy se movió a mañana (D-022), mañana es día disponible. */
  movedTo?: DayKey | null
}

/** De lunes a domingo de esta semana: lo hecho, lo de hoy y lo previsto. */
export function projectWeek(
  context: AxisContext,
  /** La propuesta que el usuario tiene seleccionada hoy. */
  selected: AxisProposal | null,
  options: ProjectOptions = {},
): WeekDayView[] {
  return projectDays(context, selected, 7, options)
}

/**
 * La semana que viene, de lunes a domingo (D-099): se prevé lo que queda de esta
 * y se sigue, con la misma recuperación supuesta. Es una previsión: cada día se
 * vuelve a decidir con cómo llega.
 */
export function projectNextWeek(context: AxisContext, selected: AxisProposal | null, options: ProjectOptions = {}): WeekDayView[] {
  return projectDays(context, selected, 14, options).slice(7)
}

function projectDays(context: AxisContext, selected: AxisProposal | null, count: number, options: ProjectOptions): WeekDayView[] {
  const today = context.dayKey
  const monday = startOfWeek(today)
  const completed = context.recentSessions.filter((session) => session.status === 'completed')
  // Lo que se va dando por hecho, de lo más nuevo a lo más antiguo, como el historial.
  let simulated = [...context.recentSessions]

  const activitiesOn = (dayKey: DayKey) =>
    context.activities.filter((activity) => activityOccursOn(activity, dayKey)).map((activity) => activity.name)

  const days: WeekDayView[] = []
  for (let i = 0; i < count; i += 1) {
    const dayKey = addDays(monday, i)
    const isToday = dayKey === today
    const done = completed.filter((session) => session.dayKey === dayKey)
    const base = { dayKey, isToday, activities: activitiesOn(dayKey) }

    if (done.length > 0) {
      const groups = [...new Set(done.flatMap((session) => session.muscleGroups))]
      days.push({ ...base, status: 'done', title: done.map((session) => session.title).join(' + '), hard: false, muscleGroups: groups })
      continue
    }

    if (dayKey < today) {
      days.push({ ...base, status: 'rest', title: null, hard: false, muscleGroups: [] })
      continue
    }

    if (isToday) {
      const session = selected && isTrainingRecommendation(selected.type) ? selected.session : null
      days.push({
        ...base,
        status: session ? 'today' : 'rest',
        title: session?.title ?? null,
        hard: session?.intensity === 'alta',
        muscleGroups: session?.muscleGroups ?? [],
      })
      if (session) simulated = [asDone(session, dayKey), ...simulated]
      continue
    }

    const available =
      (context.profile ? isAvailableOn(context.profile, weekdayOfKey(dayKey)) : true) || options.movedTo === dayKey
    if (!available) {
      days.push({ ...base, status: 'rest', title: null, hard: false, muscleGroups: [] })
      continue
    }

    const decision = decide({
      ...context,
      dayKey,
      minuteOfDay: 10 * 60,
      recoveryInputs: null,
      recoveryScore: assumedScore(),
      recentSessions: simulated,
      cancelledToday: [],
      availableMinutesToday: null,
      movedFromYesterday: options.movedTo === dayKey,
      withoutEquipmentToday: false,
    })
    const session = isTrainingRecommendation(decision.primary.type) ? decision.primary.session : null
    days.push({ ...base, status: session ? 'planned' : 'rest', title: session?.title ?? null, hard: false, muscleGroups: session?.muscleGroups ?? [] })
    if (session) simulated = [asDone(session, dayKey), ...simulated]
  }
  return days
}

/**
 * Los días de la semana (lunes = 0) en que AXIS prevé entreno, según la semana
 * que viene (D-100). Es lo que deben seguir los avisos de entreno: los días
 * disponibles no bastan, porque un día con deporte suele ser de descanso
 * (D-096) y avisar «toca entrenar» ese día contradice a AXIS. Sin ningún
 * entreno previsto, los días disponibles.
 */
export function trainingWeekdays(nextWeek: readonly WeekDayView[], available: readonly number[]): number[] {
  const planned = nextWeek.filter((day) => day.status === 'planned').map((day) => weekdayOfKey(day.dayKey))
  return planned.length > 0 ? [...new Set(planned)].sort((a, b) => a - b) : [...available]
}

/**
 * El primer día de hoy en adelante en que la semana prevista trabaja un grupo
 * (D-106): para decir «piernas, el viernes» junto al volumen de la semana.
 * `null` si esta semana no hay ninguno.
 */
export function nextDayForGroup(days: readonly WeekDayView[], group: MuscleGroup): WeekDayView | null {
  return days.find((day) => (day.status === 'today' || day.status === 'planned') && day.muscleGroups.includes(group)) ?? null
}

/** Por debajo de esta parte del objetivo, el grupo que más falta se nombra (D-106). */
export const LAGGING_LINE_SHARE = 0.5

/**
 * Una línea bajo «Series por músculo» (D-106): el grupo que más falta, si va por
 * debajo de la mitad, y qué día de la semana prevista lo trabaja. Así se
 * entiende que un día sin piernas no es olvido. `null` si nada va tan atrás.
 */
export function laggingGroupLine(volumes: readonly GroupVolume[], days: readonly WeekDayView[]): string | null {
  const lag = laggingGroup(volumes)
  if (!lag || fulfilmentOf(lag) >= LAGGING_LINE_SHARE) return null
  const count = `${lag.sets.toLocaleString('es-ES', { maximumFractionDigits: 1 })} de ${lag.target}`
  const what = `Lo que más falta esta semana: ${MUSCLE_GROUP_LABELS[lag.group].toLowerCase()}, ${count} series.`
  const day = nextDayForGroup(days, lag.group)
  if (!day) return `${what} No queda un día previsto para ello esta semana.`
  if (day.isToday) return `${what} Toca hoy.`
  return `${what} Previsto el ${WEEKDAY_LABELS[weekdayOfKey(day.dayKey)].toLowerCase()}.`
}
