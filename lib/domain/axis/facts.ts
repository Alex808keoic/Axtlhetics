/**
 * Hechos derivados del contexto de AXIS.
 *
 * Separar «leer el contexto» de «decidir» mantiene las reglas legibles y hace que
 * cada hecho pueda comprobarse por separado en un test.
 */

import { assessmentDayFacts } from './assessment'
import { asPlayed } from '../profile/sport-log'
import { activityOccursOn, isAvailableOn } from '../profile/types'
import { addDays, daysBetween, startOfWeek, weekdayOfKey, type DayKey } from '../shared/dates'
import { computeRecoveryScore } from '../recovery/score'
import { RECOVERY_BAND_THRESHOLDS } from '../recovery/weights'
import type { MuscleGroup, SessionFocus } from '../workouts/types'
import { EXERCISE_CATALOG, isAvailable } from '../workouts/catalog'
import { availableEquipment } from '../workouts/equipment'
import { loadsCareZone } from '../workouts/joints'
import { sorenessOfFocus, type SoreFocus } from '../workouts/soreness'
import { gearToday } from './context'
import { isMuscleGroup } from './knowledge/muscles'
import { computeTrainingLoad } from '../workouts/load'
import { effectToday, learnedEffects } from '../recovery/learned-effects'
import { learnedVolume } from '../workouts/learned-volume'
import { taperFor } from '../workouts/season'
import { fulfilmentOf, weeklyVolume } from '../workouts/weekly-volume'
import { latestScan, physiquePlan, PRIORITY_VOLUME_FACTOR } from '../scanner/physique'
import { FOCUS_BASE_VOLUME_FACTOR, FOCUS_VOLUME_FACTOR, focusPriority } from '../profile/focus-goals'
import type { ScheduledActivity } from '../profile/types'
import { plannedSessionsPerWeek } from '../workouts/weekly-cap'
import { bodyBuild } from '../body/build'
import type { AxisContext, AxisFacts } from './types'

/** Las zonas entre las que se reparte la fuerza; movilidad e intervalos tienen sesión propia. */
const STRENGTH_FOCUSES: readonly SessionFocus[] = ['tren_superior', 'tren_inferior', 'cuerpo_completo']

/** Hasta cuántas sesiones a la semana un principiante entrena cuerpo completo (D-116). */
export const FULL_BODY_BEGINNER_SESSIONS = 3

/** Orden de exigencia, para poder comparar intensidades. */
const INTENSITY_RANK: Record<string, number> = { baja: 0, media: 1, alta: 2 }

/** La actividad más exigente del conjunto. `null` si no hay ninguna. */
function hardest(activities: readonly ScheduledActivity[]): ScheduledActivity | null {
  return activities.reduce<ScheduledActivity | null>((best, activity) => {
    if (!best) return activity
    return (INTENSITY_RANK[activity.intensity] ?? 0) > (INTENSITY_RANK[best.intensity] ?? 0)
      ? activity
      : best
  }, null)
}

/** Cuántos días atrás mira AXIS para saber qué has trabajado hace poco. */
export const RECENT_HISTORY_DAYS = 3

/** Duración mínima con la que tiene sentido proponer una sesión. */
export const MIN_SESSION_MINUTES = 20

/** Duración usada cuando todavía no hay perfil. */
export const DEFAULT_SESSION_MINUTES = 45

/** Margen que AXIS deja libre antes de una actividad con horario fijo. */
export const ACTIVITY_BUFFER_MINUTES = 60

export function deriveFacts(context: AxisContext): AxisFacts {
  const { profile, recoveryInputs, recoveryScore, recentSessions, activities, dayKey } = context

  /*
   * Lo que el usuario ha dicho que hoy no ocurre no cuenta para decidir, pero
   * sigue estando registrado: el calendario dice lo que suele pasar, no lo que
   * pasa. Se filtra aquí y no antes para que AXIS pueda seguir diciendo que
   * tienes baloncesto, aunque hoy se haya cancelado.
   */
  const cancelled = new Set(context.cancelledToday.map((name) => name.toLowerCase()))
  const vigentes = activities.filter((activity) => !cancelled.has(activity.name.toLowerCase()))

  const recoveryValue = recoveryScore?.status === 'ok' ? recoveryScore.value : null

  // Lo que el último escaneo pide a las sesiones (D-041).
  const scan = latestScan(context.scans ?? [], dayKey)
  const physique = scan ? physiquePlan(scan) : null
  // Las zonas de los enfoques (D-123): las que se priorizan ahora y las que se mantienen (D-124).
  const { principal: focusGroups, base: focusBaseGroups } = focusPriority(profile?.focusGoals, dayKey)

  const completedSessions = recentSessions.filter((session) => session.status === 'completed')
  const lastSession = completedSessions[0] ?? null

  const trainedToday = completedSessions.some((session) => session.dayKey === dayKey)
  // Los tests de hoy, por estado (D-021). No son sesiones: no entran en nada de lo de arriba.
  const assessmentToday = assessmentDayFacts(context.assessments ?? [], dayKey)
  const daysSinceLastWorkout = lastSession ? daysBetween(lastSession.dayKey, dayKey) : null

  const recentMuscleGroups: MuscleGroup[] = []
  const yesterdayMuscleGroups: MuscleGroup[] = []
  for (const session of completedSessions) {
    const daysAgo = daysBetween(session.dayKey, dayKey)
    if (daysAgo > RECENT_HISTORY_DAYS) break
    for (const group of session.muscleGroups) {
      if (!recentMuscleGroups.includes(group)) recentMuscleGroups.push(group)
      if (daysAgo <= 1 && !yesterdayMuscleGroups.includes(group)) yesterdayMuscleGroups.push(group)
    }
  }

  const weekday = weekdayOfKey(dayKey)
  // Un entrenamiento movido desde ayer hace de hoy un día disponible (D-022).
  const isAvailableToday =
    (profile ? isAvailableOn(profile, weekday) : true) || context.movedFromYesterday === true

  // Puede haber más de un deporte el mismo día —uno recurrente y un partido de
  // ese día, por ejemplo—. Se conservan todos y se destaca el más exigente, que
  // es el que condiciona la decisión. Un partido con fecha solo cuenta su día
  // (D-018).
  const tomorrowKey = addDays(dayKey, 1)
  const todayActivities = vigentes.filter((activity) => activityOccursOn(activity, dayKey)).map((activity) => asPlayed(activity, dayKey))
  const tomorrowActivities = vigentes.filter((activity) => activityOccursOn(activity, tomorrowKey))

  const todayActivity = hardest(todayActivities)
  const tomorrowActivity = hardest(tomorrowActivities)

  // Lo que cargó el deporte de ayer sigue cansado hoy (D-089), salvo que no se jugara.
  const yesterdayKey = addDays(dayKey, -1)
  const cancelledYesterday = new Set((context.cancelledYesterday ?? []).map((name) => name.toLowerCase()))
  // Con la intensidad que tuvo de verdad, si se contó (D-147).
  const yesterdayDemanding = activities.map((activity) => asPlayed(activity, yesterdayKey)).filter(
    (activity) =>
      activityOccursOn(activity, yesterdayKey) && activity.intensity !== 'baja' && !cancelledYesterday.has(activity.name.toLowerCase()),
  )
  for (const activity of yesterdayDemanding) {
    for (const group of activity.loadsMuscleGroups.filter(isMuscleGroup)) {
      if (!yesterdayMuscleGroups.includes(group)) yesterdayMuscleGroups.push(group)
    }
  }
  // El deporte de los últimos días, para juzgar un cambio de zona en la conversación.
  const recentSportMuscleGroups: MuscleGroup[] = []
  const recentSportNames: string[] = []
  for (let ago = 1; ago <= RECENT_HISTORY_DAYS; ago++) {
    const day = addDays(dayKey, -ago)
    for (const activity of activities) {
      if (!activityOccursOn(activity, day) || asPlayed(activity, day).intensity === 'baja') continue
      if (ago === 1 && cancelledYesterday.has(activity.name.toLowerCase())) continue
      if (!recentSportNames.includes(activity.name)) recentSportNames.push(activity.name)
      for (const group of activity.loadsMuscleGroups.filter(isMuscleGroup)) {
        if (!recentSportMuscleGroups.includes(group)) recentSportMuscleGroups.push(group)
      }
    }
  }
  const lastStrengthFocus = completedSessions.find((session) => STRENGTH_FOCUSES.includes(session.focus))?.focus ?? null

  // Sin hora registrada no hay margen que calcular: AXIS sabe que hoy hay deporte
  // y cuánto carga, pero no cuánto falta para que empiece.
  const minutesUntilActivity =
    todayActivity && todayActivity.startMinute !== null
      ? todayActivity.startMinute - context.minuteOfDay
      : null

  const typicalMinutes = profile?.typicalSessionMinutes ?? DEFAULT_SESSION_MINUTES
  // Los minutos que el usuario dijo tener hoy solo bajan el tiempo, nunca lo
  // suben (D-022). Por debajo del mínimo no se llega aquí: no se confirman.
  const computedMinutes = computeAvailableMinutes(typicalMinutes, minutesUntilActivity)
  const stated = context.availableMinutesToday ?? null
  const availableMinutes = stated !== null ? Math.min(computedMinutes, stated) : computedMinutes

  // Ayer o anteayer, por debajo de «buena» (D-049).
  const recentLowRecovery = (context.recentRecovery ?? []).some((inputs) => {
    const ago = daysBetween(inputs.dayKey, dayKey)
    if (ago < 1 || ago > 2) return false
    const score = computeRecoveryScore(inputs, { age: profile?.age })
    return score.status === 'ok' && score.value < RECOVERY_BAND_THRESHOLDS.good
  })

  const sportSets = sportSetsThisWeek(activities, dayKey, cancelledYesterday)

  // La semana como un todo (D-096): días seguidos activos, sesiones hechas y las que tocan.
  const trainedDays = new Set(completedSessions.map((session) => session.dayKey))
  const activeOn = (day: DayKey) =>
    trainedDays.has(day) ||
    activities.some(
      // Un deporte semanal es la rutina del usuario: cuenta también antes de apuntarlo, como en D-093.
      (activity) => activityOccursOn(activity, day) && !(day === yesterdayKey && cancelledYesterday.has(activity.name.toLowerCase())),
    )
  let activeStreak = 0
  while (activeStreak < 7 && activeOn(addDays(dayKey, -(activeStreak + 1)))) activeStreak++
  const monday = startOfWeek(dayKey)
  const sessionsThisWeek = [...trainedDays].filter((day) => day >= monday && day < dayKey).length
  let freeTrainingDaysAhead = 0
  for (let day = addDays(dayKey, 1); day < addDays(monday, 7); day = addDays(day, 1)) {
    const available = profile ? isAvailableOn(profile, weekdayOfKey(day)) : true
    if (available && !activities.some((activity) => activityOccursOn(activity, day))) freeTrainingDaysAhead++
  }

  // El entrenamiento solo, sin el deporte (D-108).
  const volumeCatalog = context.catalog.length > 0 ? context.catalog : EXERCISE_CATALOG
  const experience = profile?.experience ?? 'intermedio'
  // Lo que se ha aprendido de cuántas series le van bien (D-146).
  const volumeAdjust = learnedVolume(recentSessions, dayKey, volumeCatalog, experience, profile?.age)
  // Lo que le pasa factura, si hoy se cumple (D-149).
  const effect = effectToday(
    learnedEffects({ sessions: recentSessions, recovery: context.recentRecovery ?? [], activities, age: profile?.age, today: dayKey }),
    { inputs: context.recoveryInputs, sportYesterday: yesterdayDemanding.length > 0 },
  )
  const gymFulfilment = Object.fromEntries(
    weeklyVolume(recentSessions, dayKey, volumeCatalog, experience, volumeAdjust).map(
      (volume) => [volume.group, fulfilmentOf(volume)],
    ),
  ) as Record<MuscleGroup, number>
  const loadsLegs = (activity: ScheduledActivity) => activity.loadsMuscleGroups.includes('piernas')
  const legSport = (activity: ScheduledActivity) => activity.intensity === 'alta' && loadsLegs(activity)
  // Un día limpio para piernas: disponible, sin deporte y sin uno fuerte de pierna ni antes ni después.
  const legSportOn = (day: DayKey) => vigentes.some((activity) => activityOccursOn(activity, day) && legSport(activity))
  const cleanLegDay = (day: DayKey) =>
    (profile ? isAvailableOn(profile, weekdayOfKey(day)) : true) &&
    !activities.some((activity) => activityOccursOn(activity, day)) &&
    !legSportOn(addDays(day, -1)) &&
    !legSportOn(addDays(day, 1))
  let cleanDayAhead = false
  for (let day = addDays(dayKey, 1); day < addDays(monday, 7); day = addDays(day, 1)) if (cleanLegDay(day)) cleanDayAhead = true
  const weeklySessionCap = plannedSessionsPerWeek(profile, activities, dayKey)
  const lastSessionOfWeek = weeklySessionCap - sessionsThisWeek <= 1
  // Hoy, si es limpio; el día después de un partido, solo si no queda otro mejor (D-108).
  const legDayDue =
    vigentes.some(legSport) &&
    gymFulfilment.piernas < LEG_DAY_SHARE &&
    !todayActivities.some((activity) => activity.intensity !== 'baja' && loadsLegs(activity)) &&
    !tomorrowActivities.some(legSport) &&
    !completedSessions.some((session) => session.dayKey === yesterdayKey && session.muscleGroups.includes('piernas')) &&
    // Ayer con deporte de pierna medio o alto (D-108, enmienda): mejor un día limpio, si queda.
    (!yesterdayDemanding.some(loadsLegs) || !cleanDayAhead || lastSessionOfWeek)

  return {
    recoveryValue,
    recoveryKnown: recoveryValue !== null,
    recentLowRecovery,
    lowIntakeYesterday: context.lowIntakeYesterday ?? null,
    fatigueLevel: recoveryInputs?.muscleFatigue ?? null,
    soreMuscles: [...(recoveryInputs?.soreMuscles ?? [])],
    soreFocuses: soreFocusesFor(context),
    energyLevel: recoveryInputs?.energy ?? null,
    stressLevel: recoveryInputs?.stress ?? null,
    sleepHours: recoveryInputs?.sleepHours ?? null,
    trainedToday,
    ...assessmentToday,
    daysSinceLastWorkout,
    recentMuscleGroups,
    yesterdayMuscleGroups,
    recentSportMuscleGroups,
    recentSportNames,
    yesterdayActivity: hardest(yesterdayDemanding),
    lastStrengthFocus,
    availableDaysPerWeek: profile?.availableWeekdays.length ?? null,
    isAvailableToday,
    todayActivity,
    todayActivities: [...todayActivities],
    tomorrowActivity,
    tomorrowActivities: [...tomorrowActivities],
    minutesUntilActivity,
    availableMinutes,
    // Las zonas que el escaneo prioriza buscan más series a la semana (D-041).
    weeklyFulfilment: Object.fromEntries(
      weeklyVolume(
        recentSessions,
        dayKey,
        volumeCatalog,
        experience,
        volumeAdjust,
      ).map((gym) => {
        // Lo que ya trabajó su deporte esta semana cuenta como series (D-093).
        const volume = { ...gym, sets: gym.sets + (sportSets[gym.group] ?? 0) }
        return [
          volume.group,
          fulfilmentOf(volume) / volumeFactorFor(volume.group, physique?.priorityGroups ?? [], focusGroups, focusBaseGroups),
        ]
      }),
    ) as Record<MuscleGroup, number>,
    gymFulfilment,
    volumeAdjust,
    effectToday: effect,
    taper: taperFor(activities, dayKey),
    legDayDue,
    physique,
    focusGroups,
    focusBaseGroups,
    activeStreak,
    sessionsThisWeek,
    weeklySessionCap,
    fullBodyWeek: (profile?.experience ?? 'intermedio') === 'principiante' && weeklySessionCap <= FULL_BODY_BEGINNER_SESSIONS,
    freeTrainingDaysAhead,
    age: profile?.age ?? null,
    bodyBuild: profile
      ? bodyBuild({ age: profile.age, weightKg: context.weightKg ?? profile.weightKg, heightCm: profile.heightCm, sex: profile.sex ?? null })
      : null,
    trainingLoadBand: (() => {
      const load = computeTrainingLoad(recentSessions, dayKey)
      return load.status === 'ok' ? load.band : null
    })(),
  }
}

/**
 * Cuánto más busca un grupo a la semana: el 50 % de un enfoque principal
 * (D-123), el 25 % del escaneo (D-041) o el 20 % de un enfoque en base (D-124).
 * Si coinciden, manda el mayor: no se multiplican.
 */
export function volumeFactorFor(
  group: MuscleGroup,
  scanPriority: readonly MuscleGroup[],
  focusGroups: readonly MuscleGroup[],
  focusBaseGroups: readonly MuscleGroup[] = [],
): number {
  if (focusGroups.includes(group)) return FOCUS_VOLUME_FACTOR
  if (scanPriority.includes(group)) return PRIORITY_VOLUME_FACTOR
  // En base (D-124): un poco más, para no partir de cero cuando le toque.
  if (focusBaseGroups.includes(group)) return FOCUS_BASE_VOLUME_FACTOR
  return 1
}

/** Lo que las agujetas de hoy dejan de cada foco (D-117), con su material y sus zonas a cuidar. */
function soreFocusesFor(context: AxisContext): Partial<Record<SessionFocus, SoreFocus>> {
  const sore = context.recoveryInputs?.soreMuscles ?? []
  if (sore.length === 0) return {}
  const catalog = context.catalog.length > 0 ? context.catalog : EXERCISE_CATALOG
  const equipment = availableEquipment(gearToday(context))
  const zones = context.profile?.careZones ?? []
  const doable = catalog.filter((exercise) => isAvailable(exercise, equipment) && !loadsCareZone(exercise.id, zones))
  const focuses: readonly SessionFocus[] = [...STRENGTH_FOCUSES, 'acondicionamiento']
  return Object.fromEntries(focuses.map((focus) => [focus, sorenessOfFocus(focus, sore, doable)]))
}

/** Por debajo de esta parte del objetivo semanal, las piernas van atrasadas (D-108). */
export const LEG_DAY_SHARE = 0.5

/**
 * Cuántas series equivale una sesión de deporte para cada grupo que carga
 * (D-093), según su exigencia. Es una equivalencia prudente: el deporte cansa
 * esos músculos, pero no los hace más fuertes como una serie cerca del fallo.
 */
export const SPORT_SETS_BY_INTENSITY: Record<string, number> = { baja: 1, media: 2, alta: 3 }

/**
 * Las series equivalentes que el deporte ha sumado a cada grupo esta semana
 * (D-093): de lunes a ayer, sin lo que ayer no se jugó. Lo de hoy aún no ha
 * pasado. Con esto AXIS reparte las sesiones hacia lo que el deporte no trabaja.
 */
export function sportSetsThisWeek(
  activities: readonly ScheduledActivity[],
  today: DayKey,
  cancelledYesterday: ReadonlySet<string> = new Set(),
): Partial<Record<MuscleGroup, number>> {
  const sets: Partial<Record<MuscleGroup, number>> = {}
  const yesterday = addDays(today, -1)
  for (let day = startOfWeek(today); day < today; day = addDays(day, 1)) {
    for (const activity of activities) {
      if (!activityOccursOn(activity, day)) continue
      if (day === yesterday && cancelledYesterday.has(activity.name.toLowerCase())) continue
      const value = SPORT_SETS_BY_INTENSITY[asPlayed(activity, day).intensity] ?? 0
      for (const group of activity.loadsMuscleGroups.filter(isMuscleGroup)) sets[group] = (sets[group] ?? 0) + value
    }
  }
  return sets
}

/**
 * Recorta la duración habitual si hay una actividad fija por delante.
 *
 * Si la actividad ya ha empezado o queda muy poco margen, se devuelve la duración
 * mínima: la decisión de no entrenar la toman las reglas, no este cálculo.
 */
export function computeAvailableMinutes(
  typicalMinutes: number,
  minutesUntilActivity: number | null,
): number {
  if (minutesUntilActivity === null || minutesUntilActivity < 0) {
    return Math.max(typicalMinutes, MIN_SESSION_MINUTES)
  }
  const usable = minutesUntilActivity - ACTIVITY_BUFFER_MINUTES
  if (usable <= 0) return MIN_SESSION_MINUTES
  return Math.max(MIN_SESSION_MINUTES, Math.min(typicalMinutes, usable))
}
