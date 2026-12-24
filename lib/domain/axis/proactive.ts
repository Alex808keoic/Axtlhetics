/**
 * AXIS habla primero (D-038): una nota corta cuando hay algo que decir sin que
 * se lo pregunten.
 *
 * Una sola nota cada vez, la más importante. Determinista y sin red: sale de
 * lo que la app ya sabe. Nunca decide nada ni cambia la sesión; como mucho,
 * invita a hablar.
 *
 * Por orden:
 *
 * 0. Una respuesta de salud con «sí» sin visto bueno del médico (D-058).
 * 1. Una molestia contada ayer: cómo va.
 * 2. El lunes, la semana pasada: el resumen de su revisión (D-059) o, sin
 *    ella, sesiones, series y la zona más atrasada.
 * 3. El primer día de una semana de descarga (D-031): avisarla.
 * 4. Con el objetivo de ganar músculo, el peso que baja (D-116).
 * 5. Un enfoque (D-123) que terminó hace 3 días o menos: ofrecer renovarlo.
 *    Va antes que la revisión del mes (D-067), que puede esperar.
 * 6. La revisión del mes.
 * 7. Un objetivo medible (D-035) que va por detrás.
 * 8. Los martes, si tus pesas más pesadas ya se quedan cortas en varios
 *    ejercicios (D-106): decirlo una vez por semana.
 * 9. Con ese objetivo, más de una semana sin pesarse (D-116).
 * 10. La recuperación de hoy sin registrar.
 */

import { learnedVolume } from '../workouts/learned-volume'
import type { Assessment } from '../assessment/types'
import type { UserProfile } from '../profile/types'
import { needsMedicalClearance } from '../profile/screening'
import { monthlyCheckDue, monthlyCheckText } from '../body/goal-measures'
import type { BodyMeasurement } from '../body/measurements'
import { reviewHeadline, type WeeklyReview } from './weekly-review'
import { addDays, daysBetween, formatDayInSentence, startOfWeek, weekdayOfKey, type DayKey } from '../shared/dates'
import { activeFocusGoals, type FocusGoal } from '../profile/focus-goals'
import { findExercise } from '../workouts/catalog'
import { equipmentOf, loadsFor } from '../workouts/equipment'
import { isDeloadWeek } from '../workouts/deload'
import { targetProgress } from '../workouts/targets'
import { isMainExercise, MUSCLE_GROUP_LABELS, type Exercise, type MuscleGroup, type WorkoutSession } from '../workouts/types'
import { laggingGroup, weeklyVolume } from '../workouts/weekly-volume'
import { weeklySetTotals } from '../workouts/progress'
import { weightNote } from './weight-note'

export type ProactiveKind =
  | 'health_check'
  | 'discomfort'
  | 'weekly_summary'
  | 'deload'
  | 'monthly_check'
  | 'goal_behind'
  | 'focus_ended'
  | 'light_weights'
  | 'weight_dropping'
  | 'weigh_in'
  | 'register_recovery'

export type ProactiveNote = { kind: ProactiveKind; text: string }

export type ProactiveInput = {
  dayKey: DayKey
  profile: UserProfile | null
  sessions: readonly WorkoutSession[]
  catalog: readonly Exercise[]
  /** Zonas de las molestias que el usuario contó ayer (D-037). */
  discomfortsYesterday: readonly string[]
  /** `true` si hoy ya hay recuperación registrada. */
  recoveryRegistered: boolean
  /** Los tests de evolución: sus marcas cuentan para los objetivos (D-040). */
  assessments?: readonly Assessment[]
  /** La revisión de la semana pasada (D-059): el lunes, su resumen es la nota. */
  review?: WeeklyReview | null
  /** Peso y medidas (D-060): con ellos, la revisión del mes (D-067). */
  measurements?: readonly BodyMeasurement[]
}

export function proactiveNote(input: ProactiveInput): ProactiveNote | null {
  const { dayKey, profile, sessions, catalog } = input

  if (needsMedicalClearance(profile)) {
    return {
      kind: 'health_check',
      text: 'Por lo que me contaste de tu salud, antes de apretar que te vea un médico; cuando te dé el visto bueno, márcalo en tu perfil.',
    }
  }

  const zone = input.discomfortsYesterday[0]
  if (zone) {
    return {
      kind: 'discomfort',
      text: `Ayer me contaste una molestia en ${withArticle(zone)}. ¿Cómo va? Si sigue, mejor que lo vea un profesional.`,
    }
  }

  const monday = startOfWeek(dayKey)
  if (dayKey === monday && input.review) {
    return { kind: 'weekly_summary', text: reviewHeadline(input.review) }
  }
  if (dayKey === monday) {
    const lastMonday = addDays(monday, -7)
    const lastWeek = sessions.filter(
      (session) => session.status === 'completed' && session.dayKey >= lastMonday && session.dayKey < monday,
    )
    if (lastWeek.length > 0) {
      // Las mismas series que enseña Progreso (D-036): solo el entrenamiento.
      const sets = weeklySetTotals(sessions, addDays(monday, -1), catalog, 1)[0].sets
      const lagging = laggingGroup(weeklyVolume(sessions, addDays(monday, -1), catalog, profile?.experience ?? 'intermedio', learnedVolume(sessions, addDays(monday, -1), catalog, profile?.experience ?? 'intermedio', profile?.age)))
      return {
        kind: 'weekly_summary',
        text: `La semana pasada: ${lastWeek.length} ${lastWeek.length === 1 ? 'sesión' : 'sesiones'} y ${sets} series.${lagging ? ` Lo que más se quedó atrás: ${MUSCLE_GROUP_LABELS[lagging.group].toLowerCase()}; esta semana lo tengo en cuenta.` : ''}`,
      }
    }
  }

  // El primer día de la semana con sesiones de descarga por delante: el lunes, o el primero que se abre.
  const deloadStartsToday =
    isDeloadWeek(sessions, dayKey) &&
    !sessions.some((session) => session.dayKey >= monday && session.dayKey < dayKey && session.status === 'completed')
  if (deloadStartsToday) {
    // El cierre del bloque (D-062): con la descarga se llega fresco al test.
    const testedThisBlock = (input.assessments ?? []).some(
      (assessment) => assessment.status === 'completed' && assessment.dayKey >= addDays(monday, -28),
    )
    return {
      kind: 'deload',
      text: `Esta semana es de descarga: una serie menos por ejercicio y sin subir. Llevas cuatro semanas seguidas; ahora toca asimilarlas.${testedThisBlock ? '' : ' Es buen momento para repetir el test de evolución y cerrar el bloque.'}`,
    }
  }

  // El peso de quien quiere ganar músculo (D-116): si baja, antes que la revisión del mes y los objetivos.
  const weight = weightNote(profile, input.measurements ?? [], dayKey)
  if (weight?.kind === 'weight_dropping') return weight

  // Un enfoque que acaba de terminar (D-123): solo 3 días, así que antes que la revisión del mes, que espera.
  const ended = endedFocusGoal(profile, dayKey)
  if (ended) return { kind: 'focus_ended', text: focusEndedText(ended) }

  // La revisión del mes (D-067): lo que piden los objetivos, cada 28 días.
  if (profile) {
    const check = monthlyCheckDue({
      goals: profile.goals,
      records: input.measurements ?? [],
      assessments: input.assessments ?? [],
      today: dayKey,
    })
    if (check) {
      const firstTime =
        (input.measurements ?? []).every((record) => Object.keys(record.perimeters).length === 0) &&
        !(input.assessments ?? []).some((assessment) => assessment.status === 'completed')
      return { kind: 'monthly_check', text: monthlyCheckText(check, firstTime) }
    }
  }

  const behind = (profile?.targets ?? [])
    .map((target) => targetProgress(target, sessions, dayKey, input.assessments ?? []))
    .find((progress) => progress.status === 'behind')
  if (behind) {
    const exercise = findExercise(behind.target.exerciseId)
    const unit = exercise?.work.isTimed ? 's' : 'reps'
    return {
      kind: 'goal_behind',
      text: `Tu objetivo de ${exercise?.name.toLowerCase() ?? 'ese ejercicio'} va por detrás: llevas ${behind.current} ${unit} y a estas alturas tocaría ${formatNumber(behind.expected)}. Lo meto en tus sesiones cuando toque su zona.`,
    }
  }

  // Una vez por semana, el martes (D-106).
  if (weekdayOfKey(dayKey) === LIGHT_WEIGHTS_WEEKDAY) {
    const outgrown = outgrownLoads(sessions, profile, catalog, dayKey)
    if (outgrown.length >= LIGHT_WEIGHTS_MIN_EXERCISES) {
      return {
        kind: 'light_weights',
        text: `Con tus pesas más pesadas ya pasas de ${LIGHT_WEIGHTS_REPS} repeticiones en ${listOf(outgrown)}. Te iré pasando a variantes más difíciles; si consigues pesas más pesadas, añádelas en «Tu material».`,
      }
    }
  }

  if (weight?.kind === 'weigh_in') return weight

  if (!input.recoveryRegistered) {
    return {
      kind: 'register_recovery',
      text: 'Todavía no me has dicho cómo llegas hoy. Apúntalo en Recuperación y afino la sesión.',
    }
  }

  return null
}

/** Cuántos días se avisa de un enfoque terminado (D-123). */
export const FOCUS_ENDED_NOTICE_DAYS = 3

/**
 * El enfoque que terminó hace poco (D-123), si no hay ya otro en marcha con sus
 * mismas zonas (se renovó o se cambió). El más reciente.
 */
export function endedFocusGoal(profile: UserProfile | null, dayKey: DayKey): FocusGoal | null {
  const goals = profile?.focusGoals ?? []
  const active = activeFocusGoals(goals, dayKey)
  return (
    goals
      .filter((goal) => goal.deadline < dayKey && daysBetween(goal.deadline, dayKey) <= FOCUS_ENDED_NOTICE_DAYS)
      .filter((goal) => !active.some((other) => goal.groups.every((group) => other.groups.includes(group))))
      .sort((a, b) => b.deadline.localeCompare(a.deadline))[0] ?? null
  )
}

function focusEndedText(goal: FocusGoal): string {
  const zones = listOfGroups(goal.groups)
  return `Tu enfoque «${goal.text}» terminó el ${formatDayInSentence(goal.deadline)}: ya no priorizo ${zones}. Si quieres seguir, renuévalo en Entrenamiento, en «Tus enfoques».`
}

function listOfGroups(groups: readonly MuscleGroup[]): string {
  const names = groups.map((group) => (group === 'core' ? 'el core' : MUSCLE_GROUP_LABELS[group].toLowerCase()))
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`
}

/** «la rodilla», «el hombro». */
function withArticle(zone: string): string {
  const feminine = ['rodilla', 'espalda', 'muñeca', 'cadera']
  return `${feminine.includes(zone) ? 'la' : 'el'} ${zone}`
}

function formatNumber(value: number): string {
  return value.toLocaleString('es-ES', { maximumFractionDigits: 1 })
}

/** El día de la semana del aviso de pesas cortas: martes (lunes = 0). */
export const LIGHT_WEIGHTS_WEEKDAY = 1
/** Pasar de estas repeticiones con la pesa más pesada es que se queda corta (D-106). */
export const LIGHT_WEIGHTS_REPS = 15
/** En cuántos ejercicios tiene que pasar para decirlo. */
export const LIGHT_WEIGHTS_MIN_EXERCISES = 3
/** Hasta cuántos días atrás se mira. */
const LIGHT_WEIGHTS_WINDOW_DAYS = 21

/**
 * Los ejercicios con carga cuya última vez (en las tres últimas semanas) se hizo
 * con la pesa más pesada que tiene el usuario para ellos y pasando de 15
 * repeticiones en todas las series hechas.
 */
export function outgrownLoads(
  sessions: readonly WorkoutSession[],
  profile: UserProfile | null,
  catalog: readonly Exercise[],
  dayKey: DayKey,
): string[] {
  const gear = equipmentOf(profile)
  const since = addDays(dayKey, -LIGHT_WEIGHTS_WINDOW_DAYS)
  const recent = sessions
    .filter((session) => session.status === 'completed' && session.dayKey >= since && session.dayKey <= dayKey)
    .sort((a, b) => b.dayKey.localeCompare(a.dayKey))
  const seen = new Set<string>()
  const outgrown: string[] = []
  for (const session of recent) {
    for (const performed of session.exercises) {
      if (!isMainExercise(performed) || seen.has(performed.exerciseId)) continue
      const exercise = catalog.find((item) => item.id === performed.exerciseId)
      const loads = exercise ? loadsFor(exercise, gear) : []
      const done = performed.sets.filter((set) => set.completed)
      if (!exercise || exercise.work.isTimed || loads.length === 0 || done.length === 0) continue
      seen.add(performed.exerciseId)
      const heaviest = Math.max(...loads)
      if (done.every((set) => set.weightKg === heaviest && set.reps > LIGHT_WEIGHTS_REPS)) outgrown.push(exercise.name.toLowerCase())
    }
  }
  return outgrown
}

/** «remo, curl y press». */
function listOf(names: readonly string[]): string {
  const shown = names.slice(0, 3)
  return shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(', ')} y ${shown[shown.length - 1]}`
}
